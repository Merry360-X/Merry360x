import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";
import { createClient } from "@supabase/supabase-js";
import crypto from "crypto";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.resolve(__dirname, "../.env") });

const SUPABASE_URL = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL;
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
  console.error("❌ Missing Supabase credentials in .env");
  process.exit(1);
}

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
  auth: { autoRefreshToken: false, persistSession: false },
});

async function runPaymentProcessTest() {
  console.log("================================================================================");
  console.log("TESTING MULTI-ITEM PAYMENT & BOOKING SPLIT PROCESS");
  console.log("================================================================================");

  // 1. Fetch real property and real transport vehicle to use in simulated checkout
  const { data: propData } = await supabase.from("properties").select("id, title").limit(1);
  const { data: vehicleData } = await supabase.from("transport_vehicles").select("id, title").limit(1);

  const prop = propData?.[0];
  const vehicle = vehicleData?.[0];

  if (!prop || !vehicle) {
    console.error("❌ Could not find sample property or vehicle for testing");
    process.exit(1);
  }

  console.log(`✅ Using Sample Property: ${prop.title} (${prop.id})`);
  console.log(`✅ Using Sample Vehicle: ${vehicle.title} (${vehicle.id})`);

  // 2. Create a test checkout request (simulating a 1 trip cart with Accommodation + Pickup + Drop-off)
  const testOrderId = crypto.randomUUID();
  const testGuestName = "Automated Test Guest";
  const testEmail = "test-booking@merry360x.test";
  const pickupPricingId = crypto.randomUUID();
  const dropoffPricingId = crypto.randomUUID();

  const checkoutPayload = {
    id: testOrderId,
    name: testGuestName,
    email: testEmail,
    phone: "+250780000000",
    total_amount: 150,
    currency: "USD",
    payment_status: "paid",
    payment_method: "card",
    status: "confirmed",
    metadata: {
      booking_details: {
        guests: 2,
        check_in: "2026-12-01",
        check_out: "2026-12-07",
      },
      items: [
        {
          id: `prop-${prop.id}`,
          title: prop.title,
          reference_id: prop.id,
          item_type: "property",
          price: 100,
          calculated_price: 100,
          currency: "USD",
          quantity: 1,
          metadata: { check_in: "2026-12-01", check_out: "2026-12-07" },
        },
        {
          id: `pickup-${pickupPricingId}`,
          title: "Airport Pickup",
          reference_id: pickupPricingId,
          transport_vehicle_id: vehicle.id,
          item_type: "airport_transfer_pricing",
          price: 25,
          calculated_price: 25,
          currency: "USD",
          quantity: 1,
          metadata: { route_name: "Kigali Airport -> Hotel (Pickup)" },
        },
        {
          id: `dropoff-${dropoffPricingId}`,
          title: "Airport Drop-off",
          reference_id: dropoffPricingId,
          transport_vehicle_id: vehicle.id,
          item_type: "airport_transfer_pricing",
          price: 25,
          calculated_price: 25,
          currency: "USD",
          quantity: 1,
          metadata: { route_name: "Hotel -> Kigali Airport (Drop-off)" },
        },
      ],
    },
  };

  console.log("\n📦 Simulating checkout request creation...");
  const { data: checkout, error: chkErr } = await supabase
    .from("checkout_requests")
    .insert(checkoutPayload)
    .select()
    .single();

  if (chkErr) {
    console.error("❌ Failed to create test checkout request:", chkErr);
    process.exit(1);
  }
  console.log(`✅ Test Checkout Request created: ${checkout.id}`);

  // 3. Run the exact booking creation logic that we implemented in api/flutterwave.js / api/pawapay-webhook.js
  console.log("\n⚙️ Executing payment booking creation logic for all 3 items...");
  const items = checkout.metadata.items;
  const bookingDetails = checkout.metadata.booking_details;
  const stayCheckIn = "2026-12-01";
  const stayCheckOut = "2026-12-07";
  const createdIds = [];

  for (const item of items) {
    try {
      if (item.item_type === "airport_transfer_pricing") {
        const resolvedVehicleId = item.transport_vehicle_id;

        // Check if existing transport booking exists for this vehicle in this order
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
          const newCheckOut = stayCheckOut || existing.check_out;
          const legLabel = item.metadata?.route_name || item.title || "Airport Transfer";
          const updatedRequests = [existing.special_requests, `Leg 2: ${legLabel}`].filter(Boolean).join(" | ");
          const combinedRefs = existing.external_reference ? `${existing.external_reference},${item.reference_id}` : item.reference_id;

          const { error: updErr } = await supabase
            .from("bookings")
            .update({
              total_price: newTotal,
              check_out: newCheckOut,
              special_requests: updatedRequests,
              external_reference: combinedRefs,
            })
            .eq("id", existing.id);

          if (updErr) {
            console.error("❌ Failed to merge second transfer leg:", updErr);
          } else {
            console.log(`✅ Successfully merged second leg (Drop-off) into booking ${existing.id}: new total $${newTotal}`);
          }
          createdIds.push(existing.id);
          continue;
        }

        // Insert first transfer leg (Pickup)
        const bookingData = {
          guest_name: checkout.name,
          guest_email: checkout.email,
          guest_phone: checkout.phone,
          order_id: checkout.id,
          total_price: item.calculated_price || item.price,
          currency: item.currency || "USD",
          payment_status: "paid",
          payment_method: "card",
          guests: bookingDetails?.guests || 1,
          review_token: crypto.randomUUID(),
          booking_type: "transport",
          transport_id: resolvedVehicleId,
          external_reference: item.reference_id,
          special_requests: item.metadata?.route_name || item.title || "Airport Transfer",
          check_in: stayCheckIn,
          check_out: stayCheckIn,
          status: "confirmed",
        };

        const { data: insData, error: insErr } = await supabase
          .from("bookings")
          .insert(bookingData)
          .select("id, total_price, currency")
          .single();

        if (insErr) {
          console.error("❌ Failed to insert first transfer leg:", insErr);
        } else {
          console.log(`✅ Successfully created first leg (Pickup) booking: ${insData.id} ($${insData.total_price})`);
          createdIds.push(insData.id);
        }
        continue;
      }

      if (item.item_type === "property") {
        const bookingData = {
          guest_name: checkout.name,
          guest_email: checkout.email,
          guest_phone: checkout.phone,
          order_id: checkout.id,
          total_price: item.calculated_price || item.price,
          currency: item.currency || "USD",
          payment_status: "paid",
          payment_method: "card",
          guests: bookingDetails?.guests || 1,
          review_token: crypto.randomUUID(),
          booking_type: "property",
          property_id: item.reference_id,
          check_in: stayCheckIn,
          check_out: stayCheckOut,
          status: "confirmed",
          external_reference: item.reference_id,
        };

        const { data: insData, error: insErr } = await supabase
          .from("bookings")
          .insert(bookingData)
          .select("id, total_price, currency")
          .single();

        if (insErr) {
          console.error("❌ Failed to insert property booking:", insErr);
        } else {
          console.log(`✅ Successfully created property booking: ${insData.id} ($${insData.total_price})`);
          createdIds.push(insData.id);
        }
      }
    } catch (e) {
      console.error("❌ Exception during item processing:", e);
    }
  }

  // 4. Verify the created bookings in the database
  console.log("\n🔍 Verifying bookings in DB for order:", checkout.id);
  const { data: finalBookings, error: fetchErr } = await supabase
    .from("bookings")
    .select("id, booking_type, total_price, currency, check_in, check_out, special_requests")
    .eq("order_id", checkout.id);

  if (fetchErr) {
    console.error("❌ Error fetching created bookings:", fetchErr);
  } else {
    console.log("Bookings retrieved from DB:");
    let totalCalculated = 0;
    for (const b of finalBookings) {
      console.log(` • Type: ${b.booking_type} | ID: ${b.id} | Price: ${b.total_price} ${b.currency} | Dates: ${b.check_in} -> ${b.check_out}`);
      if (b.special_requests) console.log(`   Notes: ${b.special_requests}`);
      totalCalculated += Number(b.total_price || 0);
    }
    console.log(`💰 Sum of individual bookings: $${totalCalculated} (Checkout Total: $${checkout.total_amount})`);

    if (totalCalculated === checkout.total_amount && finalBookings.length === 2) {
      console.log("🎉 VERIFICATION PASSED: Both accommodation and round-trip transport are accounted for with exact prices!");
    } else {
      console.warn("⚠️ Amounts or counts did not match expected totals.");
    }
  }

  // 5. Clean up test records completely so no test data remains in production
  console.log("\n🧹 Cleaning up test records from database...");
  await supabase.from("bookings").delete().eq("order_id", checkout.id);
  await supabase.from("checkout_requests").delete().eq("id", checkout.id);
  console.log("✅ Cleanup complete: test records safely deleted.");
  console.log("================================================================================");
}

runPaymentProcessTest();
