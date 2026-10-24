import { createClient } from "@supabase/supabase-js";
import {
  buildBrevoSmtpPayload,
  escapeHtml,
  keyValueRows,
  renderMinimalEmail,
  generateEnhancedBookingConfirmationHtml,
  validateRecipientEmail,
} from "../lib/email-template-kit.js";
import { upsertSavedMobileMoneyMethod } from "../lib/payment-method-storage.js";

const SUPABASE_URL = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

// Brevo API Configuration
const BREVO_API_KEY = process.env.BREVO_API_KEY;

// Format currency
function formatMoney(amount, currency = "RWF") {
  const num = Number(amount) || 0;
  const code = String(currency || "RWF").toUpperCase();
  return `${Math.round(num).toLocaleString("en-US")} ${code}`;
}

async function ensureHostAdjustmentForPostBookingCharge(supabase, charge) {
  if (!charge?.id || !charge?.booking_id) return;

  const { data: booking } = await supabase
    .from("bookings")
    .select("id, host_id")
    .eq("id", charge.booking_id)
    .maybeSingle();

  if (!booking?.host_id) return;

  const amount = Number(charge.amount || 0);
  if (!Number.isFinite(amount) || amount <= 0) return;

  const currency = String(charge.currency || "USD").toUpperCase();
  await supabase
    .from("host_earnings_adjustments")
    .upsert(
      {
        host_id: booking.host_id,
        amount,
        currency,
        reason: `Post-booking charge paid (${String(charge.id).slice(0, 8)})`,
        reference_key: `post_booking_charge_paid_${charge.id}`,
        created_by: null,
      },
      { onConflict: "reference_key", ignoreDuplicates: true },
    );
}

async function sendPostBookingGuestPaidEmail(supabase, charge, checkout) {
  if (!BREVO_API_KEY || !charge?.booking_id) return;

  const { data: booking } = await supabase
    .from("bookings")
    .select("id, guest_email, guest_name")
    .eq("id", charge.booking_id)
    .maybeSingle();

  const fallbackEmail = String(checkout?.email || "").trim();
  const targetEmail = String(booking?.guest_email || fallbackEmail).trim();
  const recipient = validateRecipientEmail(targetEmail);
  if (!recipient.ok) return;

  const guestName = String(booking?.guest_name || checkout?.name || "Guest").trim() || "Guest";
  const amountLabel = formatMoney(charge.amount, charge.currency || "USD");
  const htmlContent = renderMinimalEmail({
    eyebrow: "Payment Receipt",
    title: "Post-booking payment received",
    subtitle: "Your additional mobile-money payment has been confirmed.",
    bodyHtml: keyValueRows([
      { label: "Amount Paid", value: escapeHtml(amountLabel) },
      { label: "Payment Method", value: "Mobile Money (PawaPay)" },
      { label: "Charge ID", value: escapeHtml(String(charge.id).slice(0, 12).toUpperCase()) },
      { label: "Booking ID", value: escapeHtml(String(charge.booking_id).slice(0, 12).toUpperCase()) },
      { label: "Status", value: "Paid" },
    ]),
      ctaText: "Open My Bookings",
      ctaUrl: "https://merry360x.com/my-bookings",
  });

  await fetch("https://api.brevo.com/v3/smtp/email", {
    method: "POST",
    headers: {
      accept: "application/json",
      "content-type": "application/json",
      "api-key": BREVO_API_KEY,
    },
    body: JSON.stringify(
      buildBrevoSmtpPayload({
        senderName: "Merry360X",
        senderEmail: "support@merry360x.com",
        to: [{ email: recipient.email, name: guestName }],
        subject: `Payment received - ${amountLabel}`,
        htmlContent,
        tags: ["post-booking", "payment-confirmation", "pawapay"],
      }),
    ),
  }).catch(() => null);
}

async function ensureAffiliateCommission(supabase, booking, referralCode) {
  if (!referralCode || !booking || !booking.id) return null;
  const cleanCode = String(referralCode).trim().toUpperCase();
  if (!cleanCode) return null;

  try {
    const { data: affiliate } = await supabase
      .from("affiliates")
      .select("id, user_id, commission_rate, status")
      .ilike("referral_code", cleanCode)
      .eq("status", "active")
      .maybeSingle();

    if (!affiliate || !affiliate.id) return null;
    if (affiliate.user_id && affiliate.user_id === booking.guest_id) return null;

    const commissionRate = affiliate.commission_rate || 10;
    const bookingPrice = Number(booking.total_price) || 0;
    const commissionAmount = Number(((bookingPrice * commissionRate) / 100).toFixed(2));

    if (commissionAmount <= 0) return null;

    // Check existing commission
    const { data: existingComm } = await supabase
      .from("affiliate_commissions")
      .select("id")
      .eq("booking_id", booking.id)
      .eq("affiliate_id", affiliate.id)
      .maybeSingle();

    if (existingComm) return existingComm;

    const commPayload = {
      affiliate_id: affiliate.id,
      booking_id: booking.id,
      amount: commissionAmount,
      booking_value: bookingPrice,
      affiliate_commission: commissionAmount,
      commission_rate: commissionRate,
      status: "pending",
    };

    const { data: newComm, error: commErr } = await supabase
      .from("affiliate_commissions")
      .insert(commPayload)
      .select()
      .single();

    if (commErr) {
      console.warn("Could not insert affiliate commission:", commErr.message);
      return null;
    }

    const { data: allComms } = await supabase
      .from("affiliate_commissions")
      .select("amount, status")
      .eq("affiliate_id", affiliate.id);

    if (allComms) {
      const totalReferrals = allComms.length;
      const pendingEarnings = allComms.filter((c) => c.status === "pending").reduce((s, c) => s + Number(c.amount || 0), 0);
      const totalEarnings = allComms.reduce((s, c) => s + Number(c.amount || 0), 0);

      await supabase
        .from("affiliates")
        .update({
          total_referrals: totalReferrals,
          pending_earnings: Number(pendingEarnings.toFixed(2)),
          total_earnings: Number(totalEarnings.toFixed(2)),
          updated_at: new Date().toISOString(),
        })
        .eq("id", affiliate.id);
    }

    await supabase.from("bookings").update({ affiliate_id: affiliate.id }).eq("id", booking.id);
    return newComm;
  } catch (err) {
    console.error("Error in ensureAffiliateCommission:", err);
    return null;
  }
}

async function sendPostBookingHostPaidEmail(supabase, charge, checkout) {
  if (!BREVO_API_KEY || !charge?.booking_id) return;

  const { data: booking } = await supabase
    .from("bookings")
    .select("id, host_id, guest_name")
    .eq("id", charge.booking_id)
    .maybeSingle();

  if (!booking?.host_id) return;

  let hostProfile = null;
  const { data: byUserId } = await supabase
    .from("profiles")
    .select("email, full_name")
    .eq("user_id", booking.host_id)
    .maybeSingle();
  hostProfile = byUserId || null;

  if (!hostProfile?.email) {
    const { data: byId } = await supabase
      .from("profiles")
      .select("email, full_name")
      .eq("id", booking.host_id)
      .maybeSingle();
    hostProfile = byId || hostProfile;
  }

  const recipient = validateRecipientEmail(String(hostProfile?.email || "").trim());
  if (!recipient.ok) return;

  const amountLabel = formatMoney(charge.amount, charge.currency || "USD");
  const htmlContent = renderMinimalEmail({
    eyebrow: "Payment Notice",
    title: "Post-booking charge paid",
    subtitle: "A guest completed a post-booking payment for your booking.",
    bodyHtml: keyValueRows([
      { label: "Amount Paid", value: escapeHtml(amountLabel) },
      { label: "Payment Method", value: "Mobile Money (PawaPay)" },
      { label: "Charge ID", value: escapeHtml(String(charge.id).slice(0, 12).toUpperCase()) },
      { label: "Booking ID", value: escapeHtml(String(charge.booking_id).slice(0, 12).toUpperCase()) },
      { label: "Guest", value: escapeHtml(String(booking.guest_name || "Guest")) },
    ]),
    ctaText: "Open Host Dashboard",
    ctaUrl: "https://merry360x.com/host-dashboard",
  });

  await fetch("https://api.brevo.com/v3/smtp/email", {
    method: "POST",
    headers: {
      accept: "application/json",
      "content-type": "application/json",
      "api-key": BREVO_API_KEY,
    },
    body: JSON.stringify(
      buildBrevoSmtpPayload({
        senderName: "Merry360X",
        senderEmail: "support@merry360x.com",
        to: [{ email: recipient.email, name: String(hostProfile?.full_name || "Host") }],
        subject: `Post-booking payment received - ${amountLabel}`,
        htmlContent,
        tags: ["post-booking", "host-notice", "payment-confirmation", "pawapay"],
      }),
    ),
  }).catch(() => null);
}

async function sendPostBookingAdminPaidEmail(supabase, charge) {
  if (!BREVO_API_KEY || !charge?.booking_id) return;

  const { data: roleRows } = await supabase
    .from("user_roles")
    .select("user_id, role")
    .in("role", ["admin", "financial_staff", "operations_staff", "customer_support"]);

  const adminIds = Array.from(new Set((roleRows || []).map((row) => String(row.user_id || "")).filter(Boolean)));
  if (!adminIds.length) return;

  const { data: profiles } = await supabase
    .from("profiles")
    .select("user_id, email, full_name")
    .in("user_id", adminIds);

  const amountLabel = formatMoney(charge.amount, charge.currency || "USD");
  const htmlContent = renderMinimalEmail({
    eyebrow: "Post-booking Alert",
    title: "Post-booking payment completed",
    subtitle: "A post-booking charge was paid successfully.",
    bodyHtml: keyValueRows([
      { label: "Amount Paid", value: escapeHtml(amountLabel) },
      { label: "Payment Method", value: "Mobile Money (PawaPay)" },
      { label: "Charge ID", value: escapeHtml(String(charge.id).slice(0, 12).toUpperCase()) },
      { label: "Booking ID", value: escapeHtml(String(charge.booking_id).slice(0, 12).toUpperCase()) },
      { label: "Status", value: "Paid" },
    ]),
    ctaText: "Open Post-Booking Console",
    ctaUrl: "https://merry360x.com/admin/post-booking",
  });

  for (const admin of profiles || []) {
    const recipient = validateRecipientEmail(String(admin?.email || "").trim());
    if (!recipient.ok) continue;

    await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: {
        accept: "application/json",
        "content-type": "application/json",
        "api-key": BREVO_API_KEY,
      },
      body: JSON.stringify(
        buildBrevoSmtpPayload({
          senderName: "Merry360X",
          senderEmail: "support@merry360x.com",
          to: [{ email: recipient.email, name: String(admin?.full_name || "Admin") }],
          subject: `Post-booking payment completed - ${amountLabel}`,
          htmlContent,
          tags: ["post-booking", "admin-notice", "payment-confirmation", "pawapay"],
        }),
      ),
    }).catch(() => null);
  }
}

async function syncPostBookingChargeFromCheckout(supabase, checkout, paymentStatus) {
  const chargeId = checkout?.metadata?.post_booking_charge_id;
  if (!chargeId) return { handled: false };

  const nowIso = new Date().toISOString();

  const { data: charge } = await supabase
    .from("charges")
    .select("id, user_id, booking_id, status, amount, currency")
    .eq("id", chargeId)
    .maybeSingle();

  if (!charge) return { handled: true, updated: false, reason: "charge_not_found" };

  const wasAlreadyPaid = String(charge.status || "").toLowerCase() === "paid";

  if (paymentStatus === "paid") {
    await supabase
      .from("charges")
      .update({
        status: "paid",
        payment_method: "mobile_money",
        payment_provider: "pawapay",
        payment_reference: checkout.id,
        paid_at: nowIso,
        updated_at: nowIso,
      })
      .eq("id", charge.id);

    const { data: mods } = await supabase
      .from("booking_modifications")
      .select("*")
      .eq("charge_id", charge.id)
      .eq("status", "accepted")
      .limit(1);

    const linkedModification = Array.isArray(mods) && mods.length ? mods[0] : null;

    if (linkedModification) {
      await supabase
        .from("bookings")
        .update({
          check_in: linkedModification.new_check_in || linkedModification.old_check_in,
          check_out: linkedModification.new_check_out || linkedModification.old_check_out,
          total_price: linkedModification.new_price,
          ...(linkedModification.new_property_id ? { property_id: linkedModification.new_property_id } : {}),
        })
        .eq("id", linkedModification.booking_id);

      await supabase
        .from("booking_modifications")
        .update({ payment_status: "paid", updated_at: nowIso })
        .eq("id", linkedModification.id);
    }

    if (!wasAlreadyPaid) {
      try {
        await supabase.from("notifications").insert({
          user_id: charge.user_id,
          title: "Payment successful",
          body: "Your post-booking mobile money payment was successful.",
          notification_type: "payment_success",
          channel: "in_app",
          data: {
            charge_id: charge.id,
            booking_id: charge.booking_id,
            checkout_id: checkout.id,
          },
        });
      } catch (_) {
        // Best effort.
      }

      try {
        await ensureHostAdjustmentForPostBookingCharge(supabase, charge);
      } catch (_) {
        // Host adjustment is best effort.
      }

      try {
        await sendPostBookingGuestPaidEmail(supabase, charge, checkout);
      } catch (_) {
        // Guest email is best effort.
      }

      try {
        await sendPostBookingHostPaidEmail(supabase, charge, checkout);
      } catch (_) {
        // Host email is best effort.
      }

      try {
        await sendPostBookingAdminPaidEmail(supabase, charge);
      } catch (_) {
        // Admin email is best effort.
      }
    }

    return { handled: true, updated: !wasAlreadyPaid, chargeId: charge.id, bookingModificationId: linkedModification?.id || null };
  }

  if (paymentStatus === "failed") {
    await supabase
      .from("charges")
      .update({
        status: "failed",
        payment_method: "mobile_money",
        payment_provider: "pawapay",
        payment_reference: checkout.id,
        failed_at: nowIso,
        updated_at: nowIso,
      })
      .eq("id", charge.id);
  }

  return { handled: true, updated: false };
}

// Format date
function formatDate(dateStr) {
  if (!dateStr) return "N/A";
  const date = new Date(dateStr);
  return date.toLocaleDateString("en-US", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
  });
}

function formatDateTime(dateStr, timeStr) {
  if (!dateStr) return null;
  try {
    const formatted = formatDate(dateStr);
    if (timeStr) {
      return `${formatted} at ${String(timeStr).trim()}`;
    }
    return formatted;
  } catch {
    return String(dateStr);
  }
}

function getServiceTypeFromItem(itemType) {
  if (itemType === "property") return "accommodation";
  if (itemType === "tour" || itemType === "tour_package") return "tour";
  return "transport";
}

function getFeePercentsForItem(itemType) {
  const serviceType = getServiceTypeFromItem(itemType);
  if (serviceType === "accommodation") {
    return { guestFeePercent: 10, hostFeePercent: 3 };
  }
  if (serviceType === "tour") {
    return { guestFeePercent: 0, hostFeePercent: 10 };
  }
  // Transport: 5% guest fee, 7% host/driver fee
  return { guestFeePercent: 5, hostFeePercent: 7 };
}

/**
 * Calculate host earnings from an item/booking
 * 
 * IMPORTANT: PawaPay processing fees (3.1%) are absorbed by platform earnings,
 * NOT deducted from host. Host only pays their platform fee (3% for accommodation, 10% for tours).
 * 
 * Accommodation: host gets base * 0.97 (3% fee from base only)
 * Tour: host gets base * 0.90 (10% provider fee from base)
 * Transport: host gets base * 0.93 (7% provider fee from base, after 5% guest fee removed)
 */
function computeHostReceivesAmount(item, booking) {
  const itemHostEarnings = Number(item?.host_earnings_amount);
  if (Number.isFinite(itemHostEarnings) && itemHostEarnings >= 0) {
    return itemHostEarnings;
  }

  const bookingTotal = Number(booking?.total_price);
  const guestPaid = Number(item?.calculated_price);
  const guestPaidAmount = Number.isFinite(guestPaid) && guestPaid > 0
    ? guestPaid
    : (Number.isFinite(bookingTotal) && bookingTotal > 0 ? bookingTotal : 0);

  const { guestFeePercent, hostFeePercent } = getFeePercentsForItem(item?.item_type);
  // Step 1: Get base amount by removing guest fee
  const baseAmount = guestPaidAmount / (1 + (guestFeePercent / 100));
  // Step 2: Calculate host fee from base amount only
  const hostFee = (baseAmount * hostFeePercent) / 100;
  // Step 3: Host earnings = base - host fee (PawaPay fees NOT deducted here)
  return Math.max(0, baseAmount - hostFee);
}

// Generate booking confirmation email HTML
function generateConfirmationEmail(checkout, items, bookingIds, reviewTokens) {
  const guestName = checkout.name || "Guest";
  const receiptNumber = `MRY-${Date.now().toString(36).toUpperCase()}`;
  const isMultiItem = items && items.length > 1;
  const firstItem = items && items[0];

  const listingName = isMultiItem
    ? items.map((i) => i.title || i.name || "Item").filter(Boolean).join(", ") || "Multiple Bookings"
    : (firstItem?.title || firstItem?.name || checkout.metadata?.item_name || checkout.title || "Experience");

  const checkInDate = checkout.metadata?.booking_details?.check_in || firstItem?.metadata?.check_in || firstItem?.check_in || checkout.metadata?.check_in;
  const checkInTime = checkout.metadata?.booking_details?.check_in_time || firstItem?.metadata?.check_in_time || firstItem?.check_in_time || checkout.metadata?.booking_details?.pickup_time || firstItem?.metadata?.pickup_time || checkout.metadata?.check_in_time;

  const checkOutDate = checkout.metadata?.booking_details?.check_out || firstItem?.metadata?.check_out || firstItem?.check_out || checkout.metadata?.check_out;
  const checkOutTime = checkout.metadata?.booking_details?.check_out_time || firstItem?.metadata?.check_out_time || firstItem?.check_out_time || checkout.metadata?.booking_details?.dropoff_time || firstItem?.metadata?.dropoff_time || checkout.metadata?.check_out_time;

  const singleToken = Array.isArray(reviewTokens) && reviewTokens.length === 1 ? reviewTokens[0]?.review_token : null;

  const itemImage = firstItem?.image || (Array.isArray(firstItem?.images) && firstItem.images[0]) || firstItem?.cover_image || checkout.metadata?.item_image || checkout.metadata?.cover_image || checkout.image;
  const address = firstItem?.address || checkout.metadata?.booking_details?.address || checkout.metadata?.address || firstItem?.meeting_point || checkout.metadata?.booking_details?.meeting_point || firstItem?.location || checkout.metadata?.booking_details?.location || "";
  const location = firstItem?.location || checkout.metadata?.booking_details?.location || firstItem?.city || "Rwanda";

  return generateEnhancedBookingConfirmationHtml({
    bookingId: Array.isArray(bookingIds) && bookingIds.length ? bookingIds[0] : receiptNumber,
    guestName,
    serviceName: listingName,
    propertyTitle: listingName,
    coverImage: itemImage,
    propertyImage: itemImage,
    itemImage,
    address,
    location,
    checkIn: checkInDate,
    checkOut: checkOutDate,
    checkInTime,
    checkOutTime,
    totalPrice: checkout.total_amount,
    currency: checkout.currency,
    items,
    reviewToken: singleToken,
    bookingDate: checkout.created_at || new Date().toISOString(),
  });
}

// Generate PDF receipt as base64
function generateReceiptPDF(checkout, items, bookingIds) {
  const guestName = checkout.name || "Guest";
  const guestEmail = checkout.email || "";
  const guestPhone = checkout.phone || checkout.phone_number || "";
  const totalAmount = formatMoney(checkout.total_amount, checkout.currency);
  const bookingDate = new Date().toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" });
  const receiptNumber = `MRY-${Date.now().toString(36).toUpperCase()}`;
  const bookingDetails = checkout.metadata?.booking_details || {};
  
  const itemsList = items.map(item => {
    const itemName = item.title || item.name || "Booking";
    const itemPrice = formatMoney(item.calculated_price || item.price, item.calculated_price_currency || item.currency || 'USD');
    const checkIn = formatDate(bookingDetails.check_in || item.metadata?.check_in);
    const checkOut = formatDate(bookingDetails.check_out || item.metadata?.check_out);
    return `${itemName} | ${checkIn} to ${checkOut} | ${itemPrice}`;
  }).join('\n');

  // HTML receipt that can be printed as PDF
  const receiptHtml = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <title>Receipt - ${receiptNumber}</title>
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body { font-family: 'Helvetica Neue', Arial, sans-serif; color: #1f2937; padding: 40px; max-width: 600px; margin: 0 auto; }
    .header { text-align: center; border-bottom: 2px solid #dc2626; padding-bottom: 24px; margin-bottom: 24px; }
    .logo { font-size: 28px; font-weight: bold; color: #dc2626; }
    .receipt-title { font-size: 12px; color: #6b7280; margin-top: 8px; text-transform: uppercase; letter-spacing: 2px; }
    .receipt-number { font-size: 16px; font-weight: 600; margin-top: 4px; }
    .section { margin-bottom: 24px; }
    .section-title { font-size: 11px; color: #6b7280; text-transform: uppercase; letter-spacing: 1px; margin-bottom: 8px; }
    .row { display: flex; justify-content: space-between; padding: 8px 0; border-bottom: 1px solid #f3f4f6; }
    .row:last-child { border-bottom: none; }
    .label { color: #6b7280; }
    .value { font-weight: 500; text-align: right; }
    .total-row { background: #f9fafb; padding: 12px; border-radius: 8px; margin-top: 16px; }
    .total-label { font-size: 14px; color: #1f2937; }
    .total-value { font-size: 20px; font-weight: 700; color: #dc2626; }
    .paid-badge { background: #dcfce7; color: #166534; padding: 4px 12px; border-radius: 20px; font-size: 11px; font-weight: 600; display: inline-block; }
    .footer { text-align: center; margin-top: 32px; padding-top: 24px; border-top: 1px solid #e5e7eb; }
    .footer p { font-size: 11px; color: #9ca3af; margin: 4px 0; }
    .order-ref { font-family: monospace; font-size: 10px; color: #9ca3af; word-break: break-all; margin-top: 16px; }
  </style>
</head>
<body>
  <div class="header">
    <div class="logo">Merry360X</div>
    <div class="receipt-title">Payment Receipt</div>
    <div class="receipt-number">${receiptNumber}</div>
  </div>
  
  <div class="section">
    <div class="section-title">Customer Details</div>
    <div class="row"><span class="label">Name</span><span class="value">${guestName}</span></div>
    <div class="row"><span class="label">Email</span><span class="value">${guestEmail}</span></div>
    ${guestPhone ? `<div class="row"><span class="label">Phone</span><span class="value">${guestPhone}</span></div>` : ''}
  </div>
  
  <div class="section">
    <div class="section-title">Payment Details</div>
    <div class="row"><span class="label">Date</span><span class="value">${bookingDate}</span></div>
    <div class="row"><span class="label">Method</span><span class="value">Mobile Money</span></div>
    <div class="row"><span class="label">Status</span><span class="value"><span class="paid-badge">PAID</span></span></div>
  </div>
  
  ${items.length > 1 ? `
  <div class="section">
    <div class="section-title">Booking Items</div>
    ${items.map((item, idx) => {
      const itemName = item.title || item.name || "Item";
      const itemPrice = formatMoney(item.calculated_price || item.price, item.calculated_price_currency || item.currency || 'USD');
      const itemIcon = item.metadata?.type === 'tour' ? '🗺️' : item.metadata?.type === 'transport' ? '🚗' : '🏠';
      return `<div class="row"><span class="label">${itemIcon} ${itemName}</span><span class="value">${itemPrice}</span></div>`;
    }).join('')}
  </div>
  ` : ''}
  
  ${checkout.base_price_amount || checkout.service_fee_amount ? `
  <div class="section">
    <div class="section-title">Price Breakdown</div>
    ${checkout.base_price_amount ? `<div class="row"><span class="label">Subtotal</span><span class="value">${formatMoney(checkout.base_price_amount, checkout.currency)}</span></div>` : ''}
    ${checkout.service_fee_amount ? `<div class="row"><span class="label">Service Fee</span><span class="value">+${formatMoney(checkout.service_fee_amount, checkout.currency)}</span></div>` : ''}
    ${checkout.host_earnings_amount ? `<div class="row"><span class="label">Host Receives</span><span class="value" style="color: #059669;">${formatMoney(checkout.host_earnings_amount, checkout.currency)}</span></div>` : ''}
  </div>
  ` : ''}
  
  <div class="total-row">
    <div class="row" style="border: none;">
      <span class="total-label">Total Amount</span>
      <span class="total-value">${totalAmount}</span>
    </div>
  </div>
  
  <div class="footer">
    <p>Thank you for booking with Merry360X</p>
    <p>support@merry360x.com | merry360x.com</p>
    <div class="order-ref">Order: ${checkout.id}</div>
  </div>
</body>
</html>
  `;

  // Return as base64 for email attachment
  return Buffer.from(receiptHtml).toString('base64');
}

// Send confirmation email using Brevo API
async function sendConfirmationEmail(checkout, items, bookingIds, reviewTokens, supabase = null) {
  if (!BREVO_API_KEY) {
    console.log("⚠️ Brevo API key not configured, skipping email");
    return false;
  }

  if (checkout?.metadata?.confirmation_email_sent) {
    console.log(`ℹ️ Confirmation email already sent for checkout ${checkout.id}, skipping duplicate send.`);
    return true;
  }

  const guestEmailValidation = validateRecipientEmail(checkout.email);
  if (!guestEmailValidation.ok) {
    console.log("⚠️ Skipping guest confirmation email: invalid recipient", { reason: guestEmailValidation.reason });
    return false;
  }

  const html = generateConfirmationEmail(checkout, items, bookingIds, reviewTokens);
  const receiptBase64 = generateReceiptPDF(checkout, items, bookingIds);
  const guestName = checkout.name || "Guest";
  const receiptNumber = `MRY-${Date.now().toString(36).toUpperCase()}`;

  try {
    const response = await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: {
        "accept": "application/json",
        "api-key": BREVO_API_KEY,
        "content-type": "application/json",
      },
      body: JSON.stringify(
        buildBrevoSmtpPayload({
          senderName: "Merry360X",
          senderEmail: "support@merry360x.com",
          to: [
            {
              email: guestEmailValidation.email,
              name: guestName,
            },
          ],
          subject: `Booking Confirmed - ${receiptNumber}`,
          htmlContent: html,
          attachment: [
            {
              content: receiptBase64,
              name: `Receipt-${receiptNumber}.html`,
            },
          ],
          tags: ["booking", "payment-confirmation"],
        })
      ),
    });

    const result = await response.json();
    
    if (response.ok) {
      console.log(`📧 Confirmation email sent to ${guestEmailValidation.email}: ${result.messageId}`);
      if (supabase && checkout?.id) {
        try {
          const updatedMeta = {
            ...(checkout.metadata || {}),
            confirmation_email_sent: true,
            confirmation_email_sent_at: new Date().toISOString(),
          };
          await supabase
            .from("checkout_requests")
            .update({ metadata: updatedMeta })
            .eq("id", checkout.id);
        } catch (_) {}
      }
      return true;
    } else {
      console.error("❌ Brevo API error:", result);
      return false;
    }
  } catch (error) {
    console.error("❌ Failed to send confirmation email:", error.message);
    return false;
  }
}

// Send host notification email
async function sendHostNotification(supabase, booking, item) {
  if (!BREVO_API_KEY) {
    console.log("⚠️ Brevo API key not configured, skipping host notification");
    return false;
  }

  try {
    console.log(`🔔 Attempting to send host notification for item:`, { item_type: item.item_type, reference_id: item.reference_id });
    
    // Fetch host information based on item type
    let hostEmail = null;
    let hostName = null;
    let hostId = null;
    let itemTitle = item.title || item.name || "Your Service";
    let itemType = "service";

    if (item.item_type === 'property') {
      const { data: property, error: propError } = await supabase
        .from('properties')
        .select('title, host_id')
        .eq('id', item.reference_id)
        .single();
      
      if (propError) {
        console.error("❌ Error fetching property:", propError);
        return false;
      }
      
      if (property) {
        itemTitle = property.title;
        itemType = "property";
        hostId = property.host_id;
      }
    } else if (item.item_type === 'tour' || item.item_type === 'tour_package') {
      const table = item.item_type === 'tour' ? 'tours' : 'tour_packages';
      const hostField = item.item_type === 'tour' ? 'created_by' : 'host_id';
      
      const { data: tour, error: tourError } = await supabase
        .from(table)
        .select(`title, ${hostField}`)
        .eq('id', item.reference_id)
        .single();
      
      if (tourError) {
        console.error(`❌ Error fetching ${table}:`, tourError);
        return false;
      }
      
      if (tour) {
        itemTitle = tour.title;
        itemType = "tour";
        hostId = tour[hostField];
      }
    } else if (item.item_type === 'transport_vehicle') {
      const { data: vehicle, error: vehError } = await supabase
        .from('transport_vehicles')
        .select('title, owner_id, created_by')
        .eq('id', item.reference_id)
        .maybeSingle();
      
      if (vehError) {
        console.error("❌ Error fetching vehicle:", vehError);
      }
      
      if (vehicle) {
        itemTitle = vehicle.title;
        itemType = "transport";
        hostId = vehicle.owner_id || vehicle.created_by;
      }
    } else if (item.item_type === 'airport_transfer_pricing') {
      const { data: pricing, error: pError } = await supabase
        .from("airport_transfer_pricing")
        .select(`
          id,
          vehicle_id,
          route_id,
          vehicle:transport_vehicles(id, title, owner_id, created_by),
          route:airport_transfer_routes(from_location, to_location)
        `)
        .eq("id", item.reference_id)
        .maybeSingle();

      if (pError) {
        console.error("❌ Error fetching airport_transfer_pricing:", pError);
      }

      if (pricing) {
        const fromLoc = pricing.route?.from_location || "Airport";
        const toLoc = pricing.route?.to_location || "Destination";
        const vehTitle = pricing.vehicle?.title || "Airport Transfer";
        itemTitle = `${vehTitle} (${fromLoc} → ${toLoc})`;
        itemType = "transport";
        hostId = pricing.vehicle?.owner_id || pricing.vehicle?.created_by || null;
      }
    } else if (item.item_type === 'transport_route' || item.item_type === 'transport_service') {
      const { data: route, error: rError } = await supabase
        .from("transport_routes")
        .select("id, title, from_location, to_location, created_by")
        .eq("id", item.reference_id)
        .maybeSingle();

      if (rError) {
        console.error("❌ Error fetching transport_routes:", rError);
      }

      if (route) {
        itemTitle = route.title || `Transfer (${route.from_location || ""} → ${route.to_location || ""})`;
        itemType = "transport";
        hostId = route.created_by || null;
      }
    }

    if (!hostId) {
      console.log("⚠️ No host ID found for item:", item.reference_id);
      return false;
    }

    // Now fetch the host profile
    const { data: profile, error: profileError } = await supabase
      .from('profiles')
      .select('email, full_name')
      .eq('id', hostId)
      .single();
    
    if (profileError || !profile) {
      console.error("❌ Error fetching host profile:", profileError);
      return false;
    }
    
    hostEmail = profile.email;
    hostName = profile.full_name;

    const hostEmailValidation = validateRecipientEmail(hostEmail);
    if (!hostEmailValidation.ok) {
      console.log("⚠️ Skipping host notification email: invalid host recipient", { hostId, reason: hostEmailValidation.reason });
      return false;
    }

    hostEmail = hostEmailValidation.email;

    console.log(`✅ Found host email: ${hostEmail} for ${itemType}: ${itemTitle}`);

    const guestName = booking.guest_name || "A guest";
    const guestEmail = booking.guest_email || "";
    const guestPhone = booking.guest_phone || "";
    const checkIn = formatDate(booking.check_in);
    const checkOut = formatDate(booking.check_out);
    const hostEarningsCurrency = item?.calculated_price_currency || item?.currency || booking.currency || "RWF";
    const hostReceivesAmount = formatMoney(
      computeHostReceivesAmount(item, booking),
      hostEarningsCurrency
    );
    const bookingRef = `MRY-${booking.id.slice(0, 8).toUpperCase()}`;

    const hostHtml = renderMinimalEmail({
      eyebrow: "New Booking",
      title: "You received a new booking",
      subtitle: `Hi ${hostName || "Host"}, a guest booked your ${itemType}.`,
      bodyHtml: keyValueRows([
        { label: "Item", value: escapeHtml(itemTitle) },
        { label: "Booking Ref", value: escapeHtml(bookingRef) },
        { label: "Guest", value: escapeHtml(guestName) },
        { label: "Guest Email", value: guestEmail ? `<a href="mailto:${escapeHtml(guestEmail)}" style="color:#111827;text-decoration:none;">${escapeHtml(guestEmail)}</a>` : "—" },
        { label: "Guest Phone", value: guestPhone ? `<a href="tel:${escapeHtml(guestPhone)}" style="color:#111827;text-decoration:none;">${escapeHtml(guestPhone)}</a>` : "—" },
        { label: "Check-in", value: escapeHtml(checkIn) },
        { label: "Check-out", value: escapeHtml(checkOut) },
        { label: "Guests", value: escapeHtml(`${booking.guests || 1}`) },
        { label: "Your Earnings", value: escapeHtml(hostReceivesAmount) },
      ]),
      ctaText: "Open Host Dashboard",
      ctaUrl: "https://merry360x.com/host-dashboard",
    });

    const response = await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: {
        "accept": "application/json",
        "api-key": BREVO_API_KEY,
        "content-type": "application/json",
      },
      body: JSON.stringify(
        buildBrevoSmtpPayload({
          senderName: "Merry360X",
          senderEmail: "support@merry360x.com",
          to: [
            {
              email: hostEmail,
              name: hostName || "Host",
            },
          ],
          subject: `New Booking: ${itemTitle} - ${bookingRef}`,
          htmlContent: hostHtml,
          tags: ["booking", "host-notification"],
        })
      ),
    });

    const result = await response.json();
    
    if (response.ok) {
      console.log(`📧 Host notification sent to ${hostEmail}: ${result.messageId}`);
      return true;
    } else {
      console.error("❌ Brevo API error for host notification:", result);
      return false;
    }
  } catch (error) {
    console.error("❌ Failed to send host notification:", error.message);
    return false;
  }
}

function json(res, status, body) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  res.end(JSON.stringify(body));
}

/**
 * PawaPay Webhook Handler
 * 
 * CRITICAL: This handles asynchronous payment status updates from PawaPay
 * 
 * Webhook URL: https://merry360x.com/api/pawapay-webhook
 * 
 * PawaPay will POST here when payment status changes:
 * - SUBMITTED: Payment initiated
 * - ACCEPTED: Payment processing
 * - ENQUEUED: Payment queued (provider temporarily degraded)
 * - COMPLETED: Payment successful ✅
 * - FAILED: Payment failed (insufficient funds, etc) ❌
 * - REJECTED: Payment rejected
 * - CANCELLED: Payment cancelled
 */
export default async function handler(req, res) {
  // Handle CORS preflight
  if (req.method === "OPTIONS") {
    return json(res, 200, { ok: true });
  }

  if (req.method !== "POST") {
    return json(res, 405, { error: "Method not allowed" });
  }

  try {
    const event = req.body;
    
    console.log("📥 PawaPay webhook received:", JSON.stringify(event, null, 2));

    // Extract payment details from webhook
    const depositId = event.depositId;
    const status = event.status; // COMPLETED, FAILED, SUBMITTED, ACCEPTED, ENQUEUED, REJECTED, CANCELLED
    const failureReason = event.failureReason;
    const created = event.created;
    const lastUpdated = event.lastUpdatedAt;

    if (!depositId) {
      console.error("❌ No depositId in webhook");
      return json(res, 400, { error: "Missing depositId" });
    }

    // Initialize Supabase
    if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
      console.error("❌ Missing Supabase credentials");
      return json(res, 500, { error: "Server configuration error" });
    }

    const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

    // Find the checkout request by depositId (stored in dpo_transaction_id field)
    const { data: checkouts, error: fetchError } = await supabase
      .from("checkout_requests")
      .select("id, user_id, payment_status, email, name, phone, total_amount, currency, metadata")
      .eq("dpo_transaction_id", depositId)
      .limit(1);

    if (fetchError) {
      console.error("❌ Database error:", fetchError);
      return json(res, 500, { error: "Database error" });
    }

    if (!checkouts || checkouts.length === 0) {
      console.warn(`⚠️ No checkout found for depositId: ${depositId}`);
      // Still return 200 to acknowledge webhook
      return json(res, 200, { ok: true, message: "Checkout not found" });
    }

    const checkout = checkouts[0];
    let newPaymentStatus = checkout.payment_status;
    let shouldNotify = false;
    let shouldCreateBookings = false;

    // Map PawaPay status to our system
    switch (status) {
      case "COMPLETED":
        newPaymentStatus = "paid";
        shouldCreateBookings = true;
        shouldNotify = true;
        console.log(`✅ Payment COMPLETED for checkout ${checkout.id}`);
        break;
      
      case "FAILED":
      case "REJECTED":
      case "CANCELLED":
        newPaymentStatus = "failed";
        shouldNotify = true;
        console.log(`❌ Payment ${status} for checkout ${checkout.id}${failureReason ? ` - ${failureReason}` : ''}`);
        break;
      
      case "SUBMITTED":
      case "ACCEPTED":
      case "ENQUEUED":
        newPaymentStatus = "pending";
        console.log(`⏳ Payment ${status} for checkout ${checkout.id}`);
        break;
      
      default:
        console.warn(`⚠️ Unknown status: ${status}`);
    }

    // Prepare update payload
    const currentMetadata = checkout.metadata || {};
    const updateData = {
      payment_status: newPaymentStatus,
      updated_at: new Date().toISOString(),
      metadata: {
        ...currentMetadata,
        pawapay_webhook: {
          status,
          depositId,
          failureReason: failureReason || null,
          received_at: new Date().toISOString(),
          created,
          lastUpdated
        }
      }
    };

    // If failed, also store the failure reason in a dedicated field
    if (newPaymentStatus === "failed" && failureReason) {
      updateData.payment_error = failureReason;
    }

    // Atomic update with optimistic locking
    const { data: updated, error: updateError } = await supabase
      .from("checkout_requests")
      .update(updateData)
      .eq("id", checkout.id)
      .eq("payment_status", checkout.payment_status) // Only update if status hasn't changed
      .select("id, payment_status")
      .single();

    if (updateError) {
      console.error("❌ Failed to update checkout:", updateError);
      // Check if it was a concurrent update
      if (updateError.code === 'PGRST116') {
        console.log("⚠️ Payment status already updated by another process");
        return json(res, 200, { ok: true, message: "Already processed" });
      }
      return json(res, 500, { error: "Update failed" });
    }

    if (!updated) {
      console.log("⚠️ Payment status already changed, skipping update");
      return json(res, 200, { ok: true, message: "Already processed" });
    }

    console.log(`✅ Checkout ${checkout.id} updated: ${checkout.payment_status} → ${newPaymentStatus}`);

    let postBookingSync = { handled: false };
    try {
      postBookingSync = await syncPostBookingChargeFromCheckout(supabase, checkout, newPaymentStatus);
    } catch (syncErr) {
      console.warn("Post-booking sync failed in webhook", {
        checkoutId: checkout.id,
        error: syncErr?.message || String(syncErr),
      });
    }

    if (shouldCreateBookings) {
      await upsertSavedMobileMoneyMethod({
        supabase,
        checkoutData: checkout,
        providerHint: checkout?.metadata?.payment_provider || event?.correspondent || null,
        phoneNumberHint: event?.payer?.address?.value || checkout?.phone || null,
        depositId,
        correspondent: event?.correspondent || null,
        source: "pawapay_webhook",
      });
    }

    // Create bookings when payment is completed
    let createdBookingIds = [];
    if (shouldCreateBookings && !postBookingSync.handled && checkout.metadata?.items) {
      console.log("📦 Creating bookings from checkout items...");
      const items = checkout.metadata.items;
      const bookingDetails = checkout.metadata.booking_details;
      
      for (const item of items) {
        try {
          const isTransportItem =
            item.item_type === 'transport_vehicle' ||
            item.item_type === 'airport_transfer_pricing' ||
            item.item_type === 'transport_route' ||
            item.item_type === 'transport_service';

          // Derive the property stay dates from siblings in the cart (used as fallback for transfer dates)
          const propertyItem = (checkout?.metadata?.items || []).find((i) => i.item_type === 'property');
          const stayCheckIn = propertyItem?.metadata?.check_in || null;
          const stayCheckOut = propertyItem?.metadata?.check_out || null;

          // Handle airport transfer pricing item: resolve vehicle and check if this order already has a transport booking for it
          if (item.item_type === 'airport_transfer_pricing') {
            let vehicleId = null;
            try {
              const { data: pricingRow } = await supabase
                .from("airport_transfer_pricing")
                .select("vehicle_id")
                .eq("id", item.reference_id)
                .maybeSingle();
              vehicleId = pricingRow?.vehicle_id || null;
            } catch (e) {
              console.warn("Error fetching airport_transfer_pricing vehicle_id:", e);
            }

            const resolvedVehicleId = vehicleId || item.transport_vehicle_id || item.reference_id;

            // Check if an existing booking for this order and vehicle already exists (e.g. pickup was already inserted)
            const { data: existingTransport } = await supabase
              .from("bookings")
              .select("id, total_price, check_in, check_out, special_requests, external_reference")
              .eq("order_id", checkout.id)
              .eq("transport_id", resolvedVehicleId)
              .limit(1);

            if (existingTransport && existingTransport.length > 0) {
              const existing = existingTransport[0];
              const legPrice = Number(item.calculated_price || item.price || 0);
              const newTotal = Number(existing.total_price || 0) + legPrice;
              const newCheckOut = stayCheckOut || item.metadata?.check_out || existing.check_out;
              const legLabel = item.metadata?.route_name || item.name || "Airport Transfer";
              const updatedRequests = [existing.special_requests, `Leg 2: ${legLabel}`].filter(Boolean).join(" | ");
              const combinedRefs = existing.external_reference ? `${existing.external_reference},${item.reference_id}` : item.reference_id;

              await supabase
                .from("bookings")
                .update({
                  total_price: newTotal,
                  check_out: newCheckOut,
                  special_requests: updatedRequests,
                  external_reference: combinedRefs,
                })
                .eq("id", existing.id);

              createdBookingIds.push(existing.id);
              continue;
            }

            const bookingData = {
              guest_id: checkout.user_id,
              guest_name: checkout.name || null,
              guest_email: checkout.email || null,
              guest_phone: checkout.phone || null,
              order_id: checkout.id,
              total_price: item.calculated_price || item.price,
              currency: item.calculated_price_currency || item.currency || 'USD',
              payment_status: 'paid',
              payment_method: 'mobile_money',
              referral_code: checkout.referral_code || checkout.metadata?.referral_code || null,
              guests: bookingDetails?.guests || item.metadata?.guests || 1,
              review_token: crypto.randomUUID(),
              booking_type: 'transport',
              transport_id: resolvedVehicleId,
              external_reference: item.reference_id,
              special_requests: item.metadata?.route_name || item.name || "Airport Transfer",
              check_in:
                bookingDetails?.check_in ||
                item.metadata?.check_in ||
                bookingDetails?.pickup_date ||
                item.metadata?.pickup_date ||
                stayCheckIn ||
                new Date().toISOString().split('T')[0],
              check_out:
                bookingDetails?.check_out ||
                item.metadata?.check_out ||
                stayCheckOut ||
                bookingDetails?.check_in ||
                stayCheckIn ||
                new Date().toISOString().split('T')[0],
              status: 'confirmed',
              confirmation_status: null,
            };

            const { data: bData, error: bookingError } = await supabase
              .from("bookings")
              .insert(bookingData)
              .select("id, total_price, currency, guest_id")
              .single();

            if (!bookingError && bData?.id) {
              createdBookingIds.push(bData.id);
              const refCode = checkout.referral_code || checkout.metadata?.referral_code;
              if (refCode) await ensureAffiliateCommission(supabase, bData, refCode);
            }
            continue;
          }

          const relationField =
            item.item_type === 'property'
              ? 'property_id'
              : isTransportItem
                ? 'transport_id'
                : 'tour_id';

          // Check if booking already exists for this order and item
          const { data: existingBooking } = await supabase
            .from("bookings")
            .select("id")
            .eq("order_id", checkout.id)
            .eq(relationField, item.reference_id)
            .limit(1);

          if (existingBooking && existingBooking.length > 0) {
            console.log(`⏭️ Booking already exists for item ${item.reference_id}, skipping...`);
            createdBookingIds.push(existingBooking[0].id);
            continue;
          const bookingData = {
            guest_id: checkout.user_id,
            guest_name: checkout.name || null,
            guest_email: checkout.email || null,
            guest_phone: checkout.phone || null,
            order_id: checkout.id,
            total_price: item.calculated_price || item.price,
            currency: item.calculated_price_currency || item.currency || 'USD',
            payment_status: 'paid',
            payment_method: 'mobile_money',
            referral_code: checkout.referral_code || checkout.metadata?.referral_code || null,
            guests: bookingDetails?.guests || item.metadata?.guests || 1,
            review_token: crypto.randomUUID(),
            external_reference: item.reference_id,
          };

          if (item.item_type === 'property') {
            bookingData.booking_type = 'property';
            bookingData.property_id = item.reference_id;
            bookingData.check_in = bookingDetails?.check_in || item.metadata?.check_in;
            bookingData.check_out = bookingDetails?.check_out || item.metadata?.check_out;
            bookingData.status = 'confirmed';
            bookingData.confirmation_status = null;
          } else if (item.item_type === 'tour' || item.item_type === 'tour_package') {
            bookingData.booking_type = 'tour';
            bookingData.tour_id = item.reference_id;
            bookingData.check_in = bookingDetails?.check_in || item.metadata?.check_in || new Date().toISOString().split('T')[0];
            bookingData.check_out = bookingDetails?.check_out || item.metadata?.check_out || new Date().toISOString().split('T')[0];
            const tourTable = item.item_type === 'tour' ? 'tours' : 'tour_packages';
            const { data: listing } = await supabase.from(tourTable).select('requires_confirmation').eq('id', item.reference_id).single();
            if (listing?.requires_confirmation === true) {
              bookingData.status = 'pending';
              bookingData.confirmation_status = 'pending';
            } else {
              bookingData.status = 'confirmed';
              bookingData.confirmation_status = null;
            }
          } else if (item.item_type === 'transport_vehicle') {
            bookingData.booking_type = 'transport';
            bookingData.transport_id = item.reference_id;
            bookingData.check_in = bookingDetails?.check_in || item.metadata?.check_in || stayCheckIn || new Date().toISOString().split('T')[0];
            bookingData.check_out = bookingDetails?.check_out || item.metadata?.check_out || stayCheckOut || new Date().toISOString().split('T')[0];
            bookingData.status = 'confirmed';
            bookingData.confirmation_status = null;
          } else if (item.item_type === 'transport_route' || item.item_type === 'transport_service') {
            bookingData.booking_type = 'transport';
            bookingData.transport_id = item.reference_id;
            bookingData.check_in =
              bookingDetails?.check_in ||
              item.metadata?.check_in ||
              stayCheckIn ||
              new Date().toISOString().split('T')[0];
            bookingData.check_out =
              bookingDetails?.check_out ||
              item.metadata?.check_out ||
              stayCheckOut ||
              bookingData.check_in;
            bookingData.status = 'confirmed';
            bookingData.confirmation_status = null;
          } else {
            console.warn(`Unknown item_type '${item.item_type}', skipping booking insertion.`);
            continue;
          }


          console.log("📝 Creating booking:", bookingData);

          let booking = null;
          const { data: bData, error: bookingError } = await supabase
            .from("bookings")
            .insert(bookingData)
            .select("id, total_price, currency, guest_id")
            .single();

          if (bookingError) {
            console.error("❌ Failed to create booking with full payload:", bookingError.message);
            // Fallback retry without referral_code on the booking record in case of trigger failure
            const fallbackData = { ...bookingData };
            delete fallbackData.referral_code;
            const { data: fbData, error: fbError } = await supabase
              .from("bookings")
              .insert(fallbackData)
              .select("id, total_price, currency, guest_id")
              .single();
            if (fbError) {
              console.error("❌ Fallback booking creation also failed:", fbError.message);
            } else {
              booking = fbData;
            }
          } else {
            booking = bData;
          }

          if (booking) {
            console.log(`✅ Booking created: ${booking.id}`);
            createdBookingIds.push(booking.id);

            // Ensure referral partner commission is credited accurately
            const refCode = checkout.referral_code || checkout.metadata?.referral_code;
            if (refCode) {
              await ensureAffiliateCommission(supabase, booking, refCode);
            }
          }
        } catch (bookingErr) {
          console.error("❌ Booking creation error:", bookingErr);
        }
      }
    }

    // Send email notification if payment completed
    if (shouldNotify && !postBookingSync.handled && checkout.email && newPaymentStatus === "paid") {
      console.log(`📧 Sending confirmation email to ${checkout.email}...`);
      const items = checkout.metadata?.items || [];

      // Fetch review_tokens for created bookings
      let reviewTokens = [];
      if (createdBookingIds.length > 0) {
        const { data: tokenData } = await supabase
          .from("bookings")
          .select("id, review_token")
          .in("id", createdBookingIds);
        reviewTokens = tokenData || [];
      }

      await sendConfirmationEmail(checkout, items, createdBookingIds, reviewTokens, supabase);
      
      // Send host notifications for each booking created
      if (createdBookingIds.length > 0 && items.length > 0) {
        console.log(`📧 Sending host notifications for ${createdBookingIds.length} bookings...`);
        for (let i = 0; i < createdBookingIds.length; i++) {
          const bookingId = createdBookingIds[i];
          const item = items[i];
          
          if (bookingId && item) {
            console.log(`Processing host notification for booking ${i + 1}/${createdBookingIds.length}:`, { bookingId, item_type: item.item_type });
            
            // Fetch the created booking details
            const { data: booking, error: bookingError } = await supabase
              .from("bookings")
              .select("*")
              .eq("id", bookingId)
              .single();
            
            if (bookingError) {
              console.error(`❌ Error fetching booking ${bookingId}:`, bookingError);
              continue;
            }
            
            if (booking) {
              console.log(`📦 Fetched booking details for ${bookingId}`);
              const notificationSent = await sendHostNotification(supabase, booking, item);
              if (notificationSent) {
                console.log(`✅ Host notification sent successfully for booking ${bookingId}`);
              } else {
                console.log(`⚠️ Host notification failed for booking ${bookingId}`);
              }
            } else {
              console.log(`⚠️ No booking found for ID ${bookingId}`);
            }
          }
        }
        console.log(`✅ Completed processing all ${createdBookingIds.length} host notifications`);
      }
    }

    // Acknowledge webhook (VERY IMPORTANT - always return 200)
    return json(res, 200, { 
      ok: true, 
      checkoutId: checkout.id,
      status: newPaymentStatus,
      bookingsCreated: shouldCreateBookings
    });

  } catch (error) {
    console.error("❌ Webhook error:", error);
    // Still return 200 to prevent PawaPay from retrying
    return json(res, 200, { ok: true, error: error.message });
  }
}
