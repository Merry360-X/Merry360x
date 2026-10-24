import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { usePreferences } from "@/hooks/usePreferences";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { AffiliatesManagement } from "@/components/AffiliatesManagement";
import { AdminTransportManagement } from "@/components/AdminTransportManagement";
import { SupportChat } from "@/components/SupportChat";
import { TicketActivityLogs } from "@/components/TicketActivityLogs";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/contexts/AuthContext";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";
import { formatMoney, formatNumber } from "@/lib/money";
import {
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";
import { Area, AreaChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import {
  PAWAPAY_PROCESSING_FEE_PERCENT,
  calculatePawaPayProcessing,
  calculateBookingFinancialsFromGuestPaidTotal,
  calculateBookingFinancialsFromDiscountedListing,
  getGuestFeePercent,
  getProviderFeePercent,
  setAccommodationGuestFeePercent as persistAccommodationGuestFeePercent,
} from "@/lib/fees";
import { getTourPriceSuffix, getTourPricingModel } from "@/lib/tour-pricing";
import { normalizeAdminMetrics } from "@/lib/admin-metrics";
import { logError, uiErrorMessage } from "@/lib/ui-errors";
import { convertAmount } from "@/lib/fx";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import {
  Users,
  Home,
  Car,
  MapPin,
  Calendar,
  CreditCard,
  FileText,
  Star,
  MessageSquare,
  Shield,
  BarChart3,
  CheckCircle,
  XCircle,
  AlertTriangle,
  Eye,
  EyeOff,
  Trash2,
  Ban,
  RefreshCw,
  Download,
  Search,
  UserPlus,
  DollarSign,
  Activity,
  Megaphone,
  Image as ImageIcon,
  AlertCircle,
  Mail,
  UserX,
  Headset,
  Send,
  Clock,
  Banknote,
  Loader2,
  User,
  Hash,
  Phone,
  Wallet,
  Percent,
  PlusCircle,
} from "lucide-react";
import LoadingSpinner from "@/components/LoadingSpinner";
import AdminAddExternalBookingDialog from "@/components/AdminAddExternalBookingDialog";

interface MetricCardProps {
  label: string;
  value: string;
  icon: React.ReactNode;
  accentColor: string;
  accentGradient: string;
  subLabel?: string;
}

const MetricCard = ({ label, value, icon, accentColor, accentGradient, subLabel }: MetricCardProps) => {
  const { resolvedTheme } = usePreferences();
  const isDark = resolvedTheme === 'dark';
  return (
  <div
    style={{
      background: isDark ? '#1E1E1E' : '#FFFFFF',
      borderRadius: '12px',
      padding: '12px',
      position: 'relative',
      overflow: 'hidden',
      boxShadow: isDark
        ? '0 4px 20px rgba(0, 0, 0, 0.3), 0 0 0 1px rgba(255, 255, 255, 0.03)'
        : '0 1px 3px rgba(0, 0, 0, 0.1), 0 0 0 1px rgba(0, 0, 0, 0.06)',
      border: isDark ? 'none' : '1px solid hsl(var(--border))',
      transition: 'transform 0.2s ease, box-shadow 0.2s ease',
    }}
    onMouseEnter={(e) => {
      e.currentTarget.style.transform = 'translateY(-2px)';
      e.currentTarget.style.boxShadow = isDark
        ? '0 8px 30px rgba(0, 0, 0, 0.4), 0 0 0 1px rgba(255, 255, 255, 0.05)'
        : '0 4px 12px rgba(0, 0, 0, 0.15), 0 0 0 1px rgba(0, 0, 0, 0.06)';
    }}
    onMouseLeave={(e) => {
      e.currentTarget.style.transform = 'translateY(0)';
      e.currentTarget.style.boxShadow = isDark
        ? '0 4px 20px rgba(0, 0, 0, 0.3), 0 0 0 1px rgba(255, 255, 255, 0.03)'
        : '0 1px 3px rgba(0, 0, 0, 0.1), 0 0 0 1px rgba(0, 0, 0, 0.06)';
    }}
  >
    <div
      style={{
        position: 'absolute',
        top: 0,
        left: 0,
        width: '4px',
        height: '100%',
        background: `linear-gradient(180deg, ${accentGradient})`,
        opacity: 0.8,
      }}
    />
    <div
      style={{
        position: 'absolute',
        top: 0,
        right: 0,
        width: '60px',
        height: '60px',
        background: `linear-gradient(135deg, ${accentColor}20, transparent)`,
        borderRadius: '0 0 0 60px',
        pointerEvents: 'none',
      }}
    />
    <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          width: '32px',
          height: '32px',
          background: `${accentColor}15`,
          borderRadius: '8px',
          color: accentColor,
        }}
      >
        {icon}
      </div>
    </div>
    <div style={{ marginTop: '8px' }}>
      <p
        style={{
          fontSize: '24px',
          fontWeight: '800',
          lineHeight: '1.2',
          color: isDark ? '#FFFFFF' : '#1a1a1a',
          margin: 0,
          letterSpacing: '-0.02em',
        }}
      >
        {value}
      </p>
      <p
        style={{
          fontSize: '13px',
          fontWeight: '500',
          color: isDark ? '#B3B3B3' : '#666666',
          margin: '4px 0 0 0',
          textTransform: 'uppercase',
          letterSpacing: '0.05em',
        }}
      >
        {label}
      </p>
      {subLabel && (
        <p
          style={{
            fontSize: '11px',
            fontWeight: '400',
            color: '#737373',
            margin: '6px 0 0 0',
          }}
        >
          {subLabel}
        </p>
     
      )}
    </div>
  </div>
);
};

type HostApplicationStatus = "draft" | "pending" | "approved" | "rejected";
const REGION_CHART_COLORS = ["#2563eb", "#06b6d4", "#f97316", "#22c55e", "#eab308", "#ef4444"];

type HostApplicationRow = {
  id: string;
  user_id: string;
  status: HostApplicationStatus;
  applicant_type: string | null;
  service_types: string[] | null;
  full_name: string | null;
  phone: string | null;
  about: string | null;
  national_id_number: string | null;
  national_id_photo_url: string | null;
  selfie_photo_url?: string | null;
  profile_complete?: boolean | null;
  tour_license_url?: string | null;
  rdb_certificate_url?: string | null;
  suspended?: boolean | null;
  suspension_reason?: string | null;
  suspended_at?: string | null;
  suspended_by?: string | null;
  business_name: string | null;
  business_tin: string | null;
  hosting_location: string | null;
  // Common listing fields
  listing_title: string | null;
  listing_location: string | null;
  listing_description: string | null;
  listing_currency: string | null;
  listing_images: string[] | null;
  // Property fields
  listing_property_type: string | null;
  listing_price_per_night: number | null;
  listing_max_guests: number | null;
  listing_bedrooms: number | null;
  listing_bathrooms: number | null;
  listing_amenities: string[] | null;
  // Tour fields
  listing_tour_category: string | null;
  listing_tour_duration_days: number | null;
  listing_tour_difficulty: string | null;
  listing_tour_price_per_person: number | null;
  listing_tour_max_group_size: number | null;
  // Transport fields
  listing_vehicle_type: string | null;
  listing_vehicle_seats: number | null;
  listing_vehicle_price_per_day: number | null;
  listing_vehicle_driver_included: boolean | null;
  listing_vehicle_provider_name: string | null;
  // Profile info (joined)
  profiles?: {
    full_name: string | null;
    email: string | null;
  } | null;
  created_at: string;
  updated_at: string | null;
};

type AdminUserRow = {
  user_id: string;
  email: string | null;
  created_at: string;
  last_sign_in_at: string | null;
  full_name: string | null;
  phone: string | null;
  is_suspended: boolean;
  is_verified: boolean;
};

type ProfileMediaRow = {
  user_id: string;
  full_name: string | null;
  email: string | null;
  avatar_url: string | null;
};

type RoleRow = { user_id: string; role: string; created_at: string };

type PropertyRow = {
  id: string;
  title: string;
  location: string | null;
  price_per_night: number | null;
  currency: string | null;
  is_published: boolean | null;
  host_id: string | null;
  rating: number | null;
  images: string[] | null;
  created_at: string;
};

type TourRow = {
  id: string;
  title: string;
  location: string | null;
  price_per_person: number | null;
  currency: string | null;
  is_published: boolean | null;
  images: string[] | null;
  created_by: string | null;
  created_at: string;
  source?: "tours" | "tour_packages";
  pricing_tiers?: unknown;
};

type TransportVehicleRow = {
  id: string;
  title: string;
  provider_name: string | null;
  vehicle_type: string | null;
  seats: number | null;
  price_per_day: number | null;
  currency: string | null;
  is_published: boolean | null;
  image_url: string | null;
  media: string[] | null;
  created_by: string | null;
  created_at: string;
};

type BookingRow = {
  id: string;
  property_id: string | null;
  tour_id: string | null;
  transport_id: string | null;
  booking_type: string | null;
  order_id: string | null;
  guest_id: string | null;
  guest_name: string | null;
  guest_email: string | null;
  guest_phone: string | null;
  is_guest_booking: boolean;
  check_in: string;
  check_out: string;
  guests: number;
  total_price: number;
  currency: string;
  status: string;
  payment_status: string | null;
  payment_method: string | null;
  special_requests: string | null;
  host_id: string | null;
  created_at: string;
  properties?: {
    title: string;
    images: string[] | null;
    host_id?: string | null;
  } | null;
  tour_packages?: {
    title: string;
    city: string;
    country: string;
    host_id?: string | null;
  } | null;
  transport_vehicles?: {
    title: string;
    vehicle_type: string;
    created_by?: string | null;
  } | null;
  profiles?: {
    id?: string;
    full_name: string | null;
    nickname: string | null;
    email: string | null;
    phone: string | null;
  };
  host_profile?: {
    full_name: string | null;
  };
  checkout_requests?: {
    id: string;
    total_amount: number | null;
    currency: string | null;
    payment_method: string | null;
    payment_status?: string | null;
    metadata?: Record<string, any> | null;
  } | null;
};

type ReviewRow = {
  id: string;
  property_id: string;
  user_id: string;
  rating: number;
  comment: string | null;
  is_hidden: boolean;
  created_at: string;
};

type SupportTicketRow = {
  id: string;
  user_id: string;
  subject: string;
  message: string;
  category: string | null;
  status: string;
  priority: string | null;
  response: string | null;
  created_at: string;
};

type AdminPostBookingDisputeRow = {
  id: string;
  booking_id: string;
  user_id: string | null;
  charge_id: string | null;
  booking_modification_id: string | null;
  reason: string | null;
  details: string | null;
  status: string;
  resolution: string | null;
  admin_notes: string | null;
  created_at: string;
  updated_at?: string | null;
};

type AdminPostBookingOverview = {
  disputes: AdminPostBookingDisputeRow[];
};

type IncidentRow = {
  id: string;
  reporter_id: string | null;
  reported_user_id: string | null;
  reported_property_id: string | null;
  incident_type: string;
  description: string;
  severity: string;
  status: string;
  resolution: string | null;
  created_at: string;
};

type BlacklistRow = {
  id: string;
  user_id: string;
  reason: string;
  created_at: string;
  expires_at: string | null;
};

type Metrics = {
  users_total: number;
  users_suspended: number;
  hosts_total: number;
  properties_total: number;
  properties_published: number;
  properties_featured: number;
  tours_total: number;
  tours_published: number;
  transport_services_total: number;
  transport_vehicles_total: number;
  transport_vehicles_published: number;
  transport_routes_total: number;
  transport_routes_published: number;
  bookings_total: number;
  bookings_pending: number;
  bookings_confirmed: number;
  bookings_completed: number;
  bookings_cancelled: number;
  bookings_paid: number;
  orders_total: number;
  reviews_total: number;
  reviews_hidden: number;
  tickets_total: number;
  tickets_open: number;
  tickets_in_progress: number;
  tickets_resolved: number;
  incidents_total: number;
  incidents_open: number;
  blacklist_count: number;
  revenue_gross: number;
  revenue_by_currency: Array<{ currency: string; amount: number }>;
  refunds_total: number;
};

type AdBannerRow = {
  id: string;
  message: string;
  cta_label: string | null;
  cta_url: string | null;
  bg_color: string | null;
  text_color: string | null;
  sort_order: number;
  is_active: boolean;
  starts_at: string | null;
  ends_at: string | null;
  created_at: string;
  updated_at: string;
};

type SpecialNotificationAudience = "all" | "customers" | "hosts" | "staff" | "custom";
type SpecialNotificationDelivery = "both" | "push_only" | "in_app_only";

type TabValue =
  | "overview"
  | "ads"
  | "host-applications"
  | "users"
  | "user-data"
  | "accommodations"
  | "tours"
  | "transport"
  | "bookings"
  | "booking-calculations"
  | "payments"
  | "payouts"
  | "reviews"
  | "support"
  | "safety"
  | "reports"
  | "legal-content"
  | "affiliates";

const ADMIN_TAB_STORAGE_KEY = "admin-dashboard:last-tab";
const ADMIN_TAB_VALUES: TabValue[] = [
  "overview",
  "ads",
  "host-applications",
  "users",
  "user-data",
  "accommodations",
  "tours",
  "transport",
  "bookings",
  "booking-calculations",
  "payments",
  "payouts",
  "reviews",
  "support",
  "safety",
  "reports",
  "legal-content",
  "affiliates",
];

const isAdminTabValue = (value: string | null | undefined): value is TabValue =>
  Boolean(value && ADMIN_TAB_VALUES.includes(value as TabValue));

const DEFAULT_ADMIN_FX_TO_RWF: Record<string, number> = {
  USD: 1455.5,
  EUR: 1716.76225,
  GBP: 1972.4936,
  CNY: 209.732456,
  KES: 11.283036,
  UGX: 0.408996,
  TZS: 0.563279,
  AED: 396.323917,
};

let runtimeAdminFxToRwf: Record<string, number> = { ...DEFAULT_ADMIN_FX_TO_RWF };

const setRuntimeAdminFxToRwf = (rates: Record<string, number>) => {
  runtimeAdminFxToRwf = { ...rates };
};

const toRwfAmount = (amount: number, currency: string | null | undefined): number => {
  const safeAmount = Number.isFinite(Number(amount)) ? Number(amount) : 0;
  const code = String(currency || "RWF").toUpperCase();
  return convertAmount(safeAmount, code, "RWF", runtimeAdminFxToRwf) ?? 0;
};

const convertAdminCurrency = (
  amount: number,
  fromCurrency: string | null | undefined,
  toCurrency: string | null | undefined
): number => {
  const from = String(fromCurrency || "RWF").toUpperCase();
  const to = String(toCurrency || "RWF").toUpperCase();
  const safeAmount = Number.isFinite(Number(amount)) ? Number(amount) : 0;
  return convertAmount(safeAmount, from, to, runtimeAdminFxToRwf) ?? 0;
};

const normalizeHostId = (value: unknown) => String(value || "").trim().toLowerCase();

/**
 * Resolve the listing subtotal for a booking by matching checkout item metadata,
 * aligning with the host dashboard's item-level earnings calculation.
 * Falls back to deriving from the checkout/booking total via guest fee division.
 */
const resolveListingSubtotalForBooking = (
  booking: { booking_type?: string | null; property_id?: string | null; tour_id?: string | null; transport_id?: string | null; airport_transfer_pricing_id?: string | null; total_price?: number | null; order_id?: string | null; checkout_requests?: { total_amount?: number | null; currency?: string | null; metadata?: { items?: any[]; discount_amount?: number } | null } | null; currency?: string | null },
  serviceType: 'accommodation' | 'tour' | 'transport'
): { listingSubtotal: number; subtotalCurrency: string; paidCurrency: string } => {
  // Prioritize individual booking total_price over the full cart total_amount
  const bookingPrice = Number(booking.total_price || 0);
  const paidAmount = bookingPrice > 0
    ? bookingPrice
    : Number(booking.checkout_requests?.total_amount || 0);
  const paidCurrency = String(booking.currency || booking.checkout_requests?.currency || 'RWF').toUpperCase();
  const guestFeePercent = getGuestFeePercent(serviceType);

  // Try checkout item matching (same approach as host dashboard)
  const items = booking.checkout_requests?.metadata?.items;
  if (Array.isArray(items) && items.length > 0) {
    const bookingType = String(booking.booking_type || '').toLowerCase();
    const targetRefId = bookingType === 'property'
      ? booking.property_id
      : bookingType === 'tour'
        ? booking.tour_id
        : (booking.airport_transfer_pricing_id || booking.transport_id);

    const allowedItemTypes = bookingType === 'property'
      ? ['property']
      : bookingType === 'tour'
        ? ['tour', 'tour_package']
        : ['transport_vehicle', 'transport', 'airport_transfer_pricing', 'transport_route', 'transport_service'];

    if (targetRefId) {
      const matched = items.find((item: any) => {
        const itemType = String(item?.item_type || '').toLowerCase();
        const itemRef = String(item?.reference_id || '');
        if (!allowedItemTypes.includes(itemType)) return false;
        if (itemRef === String(targetRefId)) return true;
        if (booking.airport_transfer_pricing_id && itemRef === String(booking.airport_transfer_pricing_id)) return true;
        if ((booking as any).external_reference && String((booking as any).external_reference).includes(itemRef)) return true;
        if (booking.transport_id && itemRef === String(booking.transport_id)) return true;
        return false;
      });

      if (matched) {
        const qty = Math.max(1, Number(matched.quantity || 1));
        const price = Number(matched.price || 0);
        const discount = Number(matched.discount_applied || 0);
        const subtotal = Math.max(0, (price * qty) - discount);
        if (Number.isFinite(subtotal) && subtotal > 0) {
          return {
            listingSubtotal: subtotal,
            subtotalCurrency: String(matched.calculated_price_currency || booking.currency || booking.checkout_requests?.currency || 'RWF').toUpperCase(),
            paidCurrency,
          };
        }
      }
    }
  }

  // Fallback: derive listing subtotal from booking total_price via guest fee
  return {
    listingSubtotal: Math.max(0, paidAmount / (1 + guestFeePercent / 100)),
    subtotalCurrency: paidCurrency,
    paidCurrency,
  };
};

const statusColors: Record<string, string> = {
  pending: "bg-yellow-100 text-yellow-800",
  pending_confirmation: "bg-yellow-100 text-yellow-800",
  approved: "bg-green-100 text-green-800",
  rejected: "bg-red-100 text-red-800",
  confirmed: "bg-green-100 text-green-800",
  completed: "bg-blue-100 text-blue-800",
  cancelled: "bg-gray-100 text-gray-800",
  open: "bg-yellow-100 text-yellow-800",
  in_progress: "bg-blue-100 text-blue-800",
  resolved: "bg-green-100 text-green-800",
  closed: "bg-gray-100 text-gray-800",
};

// Tiny thumbnail component
const Thumb = ({ src, alt }: { src: string | null | undefined; alt: string }) => (
  <div className="w-12 h-12 rounded overflow-hidden bg-muted flex items-center justify-center shrink-0">
    {src ? (
      <img src={src} alt={alt} className="w-full h-full object-cover" />
    ) : (
      <ImageIcon className="w-5 h-5 text-muted-foreground" />
    )}
  </div>
);

const isPendingBookingStatus = (status: string | null | undefined) =>
  status === "pending" || status === "pending_confirmation";

type BookingFilterValue =
  | "all"
  | "pending"
  | "confirmed"
  | "completed"
  | "cancelled"
  | "booked"
  | "not_booked"
  | "pending_payment"
  | "failed_payment"
  | "refund_requested";

const isBookedBookingStatus = (status: string | null | undefined) => {
  const normalized = String(status || "").toLowerCase();
  return normalized === "confirmed" || normalized === "completed";
};

const isNotBookedBookingStatus = (status: string | null | undefined) =>
  String(status || "").toLowerCase() === "cancelled";

const BookingStateBadge = ({ status }: { status: string | null }) => {
  const normalized = String(status || "").toLowerCase();
  if (isBookedBookingStatus(normalized)) {
    return <Badge className="bg-emerald-100 text-emerald-800">Booked</Badge>;
  }
  if (isNotBookedBookingStatus(normalized)) {
    return <Badge className="bg-slate-100 text-slate-800">Not booked</Badge>;
  }
  if (isPendingBookingStatus(normalized)) {
    return <Badge className="bg-yellow-100 text-yellow-800">Pending</Badge>;
  }
  return <Badge variant="outline">{humanizeAdminLabel(normalized) || "Unknown"}</Badge>;
};

const getBookingPaymentStatus = (booking: BookingRow) =>
  String(booking.checkout_requests?.payment_status || booking.payment_status || "").toLowerCase();

const AFRICAN_BOOKING_COUNTRY_BY_CODE: Record<string, string> = {
  "250": "Rwanda",
  "254": "Kenya",
  "256": "Uganda",
  "260": "Zambia",
  "255": "Tanzania",
  "233": "Ghana",
  "243": "DR Congo",
  "237": "Cameroon",
  "221": "Senegal",
  "225": "Ivory Coast",
  "258": "Mozambique",
  "265": "Malawi",
  "257": "Burundi",
  "242": "Congo",
};

const extractCountryCodeFromPhone = (phone: string | null | undefined): string | null => {
  const digits = String(phone ?? "").replace(/\D/g, "");
  if (!digits) return null;
  const prefixes = Object.keys(AFRICAN_BOOKING_COUNTRY_BY_CODE).sort((a, b) => b.length - a.length);
  const prefix = prefixes.find((p) => digits.startsWith(p));
  return prefix ?? null;
};

const getBookingRegionLabel = (booking: BookingRow): string => {
  const rawPhone =
    booking.guest_phone ||
    booking.profiles?.phone ||
    booking.checkout_requests?.metadata?.phoneNumber ||
    booking.checkout_requests?.metadata?.phone ||
    null;
  const countryCode = extractCountryCodeFromPhone(rawPhone ? String(rawPhone) : null);
  if (!countryCode) return "Outside Africa / Unknown";
  return AFRICAN_BOOKING_COUNTRY_BY_CODE[countryCode] ?? "Outside Africa / Unknown";
};

const humanizeAdminLabel = (value: string | null | undefined): string =>
  String(value ?? "")
    .replace(/_/g, " ")
    .trim();

async function getAdminAccessToken() {
  const { data, error } = await supabase.auth.getSession();
  if (error) throw error;

  const accessToken = data.session?.access_token;
  if (!accessToken) {
    throw new Error("Missing auth session");
  }

  return accessToken;
}

async function fetchAdminPostBookingOverview(): Promise<AdminPostBookingOverview> {
  const accessToken = await getAdminAccessToken();
  const response = await fetch("/api/post-booking?action=admin-overview", {
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });

  const payload = await response.json().catch(() => null);
  if (!response.ok) {
    throw new Error((payload as { error?: string } | null)?.error || "Failed to load post-booking disputes");
  }

  return {
    disputes: Array.isArray((payload as { disputes?: unknown[] } | null)?.disputes)
      ? (((payload as { disputes?: unknown[] }).disputes || []) as AdminPostBookingDisputeRow[])
      : [],
  };
}

export default function AdminDashboard() {
  const { toast } = useToast();
  const { user } = useAuth();
  const { resolvedTheme } = usePreferences();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const [tab, setTab] = useState<TabValue>(() => {
    if (typeof window === "undefined") return "overview";
    const urlTab = new URLSearchParams(window.location.search).get("tab");
    if (isAdminTabValue(urlTab)) return urlTab;
    const savedTab = window.sessionStorage.getItem(ADMIN_TAB_STORAGE_KEY);
    return isAdminTabValue(savedTab) ? savedTab : "overview";
  });
  const pendingTabSyncRef = useRef<TabValue | null>(null);
  const setAdminTab = useCallback((nextTab: string) => {
    if (isAdminTabValue(nextTab)) {
      pendingTabSyncRef.current = nextTab;
      setTab(nextTab);
    }
  }, []);
  const [userSearch, setUserSearch] = useState("");
  const [userDataSearch, setUserDataSearch] = useState("");
  const [userDataFilter, setUserDataFilter] = useState<"all" | "collected" | "missing">("all");
  const [userDataScope, setUserDataScope] = useState<"all" | "users" | "hosts">("all");
  const [bookingStatus, setBookingStatus] = useState<BookingFilterValue>("all");
  const [bookingSourceFilter, setBookingSourceFilter] = useState<"all" | "online" | "external">("all");
  const [addExternalBookingOpen, setAddExternalBookingOpen] = useState(false);
  const [bookingIdSearch, setBookingIdSearch] = useState("");
  const [ticketStatus, setTicketStatus] = useState<"all" | string>("all");
  const [respondingTicket, setRespondingTicket] = useState<SupportTicketRow | null>(null);
  const [responseDraft, setResponseDraft] = useState("");
  const [sendingResponse, setSendingResponse] = useState(false);
  const [specialNotificationTitle, setSpecialNotificationTitle] = useState("");
  const [specialNotificationBody, setSpecialNotificationBody] = useState("");
  const [specialNotificationAudience, setSpecialNotificationAudience] = useState<SpecialNotificationAudience>("all");
  const [specialNotificationCustomUserIds, setSpecialNotificationCustomUserIds] = useState("");
  const [specialNotificationDelivery, setSpecialNotificationDelivery] = useState<SpecialNotificationDelivery>("both");
  const [specialNotificationType, setSpecialNotificationType] = useState("special");
  const [specialNotificationDeepLink, setSpecialNotificationDeepLink] = useState("");
  const [sendingSpecialNotification, setSendingSpecialNotification] = useState(false);
  const [roleToAdd, setRoleToAdd] = useState<Record<string, string>>({});
  const [selectedBooking, setSelectedBooking] = useState<BookingRow | null>(null);
  const [orderBookings, setOrderBookings] = useState<BookingRow[]>([]);
  const [bookingDetailsOpen, setBookingDetailsOpen] = useState(false);
  const [markingPaid, setMarkingPaid] = useState<string | null>(null);
  const [processingRefundBooking, setProcessingRefundBooking] = useState<string | null>(null);
  const [refundInfo, setRefundInfo] = useState<{
    refundAmount: number;
    refundPercentage: number;
    policyType: string;
    description: string;
    currency: string;
  } | null>(null);

  const [legalContentType, setLegalContentType] = useState<'privacy_policy' | 'terms_and_conditions' | 'safety_guidelines' | 'refund_policy' | 'eula'>('privacy_policy');
  const [legalContent, setLegalContent] = useState('');
  const [savingLegal, setSavingLegal] = useState(false);

  const [newBanner, setNewBanner] = useState<Omit<AdBannerRow, "id" | "created_at" | "updated_at">>({
    message: "",
    cta_label: null,
    cta_url: null,
    bg_color: "rgba(239, 68, 68, 0.08)",
    text_color: null,
    sort_order: 0,
    is_active: true,
    starts_at: null,
    ends_at: null,
  });
  const [bannerEdits, setBannerEdits] = useState<Record<string, Partial<AdBannerRow>>>({});
  const legalDraftStorageKey = `admin-legal-draft-${legalContentType}`;
  const bannerDraftStorageKey = "admin-new-banner-draft";

  // Document viewer state
  const [viewingDocument, setViewingDocument] = useState<{ url: string; title: string } | null>(null);
  const [contactedHosts, setContactedHosts] = useState<Set<string>>(new Set());
  const [suspendingHost, setSuspendingHost] = useState<string | null>(null);
  const [selectedApplication, setSelectedApplication] = useState<HostApplicationRow | null>(null);
  const [applicationDetailsOpen, setApplicationDetailsOpen] = useState(false);
  const [selectedUser, setSelectedUser] = useState<AdminUserRow | null>(null);
  const [userDetailsOpen, setUserDetailsOpen] = useState(false);

  // Payouts state
  const [payoutFilter, setPayoutFilter] = useState<"all" | "pending" | "processing" | "completed" | "rejected">("all");
  const [processingPayout, setProcessingPayout] = useState<string | null>(null);
  const [, setAccommodationGuestFeePercent] = useState<number>(() => getGuestFeePercent("accommodation"));
  const [accommodationGuestFeeInput, setAccommodationGuestFeeInput] = useState<string>(() => String(getGuestFeePercent("accommodation")));
  const [savingAccommodationGuestFee, setSavingAccommodationGuestFee] = useState(false);
  const [bookingCalcFeeOverrides, setBookingCalcFeeOverrides] = useState(() => ({
    pawapayFeePercent: PAWAPAY_PROCESSING_FEE_PERCENT,
    accommodationGuestFeePercent: getGuestFeePercent("accommodation"),
    accommodationHostFeePercent: getProviderFeePercent("accommodation"),
    tourGuestFeePercent: getGuestFeePercent("tour"),
    tourHostFeePercent: getProviderFeePercent("tour"),
    transportGuestFeePercent: getGuestFeePercent("transport"),
    transportHostFeePercent: getProviderFeePercent("transport"),
  }));
  const [adminFxRates, setAdminFxRates] = useState<Record<string, number>>(() => ({ ...DEFAULT_ADMIN_FX_TO_RWF }));
  const [adminFxRateInputs, setAdminFxRateInputs] = useState<Record<string, string>>(
    () => Object.fromEntries(Object.entries(DEFAULT_ADMIN_FX_TO_RWF).map(([code, rate]) => [code, String(rate)]))
  );
  const [adminFxRatesLoading, setAdminFxRatesLoading] = useState(false);
  const [adminFxRatesSaving, setAdminFxRatesSaving] = useState(false);
  const [adminFxRatesUpdatedAt, setAdminFxRatesUpdatedAt] = useState<string | null>(null);

  const [trafficAnalyticsRange, setTrafficAnalyticsRange] = useState<"1h" | "24h" | "7d" | "30d">("24h");
  const [revenueAnalyticsRange, setRevenueAnalyticsRange] = useState<"12w" | "12m">("12w");
  const [analyticsChart, setAnalyticsChart] = useState<"traffic" | "revenue">("traffic");
  const [analyticsLastUpdated, setAnalyticsLastUpdated] = useState<Date>(new Date());

  useEffect(() => {
    const urlTab = new URLSearchParams(location.search).get("tab");
    if (!isAdminTabValue(urlTab)) return;
    if (pendingTabSyncRef.current && urlTab !== pendingTabSyncRef.current) {
      return;
    }
    if (pendingTabSyncRef.current === urlTab) {
      pendingTabSyncRef.current = null;
      return;
    }
    if (urlTab !== tab) {
      setTab(urlTab);
    }
  }, [location.search, tab]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    window.sessionStorage.setItem(ADMIN_TAB_STORAGE_KEY, tab);
    const nextParams = new URLSearchParams(location.search);
    if (nextParams.get("tab") === tab) {
      pendingTabSyncRef.current = null;
      return;
    }
    pendingTabSyncRef.current = tab;
    nextParams.set("tab", tab);
    setSearchParams(nextParams, { replace: true });
  }, [tab, location.search, setSearchParams]);

  // Set up real-time subscriptions for instant updates
  useEffect(() => {
    if (!user) return;

    const channels: ReturnType<typeof supabase.channel>[] = [];

    // Subscribe to properties changes
    const propertiesChannel = supabase
      .channel('admin-properties-changes')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'properties' }, () => {
        queryClient.invalidateQueries({ queryKey: ['admin-properties'] });
        queryClient.invalidateQueries({ queryKey: ['admin_dashboard_metrics'] });
      })
      .subscribe();
    channels.push(propertiesChannel);

    // Subscribe to tours changes
    const toursChannel = supabase
      .channel('admin-tours-changes')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'tours' }, () => {
        queryClient.invalidateQueries({ queryKey: ['admin-tours'] });
        queryClient.invalidateQueries({ queryKey: ['admin_dashboard_metrics'] });
      })
      .subscribe();
    channels.push(toursChannel);

    // Subscribe to transport_vehicles changes
    const vehiclesChannel = supabase
      .channel('admin-vehicles-changes')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'transport_vehicles' }, () => {
        queryClient.invalidateQueries({ queryKey: ['admin-transport-vehicles'] });
        queryClient.invalidateQueries({ queryKey: ['admin_dashboard_metrics'] });
      })
      .subscribe();
    channels.push(vehiclesChannel);

    // Subscribe to bookings changes
    const bookingsChannel = supabase
      .channel('admin-bookings-changes')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'bookings' }, () => {
        queryClient.invalidateQueries({ queryKey: ['admin-bookings'] });
        queryClient.invalidateQueries({ queryKey: ['admin_dashboard_metrics'] });
      })
      .subscribe();
    channels.push(bookingsChannel);

    // Subscribe to host_payouts changes
    const payoutsChannel = supabase
      .channel('admin-payouts-changes')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'host_payouts' }, () => {
        queryClient.invalidateQueries({ queryKey: ['admin-host_payouts'] });
      })
      .subscribe();
    channels.push(payoutsChannel);

    // Subscribe to host_applications changes
    const applicationsChannel = supabase
      .channel('admin-applications-changes')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'host_applications' }, () => {
        queryClient.invalidateQueries({ queryKey: ['host_applications'] });
        queryClient.invalidateQueries({ queryKey: ['admin_dashboard_metrics'] });
      })
      .subscribe();
    channels.push(applicationsChannel);

    // Subscribe to user_roles changes
    const rolesChannel = supabase
      .channel('admin-roles-changes')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'user_roles' }, () => {
        queryClient.invalidateQueries({ queryKey: ['user_roles'] });
      })
      .subscribe();
    channels.push(rolesChannel);

    // Subscribe to profiles changes (for user management)
    const profilesChannel = supabase
      .channel('admin-profiles-changes')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'profiles' }, () => {
        queryClient.invalidateQueries({ queryKey: ['admin_list_users'] });
        queryClient.invalidateQueries({ queryKey: ['admin_dashboard_metrics'] });
      })
      .subscribe();
    channels.push(profilesChannel);

    // Subscribe to property_reviews changes
    const reviewsChannel = supabase
      .channel('admin-reviews-changes')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'property_reviews' }, () => {
        queryClient.invalidateQueries({ queryKey: ['admin-reviews'] });
        queryClient.invalidateQueries({ queryKey: ['admin_dashboard_metrics'] });
      })
      .subscribe();
    channels.push(reviewsChannel);

    // Subscribe to ad_banners changes
    const bannersChannel = supabase
      .channel('admin-banners-changes')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'ad_banners' }, () => {
        queryClient.invalidateQueries({ queryKey: ['admin_ad_banners'] });
      })
      .subscribe();
    channels.push(bannersChannel);

    // Cleanup subscriptions on unmount
    return () => {
      channels.forEach(channel => {
        supabase.removeChannel(channel);
      });
    };
  }, [user, queryClient]);

  useEffect(() => {
    if (!user) return;

    const sessionKey = `admin_dashboard_recalc_${user.id}`;
    const recalculate = () => {
      queryClient.invalidateQueries({ queryKey: ['admin_dashboard_metrics'] });
      queryClient.invalidateQueries({ queryKey: ['admin-properties'] });
      queryClient.invalidateQueries({ queryKey: ['admin-tours'] });
      queryClient.invalidateQueries({ queryKey: ['admin-transport-vehicles'] });
      queryClient.invalidateQueries({ queryKey: ['admin-bookings-direct'] });
      queryClient.invalidateQueries({ queryKey: ['admin-host_payouts'] });
      queryClient.invalidateQueries({ queryKey: ['host_applications', 'admin'] });
      queryClient.invalidateQueries({ queryKey: ['user_roles', 'admin-dashboard'] });
      queryClient.invalidateQueries({ queryKey: ['admin_list_users'] });
      queryClient.invalidateQueries({ queryKey: ['admin-reviews-direct'] });
      queryClient.invalidateQueries({ queryKey: ['admin_ad_banners'] });
      queryClient.invalidateQueries({ queryKey: ['admin-tickets'] });
      queryClient.invalidateQueries({ queryKey: ['admin-incidents'] });
      queryClient.invalidateQueries({ queryKey: ['admin-blacklist'] });
    };

    if (!sessionStorage.getItem(sessionKey)) {
      sessionStorage.setItem(sessionKey, '1');
      recalculate();
    }

    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        recalculate();
      }
    };

    const interval = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        recalculate();
      }
    }, 60000);

    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [user, queryClient]);

  // Metrics query - always enabled for overview data
  const { data: metrics, refetch: refetchMetrics, isLoading: isMetricsLoading } = useQuery({
    queryKey: ["admin_dashboard_metrics"],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("admin_dashboard_metrics");
      if (error) {
        console.error("RPC Error:", error);
        throw error;
      }
      return normalizeAdminMetrics(data) as unknown as Metrics;
    },
    staleTime: 1000 * 30, // 30 seconds
    gcTime: 1000 * 60 * 10, // 10 minutes cache retention
    refetchOnWindowFocus: true,
    placeholderData: (previousData) => previousData, // Keep showing old data while refetching
  });

  type LiveWebAnalyticsRow = {
    live_visitors: number;
    live_hosts: number;
    live_guests: number;
    failed_attempts: number;
  };

  type WebAnalyticsSeriesRow = {
    bucket: string;
    page_views: number;
    failed_attempts: number;
  };

  const {
    data: liveWebAnalytics,
    isLoading: isLiveWebAnalyticsLoading,
    isError: isLiveWebAnalyticsError,
    error: liveWebAnalyticsError,
  } = useQuery({
    queryKey: ["admin_web_analytics_live"],
    queryFn: async () => {
      const { data, error } = await (supabase as any).rpc("admin_web_analytics_live", { window_minutes: 15 });
      if (error) throw error;
      return (data?.[0] ?? null) as LiveWebAnalyticsRow | null;
    },
    staleTime: 0,
    gcTime: 1000 * 60 * 5,
    refetchInterval: 5_000,
    refetchOnWindowFocus: true,
    placeholderData: (previousData) => previousData,
  });

  const {
    data: webAnalyticsSeries = [],
    isLoading: isWebAnalyticsSeriesLoading,
    isError: isWebAnalyticsSeriesError,
    error: webAnalyticsSeriesError,
  } = useQuery({
    queryKey: ["admin_web_analytics_series", trafficAnalyticsRange],
    queryFn: async () => {
      const { data, error } = await (supabase as any).rpc("admin_web_analytics_series", { p_range: trafficAnalyticsRange });
      if (error) throw error;
      return (data ?? []) as WebAnalyticsSeriesRow[];
    },
    staleTime: 0,
    gcTime: 1000 * 60 * 10,
    refetchInterval: 15_000,
    refetchOnWindowFocus: true,
    placeholderData: (previousData) => previousData,
  });

  useEffect(() => {
    setAnalyticsLastUpdated(new Date());
  }, [liveWebAnalytics, webAnalyticsSeries]);

  const webAnalyticsChartConfig = useMemo<ChartConfig>(
    () => ({
      page_views: { label: "Page views", color: "#16a34a" },
      failed_attempts: { label: "Failed attempts", color: "hsl(var(--destructive))" },
    }),
    [],
  );

  const formatAnalyticsBucket = useCallback(
    (iso: string) => {
      const d = new Date(iso);

      if (analyticsChart === "revenue") {
        if (revenueAnalyticsRange === "12m") {
          return d.toLocaleDateString(undefined, { month: "short", year: "2-digit" });
        }
        // 12w
        return d.toLocaleDateString(undefined, { month: "short", day: "numeric" });
      }

      if (trafficAnalyticsRange === "7d" || trafficAnalyticsRange === "30d") {
        return d.toLocaleDateString(undefined, { month: "short", day: "numeric" });
      }
      if (trafficAnalyticsRange === "24h") {
        return d.toLocaleTimeString(undefined, { hour: "2-digit" });
      }
      return d.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" });
    },
    [analyticsChart, revenueAnalyticsRange, trafficAnalyticsRange],
  );

  const revenueChartConfig = useMemo<ChartConfig>(
    () => ({
      revenue_rwf: { label: "Revenue (RWF)", color: "hsl(var(--primary))" },
    }),
    [],
  );

  const { data: adBanners = [], refetch: refetchAdBanners, isLoading: isAdsLoading } = useQuery({
    queryKey: ["admin_ad_banners"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("ad_banners")
        .select("*")
        .order("sort_order", { ascending: true });
      if (error) throw error;
      return (data ?? []) as AdBannerRow[];
    },
    staleTime: 1000 * 30, // 30 seconds
    gcTime: 1000 * 60 * 15, // 15 minutes
    refetchOnWindowFocus: true,
    placeholderData: (previousData) => previousData, // Keep showing old data while refetching
  });

  const upsertBanner = async (payload: Partial<AdBannerRow> & { id?: string }) => {
    try {
      if (!payload.message?.trim()) {
        toast({ variant: "destructive", title: "Message is required" });
        return;
      }
      if (payload.id) {
        const { error } = await supabase
          .from("ad_banners")
          .update({
            message: payload.message.trim(),
            cta_label: payload.cta_label || null,
            cta_url: payload.cta_url || null,
            bg_color: payload.bg_color || null,
            text_color: payload.text_color || null,
            sort_order: payload.sort_order ?? 0,
            is_active: Boolean(payload.is_active),
            starts_at: payload.starts_at || null,
            ends_at: payload.ends_at || null,
            updated_at: new Date().toISOString(),
          } as never)
          .eq("id", payload.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from("ad_banners").insert({
          message: payload.message.trim(),
          cta_label: payload.cta_label || null,
          cta_url: payload.cta_url || null,
          bg_color: payload.bg_color || null,
          text_color: payload.text_color || null,
          sort_order: payload.sort_order ?? 0,
          is_active: Boolean(payload.is_active),
          starts_at: payload.starts_at || null,
          ends_at: payload.ends_at || null,
        } as never);
        if (error) throw error;
      }
      toast({ title: "Saved" });
      setNewBanner({
        message: "",
        cta_label: null,
        cta_url: null,
        bg_color: "rgba(239, 68, 68, 0.08)",
        text_color: null,
        sort_order: 0,
        is_active: true,
        starts_at: null,
        ends_at: null,
      });
      localStorage.removeItem(bannerDraftStorageKey);
      await refetchAdBanners();
      if (payload.id) {
        setBannerEdits((prev) => {
          const next = { ...prev };
          delete next[payload.id as string];
          return next;
        });
      }
    } catch (e) {
      logError("admin.ad_banners.upsert", e);
      toast({ variant: "destructive", title: "Failed", description: uiErrorMessage(e) });
    }
  };
  const notifyRefundStatus = async (ticketId: string, status: string, note?: string) => {
    try {
      await fetch("/api/booking-confirmation-email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "refund_status",
          ticketId,
          refundStatus: status,
          note,
          source: "admin",
        }),
      });
    } catch (error) {
      console.warn("Failed to notify refund status by email", error);
    }
  };

  const deleteBanner = async (id: string) => {
    if (!confirm("Delete this banner?")) return;
    try {
      const { error } = await supabase.from("ad_banners").delete().eq("id", id);
      if (error) throw error;
      toast({ title: "Deleted" });
      await refetchAdBanners();
    } catch (e) {
      logError("admin.ad_banners.delete", e);
      toast({ variant: "destructive", title: "Failed", description: uiErrorMessage(e) });
    }
  };

  // Host applications - always enabled for overview metrics
  const { data: applications = [], refetch: refetchApplications, isLoading: isApplicationsLoading } = useQuery({
    queryKey: ["host_applications", "admin"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("host_applications")
        // Fetch all columns and join with profiles to get email
        .select("*, profiles:user_id(full_name, email)")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return (data ?? []) as HostApplicationRow[];
    },
    staleTime: 1000 * 30, // 30 seconds
    gcTime: 1000 * 60 * 15, // 15 minutes cache retention
    refetchOnWindowFocus: true,
    placeholderData: (previousData) => previousData,
  });

  // User roles - always enabled for user management
  const { data: roleRows = [], refetch: refetchRoles } = useQuery({
    queryKey: ["user_roles", "admin-dashboard"],
    queryFn: async () => {
      const { data, error } = await supabase.from("user_roles").select("user_id, role, created_at");
      if (error) throw error;
      return (data ?? []) as RoleRow[];
    },
    staleTime: 1000 * 30, // 30 seconds
    gcTime: 1000 * 60 * 15, // 15 minutes cache retention
    refetchOnWindowFocus: true,
    placeholderData: (previousData) => previousData,
  });

  const rolesByUserId = useMemo(() => {
    const map = new Map<string, string[]>();
    for (const r of roleRows) {
      const list = map.get(r.user_id) ?? [];
      list.push(r.role);
      map.set(r.user_id, list);
    }
    return map;
  }, [roleRows]);

  // Legal content query
  const { data: legalContentData, refetch: refetchLegalContent } = useQuery({
    queryKey: ["legal_content", legalContentType],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("legal_content")
        .select("*")
        .eq("content_type", legalContentType)
        .single();
      if (error) throw error;
      return data;
    },
    staleTime: 1000 * 60,
    gcTime: 1000 * 60 * 15,
  });

  // Load legal content into editor when data changes
  useEffect(() => {
    const savedDraft = localStorage.getItem(legalDraftStorageKey);
    if (savedDraft !== null) {
      setLegalContent(savedDraft);
      return;
    }

    if (legalContentData?.content) {
      const sections = legalContentData.content.sections || [];
      setLegalContent(sections.map((s: any) => s.text).join('\n\n'));
      return;
    }

    setLegalContent("");
  }, [legalContentData, legalDraftStorageKey]);

  useEffect(() => {
    if (!legalContent.trim()) {
      localStorage.removeItem(legalDraftStorageKey);
      return;
    }

    const timer = setTimeout(() => {
      localStorage.setItem(legalDraftStorageKey, legalContent);
    }, 600);

    return () => clearTimeout(timer);
  }, [legalContent, legalDraftStorageKey]);

  useEffect(() => {
    const savedBannerDraft = localStorage.getItem(bannerDraftStorageKey);
    if (!savedBannerDraft) return;
    try {
      const parsed = JSON.parse(savedBannerDraft);
      if (parsed && typeof parsed === "object") {
        setNewBanner((prev) => ({ ...prev, ...parsed }));
      }
    } catch (error) {
      console.warn("Failed to restore banner draft", error);
    }
  }, []);

  useEffect(() => {
    const hasBannerDraft = Boolean(
      newBanner.message?.trim() ||
      newBanner.cta_label?.trim() ||
      newBanner.cta_url?.trim()
    );

    if (!hasBannerDraft) {
      localStorage.removeItem(bannerDraftStorageKey);
      return;
    }

    const timer = setTimeout(() => {
      localStorage.setItem(bannerDraftStorageKey, JSON.stringify(newBanner));
    }, 600);

    return () => clearTimeout(timer);
  }, [newBanner]);

  const markAsPaid = async (bookingId: string) => {
    setMarkingPaid(bookingId);
    try {
      const { error } = await supabase
        .from("bookings")
        .update({ payment_status: 'paid' })
        .eq("id", bookingId);

      if (error) throw error;

      fetch("/api/booking-confirmation-email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "host_payment_status",
          bookingId,
          paymentStatus: "paid",
          source: "admin_mark_paid",
        }),
      }).catch(() => null);

      toast({
        title: "Payment Confirmed",
        description: "Booking has been marked as paid successfully.",
      });

      // Refetch data
      refetchBookings();
      refetchMetrics();
    } catch (error) {
      console.error("Error marking as paid:", error);
      toast({
        variant: "destructive",
        title: "Error",
        description: "Failed to mark booking as paid. Please try again.",
      });
    } finally {
      setMarkingPaid(null);
    }
  };

  // Users - always enabled for better performance
  const { data: adminUsers = [], refetch: refetchUsers, isLoading: isUsersLoading } = useQuery({
    queryKey: ["admin_list_users", userSearch],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("admin_list_users", { _search: userSearch });
      if (error) throw error;
      return (data ?? []) as AdminUserRow[];
    },
    staleTime: 1000 * 30, // 30 seconds
    gcTime: 1000 * 60 * 15, // 15 minutes cache retention
    refetchOnWindowFocus: true,
    placeholderData: (previousData) => previousData,
    // Always enabled for better dashboard responsiveness
  });

  const userIdsForDocs = useMemo(
    () => Array.from(new Set(adminUsers.map((adminUser) => adminUser.user_id).filter(Boolean))),
    [adminUsers]
  );

  const adminUserById = useMemo(() => {
    const map = new Map<string, AdminUserRow>();
    for (const user of adminUsers) {
      if (user.user_id) {
        map.set(user.user_id, user);
      }
    }
    return map;
  }, [adminUsers]);

  const openHostInUsers = (hostId: string | null) => {
    const host = hostId ? adminUserById.get(hostId) : undefined;
    const searchTerm = host?.email || host?.full_name || hostId || "";
    setUserSearch(searchTerm);
    setAdminTab("users");
  };

  const { data: profileMedia = [] } = useQuery({
    queryKey: ["admin-profile-media", userIdsForDocs],
    queryFn: async () => {
      if (userIdsForDocs.length === 0) return [] as ProfileMediaRow[];
      const { data, error } = await supabase
        .from("profiles")
        .select("user_id, full_name, email, avatar_url")
        .in("user_id", userIdsForDocs);
      if (error) throw error;
      return (data ?? []) as ProfileMediaRow[];
    },
    enabled: userIdsForDocs.length > 0,
    staleTime: 1000 * 60,
    gcTime: 1000 * 60 * 15,
    refetchOnWindowFocus: true,
    placeholderData: (previousData) => previousData,
  });

  // Properties with images - enhanced loading
  const { data: properties = [], refetch: refetchProperties, isLoading: isPropertiesLoading } = useQuery({
    queryKey: ["admin-properties"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("properties")
        .select("id, title, location, price_per_night, currency, is_published, host_id, rating, images, created_at")
        .order("created_at", { ascending: false })
        .limit(300); // Increase limit for better data coverage
      if (error) throw error;
      return (data ?? []) as PropertyRow[];
    },
    enabled: tab === "accommodations" || tab === "overview", // Also load for overview
    staleTime: 1000 * 30, // 30 seconds
    gcTime: 1000 * 60 * 20, // 20 minutes cache retention
    refetchOnWindowFocus: true,
    placeholderData: (previousData) => previousData,
  });

  // Tours with images - enhanced loading - includes tour_packages
  const { data: tours = [], refetch: refetchTours, isLoading: isToursLoading } = useQuery({
    queryKey: ["admin-tours"], // Remove timestamp to enable proper caching
    queryFn: async () => {
      // Fetch both tours and tour_packages
      const [toursRes, packagesRes] = await Promise.all([
        supabase
          .from("tours")
          .select("id, title, location, price_per_person, currency, is_published, images, created_by, created_at, pricing_tiers")
          .order("created_at", { ascending: false })
          .limit(300),
        supabase
          .from("tour_packages")
          .select("id, title, city, country, price_per_adult, currency, status, cover_image, gallery_images, host_id, created_at, pricing_tiers")
          .order("created_at", { ascending: false })
          .limit(300)
      ]);
      
      if (toursRes.error) throw toursRes.error;
      if (packagesRes.error) throw packagesRes.error;
      
      // Mark tours with source
      const toursWithSource = (toursRes.data ?? []).map(t => ({ ...t, source: "tours" as const }));
      
      // Convert packages to tour format and mark with source
      const packagesAsTours = (packagesRes.data ?? []).map(pkg => ({
        id: pkg.id,
        title: pkg.title,
        location: `${pkg.city}, ${pkg.country}`,
        price_per_person: pkg.price_per_adult,
        currency: pkg.currency,
        is_published: pkg.status === 'approved',
        images: [pkg.cover_image, ...(Array.isArray(pkg.gallery_images) ? pkg.gallery_images : [])].filter(Boolean) as string[],
        created_by: pkg.host_id,
        created_at: pkg.created_at,
        pricing_tiers: pkg.pricing_tiers,
        source: "tour_packages" as const
      }));
      
      const result = [...toursWithSource, ...packagesAsTours] as TourRow[];
      return result;
    },
    enabled: tab === "tours" || tab === "overview", // Also load for overview
    staleTime: 1000 * 30, // Cache for 30 seconds
    gcTime: 0, // No cache retention - always fetch fresh
    refetchOnWindowFocus: true,
    refetchOnMount: 'always',
  });

  // Bookings - direct query with enhanced loading
  const { data: bookings = [], refetch: refetchBookings, isLoading: isBookingsLoading } = useQuery({
    queryKey: ["admin-bookings-direct"],
    queryFn: async () => {
      const pageSize = 1000;
      let from = 0;
      const allRows: any[] = [];

      while (true) {
        const { data, error } = await supabase
          .from("bookings")
          .select("*")
          .order("created_at", { ascending: false })
          .range(from, from + pageSize - 1);

        if (error) {
          console.error("Error fetching bookings:", error);
          throw error;
        }

        const pageRows = data || [];
        allRows.push(...pageRows);

        if (pageRows.length < pageSize) {
          break;
        }

        from += pageSize;
      }

      // Fetch property, tour, transport, profile, and checkout details separately
      const propertyIds = [...new Set(allRows.filter((b) => b.property_id).map((b) => b.property_id))];
      const tourIds = [...new Set(allRows.filter((b) => b.tour_id).map((b) => b.tour_id))];
      const transportIds = [...new Set(allRows.filter((b) => b.transport_id).map((b) => b.transport_id))];
      const guestIds = [...new Set(allRows.filter((b) => b.guest_id && !b.is_guest_booking).map((b) => b.guest_id))];
      const orderIds = [...new Set(allRows.filter((b) => b.order_id).map((b) => b.order_id))];

      const chunk = <T,>(items: T[], size: number): T[][] => {
        const chunks: T[][] = [];
        for (let i = 0; i < items.length; i += size) {
          chunks.push(items.slice(i, i + size));
        }
        return chunks;
      };

      const fetchInChunks = async <T,>(ids: string[], fetcher: (subset: string[]) => Promise<T[]>): Promise<T[]> => {
        if (ids.length === 0) return [];
        const subsets = chunk(ids, 200);
        const results = await Promise.all(subsets.map((subset) => fetcher(subset)));
        return results.flat();
      };

      const [properties, tours, vehicles, profiles, checkouts] = await Promise.all([
        fetchInChunks(propertyIds, async (subset) => {
          const { data } = await supabase
            .from("properties")
            .select("id, title, images, currency, host_id")
            .in("id", subset);
          return data || [];
        }),
        fetchInChunks(tourIds, async (subset) => {
          const { data } = await supabase
            .from("tour_packages")
            .select("id, title, currency, host_id")
            .in("id", subset);
          return data || [];
        }),
        fetchInChunks(transportIds, async (subset) => {
          const { data } = await supabase
            .from("transport_vehicles")
            .select("id, title, vehicle_type, currency, created_by")
            .in("id", subset);
          return data || [];
        }),
        fetchInChunks(guestIds, async (subset) => {
          const { data } = await supabase
            .from("profiles")
            .select("id, full_name, nickname, email, phone")
            .in("id", subset);
          return data || [];
        }),
        fetchInChunks(orderIds, async (subset) => {
          const { data } = await supabase
            .from("checkout_requests")
            .select("id, total_amount, currency, payment_method, payment_status, metadata")
            .in("id", subset);
          return data || [];
        }),
      ]);

      // Map the data back to bookings
      const enrichedData = allRows.map((booking) => {
        const enriched = { ...booking };
        if (booking.property_id) {
          const property = properties.find((p) => p.id === booking.property_id) || null;
          enriched.properties = property;
          if (!enriched.host_id && property?.host_id) {
            enriched.host_id = property.host_id;
          }
        }
        if (booking.tour_id) {
          const tour = tours.find((t) => t.id === booking.tour_id) || null;
          enriched.tour_packages = tour;
          if (!enriched.host_id && tour?.host_id) {
            enriched.host_id = tour.host_id;
          }
        }
        if (booking.transport_id) {
          const vehicle = vehicles.find((v) => v.id === booking.transport_id) || null;
          enriched.transport_vehicles = vehicle;
          if (!enriched.host_id && vehicle?.created_by) {
            enriched.host_id = vehicle.created_by;
          }
        }
        if (booking.guest_id && !booking.is_guest_booking) {
          enriched.profiles = profiles.find((p) => p.id === booking.guest_id) || null;
        }
        if (booking.order_id) {
          enriched.checkout_requests = checkouts.find((c) => c.id === booking.order_id) || null;
        }
        return enriched;
      });

      return enrichedData as BookingRow[];
    },
    enabled:
      tab === "bookings" ||
      tab === "booking-calculations" ||
      tab === "payments" ||
      tab === "overview" ||
      tab === "hosts",
    staleTime: 1000 * 20,
    gcTime: 1000 * 60 * 10,
    refetchOnWindowFocus: true,
    placeholderData: (previousData) => previousData,
  });

  const analyticsRevenueSeries = useMemo(() => {
    const now = new Date();

    if (revenueAnalyticsRange === "12m") {
      const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
      start.setUTCMonth(start.getUTCMonth() - 11);

      const buckets: Array<{ bucket: string; revenue_rwf: number; key: string }> = [];
      const bucketIndex = new Map<string, number>();

      const cursor = new Date(start);
      for (let i = 0; i < 12; i++) {
        const y = cursor.getUTCFullYear();
        const m = cursor.getUTCMonth() + 1;
        const key = `${y}-${String(m).padStart(2, "0")}`;
        bucketIndex.set(key, buckets.length);
        buckets.push({ bucket: cursor.toISOString(), revenue_rwf: 0, key });
        cursor.setUTCMonth(cursor.getUTCMonth() + 1);
      }

      for (const booking of bookings as any[]) {
        const createdAt = booking?.created_at ? new Date(booking.created_at) : null;
        if (!createdAt || Number.isNaN(createdAt.getTime())) continue;

        const status = String(booking?.status ?? "").toLowerCase();
        if (!(status === "confirmed" || status === "completed")) continue;

        const amount = Number(booking?.total_price ?? 0);
        if (!Number.isFinite(amount) || amount <= 0) continue;

        const currency = String(booking?.currency ?? "RWF").toUpperCase();
        const rwf = toRwfAmount(amount, currency);

        const y = createdAt.getUTCFullYear();
        const m = createdAt.getUTCMonth() + 1;
        const key = `${y}-${String(m).padStart(2, "0")}`;
        const idx = bucketIndex.get(key);
        if (idx === undefined) continue;
        buckets[idx].revenue_rwf += rwf;
      }

      return buckets.map(({ key: _key, ...b }) => ({ ...b, revenue_rwf: Math.round(b.revenue_rwf) }));
    }

    // 12w (weekly buckets)
    const bucketMs = 7 * 24 * 60 * 60_000;
    const startMs = now.getTime() - 12 * bucketMs;
    const startBucketMs = Math.floor(startMs / bucketMs) * bucketMs;
    const endBucketMs = Math.floor(now.getTime() / bucketMs) * bucketMs;

    const buckets: Array<{ bucket: string; revenue_rwf: number }> = [];
    const bucketIndex = new Map<number, number>();
    for (let t = startBucketMs; t <= endBucketMs; t += bucketMs) {
      bucketIndex.set(t, buckets.length);
      buckets.push({ bucket: new Date(t).toISOString(), revenue_rwf: 0 });
    }

    for (const booking of bookings as any[]) {
      const createdAtMs = booking?.created_at ? new Date(booking.created_at).getTime() : NaN;
      if (!Number.isFinite(createdAtMs)) continue;
      if (createdAtMs < startMs) continue;

      const status = String(booking?.status ?? "").toLowerCase();
      if (!(status === "confirmed" || status === "completed")) continue;

      const amount = Number(booking?.total_price ?? 0);
      if (!Number.isFinite(amount) || amount <= 0) continue;

      const currency = String(booking?.currency ?? "RWF").toUpperCase();
      const rwf = toRwfAmount(amount, currency);

      const bucketKey = Math.floor(createdAtMs / bucketMs) * bucketMs;
      const idx = bucketIndex.get(bucketKey);
      if (idx === undefined) continue;
      buckets[idx].revenue_rwf += rwf;
    }

    return buckets.map((b) => ({ ...b, revenue_rwf: Math.round(b.revenue_rwf) }));
  }, [bookings, revenueAnalyticsRange]);

  const adminAdvancedAnalytics = useMemo(() => {
    const rows = (bookings as any[]) || [];

    let totalBookings = 0;
    let confirmedOrCompleted = 0;
    let cancelled = 0;
    let paidBookings = 0;
    let paidRevenueRwf = 0;
    let realizedRevenueRwf = 0;

    let leadDaysSum = 0;
    let leadDaysCount = 0;
    let stayNightsSum = 0;
    let stayNightsCount = 0;

    const guestBookingCounts = new Map<string, number>();
    const bookingTypeCounts = new Map<string, { count: number; revenueRwf: number }>();
    const paymentMethodCounts = new Map<string, { count: number; revenueRwf: number }>();
    const regionCounts = new Map<string, number>();

    for (const booking of rows) {
      totalBookings += 1;

      const status = String(booking?.status || "").toLowerCase();
      const paymentStatus = String(booking?.payment_status || "").toLowerCase();
      const isPaid = paymentStatus === "paid";
      const isConfirmedOrCompleted = status === "confirmed" || status === "completed";

      if (isConfirmedOrCompleted) confirmedOrCompleted += 1;
      if (status === "cancelled") cancelled += 1;

      const createdAt = booking?.created_at ? new Date(booking.created_at) : null;
      const checkIn = booking?.check_in ? new Date(booking.check_in) : null;
      const checkOut = booking?.check_out ? new Date(booking.check_out) : null;

      if (createdAt && checkIn && Number.isFinite(createdAt.getTime()) && Number.isFinite(checkIn.getTime())) {
        const diffDays = (checkIn.getTime() - createdAt.getTime()) / (1000 * 60 * 60 * 24);
        if (Number.isFinite(diffDays) && diffDays >= 0) {
          leadDaysSum += diffDays;
          leadDaysCount += 1;
        }
      }

      if (checkIn && checkOut && Number.isFinite(checkIn.getTime()) && Number.isFinite(checkOut.getTime())) {
        const nights = (checkOut.getTime() - checkIn.getTime()) / (1000 * 60 * 60 * 24);
        if (Number.isFinite(nights) && nights > 0) {
          stayNightsSum += nights;
          stayNightsCount += 1;
        }
      }

      const guestKey = String(
        booking?.guest_id || booking?.guest_email || booking?.guest_name || ""
      )
        .trim()
        .toLowerCase();
      if (guestKey) {
        guestBookingCounts.set(guestKey, (guestBookingCounts.get(guestKey) || 0) + 1);
      }

      const bookingType = String(
        booking?.booking_type ||
          (booking?.property_id ? "property" : booking?.tour_id ? "tour" : booking?.transport_id ? "transport" : "other")
      ).toLowerCase();

      const regionLabel = getBookingRegionLabel(booking as BookingRow);
      regionCounts.set(regionLabel, (regionCounts.get(regionLabel) || 0) + 1);

      const amount = Number(booking?.total_price || 0) || Number(booking?.checkout_requests?.total_amount || 0);
      const amountCurrency = String(
        booking?.currency || booking?.checkout_requests?.currency || "RWF"
      ).toUpperCase();
      const amountRwf = toRwfAmount(amount, amountCurrency);

      const typeEntry = bookingTypeCounts.get(bookingType) || { count: 0, revenueRwf: 0 };
      typeEntry.count += 1;
      if (isPaid && amountRwf > 0) {
        typeEntry.revenueRwf += amountRwf;
      }
      bookingTypeCounts.set(bookingType, typeEntry);

      if (isPaid) {
        paidBookings += 1;
        if (amountRwf > 0) paidRevenueRwf += amountRwf;

        const paymentMethod = String(
          booking?.checkout_requests?.payment_method || booking?.payment_method || "unknown"
        ).toLowerCase();
        const paymentEntry = paymentMethodCounts.get(paymentMethod) || { count: 0, revenueRwf: 0 };
        paymentEntry.count += 1;
        if (amountRwf > 0) paymentEntry.revenueRwf += amountRwf;
        paymentMethodCounts.set(paymentMethod, paymentEntry);
      }

      if (isConfirmedOrCompleted && amountRwf > 0) {
        realizedRevenueRwf += amountRwf;
      }
    }

    const uniqueGuests = guestBookingCounts.size;
    const repeatGuests = Array.from(guestBookingCounts.values()).filter((count) => count > 1).length;

    const bookingTypeBreakdown = Array.from(bookingTypeCounts.entries())
      .map(([type, data]) => ({
        type,
        count: data.count,
        share: totalBookings > 0 ? (data.count / totalBookings) * 100 : 0,
        revenueRwf: Math.round(data.revenueRwf),
      }))
      .sort((a, b) => b.count - a.count);

    const paymentMethodBreakdown = Array.from(paymentMethodCounts.entries())
      .map(([method, data]) => ({
        method,
        count: data.count,
        share: paidBookings > 0 ? (data.count / paidBookings) * 100 : 0,
        revenueRwf: Math.round(data.revenueRwf),
      }))
      .sort((a, b) => b.count - a.count);

    const regionBreakdown = Array.from(regionCounts.entries())
      .map(([region, count]) => ({
        region,
        count,
        share: totalBookings > 0 ? (count / totalBookings) * 100 : 0,
      }))
      .sort((a, b) => b.count - a.count);

    return {
      totalBookings,
      confirmationRate: totalBookings > 0 ? (confirmedOrCompleted / totalBookings) * 100 : 0,
      cancellationRate: totalBookings > 0 ? (cancelled / totalBookings) * 100 : 0,
      paidRate: totalBookings > 0 ? (paidBookings / totalBookings) * 100 : 0,
      avgLeadDays: leadDaysCount > 0 ? leadDaysSum / leadDaysCount : 0,
      avgStayNights: stayNightsCount > 0 ? stayNightsSum / stayNightsCount : 0,
      repeatGuestRate: uniqueGuests > 0 ? (repeatGuests / uniqueGuests) * 100 : 0,
      paidRevenueRwf: Math.round(paidRevenueRwf),
      realizedRevenueRwf: Math.round(realizedRevenueRwf),
      bookingTypeBreakdown,
      paymentMethodBreakdown,
      regionBreakdown,
    };
  }, [bookings]);

  const analyticsConfig = analyticsChart === "revenue" ? revenueChartConfig : webAnalyticsChartConfig;
  const analyticsChartData = analyticsChart === "revenue" ? analyticsRevenueSeries : webAnalyticsSeries;
  const regionChartData = useMemo(
    () =>
      adminAdvancedAnalytics.regionBreakdown.slice(0, 6).map((row, index) => ({
        ...row,
        fill: REGION_CHART_COLORS[index % REGION_CHART_COLORS.length],
      })),
    [adminAdvancedAnalytics.regionBreakdown]
  );
  const isAnalyticsLoading =
    analyticsChart === "revenue"
      ? isBookingsLoading
      : isWebAnalyticsSeriesLoading || isLiveWebAnalyticsLoading;

  const showAnalyticsNotConfigured =
    analyticsChart === "traffic" && (isLiveWebAnalyticsError || isWebAnalyticsSeriesError);

  // Transport vehicles with images - enhanced loading
  const { data: vehicles = [], refetch: refetchVehicles, isLoading: isTransportLoading } = useQuery({
    queryKey: ["admin-transport-vehicles"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("transport_vehicles")
        .select("id, title, provider_name, vehicle_type, seats, price_per_day, currency, is_published, image_url, media, created_by, created_at")
        .order("created_at", { ascending: false })
        .limit(300); // Increase limit
      if (error) throw error;
      return (data ?? []) as TransportVehicleRow[];
    },
    enabled: tab === "transport" || tab === "overview", // Also load for overview
    staleTime: 1000 * 30, // 30 seconds
    gcTime: 1000 * 60 * 20, // 20 minutes cache retention
    refetchOnWindowFocus: true,
    placeholderData: (previousData) => previousData,
  });

  // Host Payouts query
  const { data: payouts = [], refetch: refetchPayouts, isLoading: isPayoutsLoading } = useQuery({
    queryKey: ["admin-host_payouts", payoutFilter, tab],
    queryFn: async () => {
      let query = supabase
        .from("host_payouts")
        .select(`
          *,
          profiles:host_id(id, full_name, email)
        `)
        .order("created_at", { ascending: false });
      
      if (tab === "payouts" && payoutFilter !== "all") {
        query = query.eq("status", payoutFilter);
      } else if (tab === "payouts") {
        query = query.in("status", ["pending", "completed"]);
      }

      const { data, error } = await query;
      if (error) {
        console.error("Error fetching payouts:", error);
        return [];
      }
      return data || [];
    },
    enabled: tab === "payouts" || tab === "overview",
    staleTime: 1000 * 20,
    refetchOnWindowFocus: true,
  });

  useEffect(() => {
    if (tab !== "payouts" && tab !== "overview") return;

    const syncPayoutStatuses = async () => {
      try {
        const response = await fetch("/api/pawapay-check-status?action=sync-payouts&syncAll=1&limit=100");
        if (!response.ok) return;
        const payload = await response.json().catch(() => null);
        if (payload?.updatedCount > 0) {
          refetchPayouts();
        }
      } catch (error) {
        console.warn("Payout status sync failed in admin dashboard", error);
      }
    };

    void syncPayoutStatuses();
    const timer = setInterval(syncPayoutStatuses, 45000);
    return () => clearInterval(timer);
  }, [tab, refetchPayouts]);

  // Process payout function - triggers PawaPay on approval
  const processPayout = async (payoutId: string, action: "completed" | "rejected", notes?: string) => {
    setProcessingPayout(payoutId);
    try {
      // Get payout details first
      const { data: payout, error: fetchError } = await supabase
        .from("host_payouts")
        .select("*, profiles:host_id(full_name, email)")
        .eq("id", payoutId)
        .single();

      if (fetchError) throw fetchError;

      // If approving and payout request contains mobile money details, trigger PawaPay payout
      if (action === "completed" && (payout.payout_method === "mobile_money" || payout.payout_details?.phone || payout.payout_details?.phone_number)) {
        const phone = payout.payout_details?.phone || payout.payout_details?.phone_number;
        const provider =
          payout.payout_details?.provider ||
          payout.payout_details?.mobile_provider ||
          "MTN";
        if (!phone) {
          toast({
            title: "Missing phone number",
            description: "Cannot process payout - no phone number found.",
            variant: "destructive",
          });
          setProcessingPayout(null);
          return;
        }

        // Call PawaPay to send the payout
        const payoutResponse = await fetch('/api/pawapay-payout', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            payoutId: payout.id,
            amount: Math.round(payout.amount),
            currency: payout.currency || 'RWF',
            payoutMethod: payout.payout_method,
            payoutDetails: payout.payout_details,
            phoneNumber: phone,
            provider,
            description: `Host payout for ${payout.profiles?.full_name || payout.profiles?.email || 'Host'}`,
          }),
        });

        const payoutData = await payoutResponse.json();

        if (!payoutData.success) {
          // Update status to rejected and log failure reason
          await supabase
            .from("host_payouts")
            .update({
              status: "rejected",
              admin_notes: `PawaPay Error: ${payoutData.error || 'Unknown error'}`,
              processed_by: user?.id,
              processed_at: new Date().toISOString(),
            })
            .eq("id", payoutId);

          toast({
            title: "Payout Failed",
            description: payoutData.error || "Failed to send payout via PawaPay.",
            variant: "destructive",
          });
          refetchPayouts();
          setProcessingPayout(null);
          return;
        }

        // Mark who approved this payout while preserving status from provider response
        await supabase
          .from("host_payouts")
          .update({
            processed_by: user?.id,
            processed_at: new Date().toISOString(),
          })
          .eq("id", payoutId);

        const payoutStatus = payoutData.status || "processing";
        const payoutAmountLabel = formatMoney(Number(payout.amount ?? 0), String(payout.currency ?? "RWF"));

        if (payoutStatus === "completed") {
          const notificationPayload = {
            eventType: "completed",
            payoutId: payout.id,
            amount: Number(payout.amount || 0),
            currency: payout.currency || "RWF",
            method: payout.payout_method,
            phone: payout.payout_details?.phone || payout.payout_details?.phone_number,
            bankName: payout.payout_details?.bankName,
            bankAccount: payout.payout_details?.bankAccount,
            accountName: payout.payout_details?.accountName,
            hostName: payout.profiles?.full_name || "Host",
            hostEmail: payout.profiles?.email || null,
            status: payoutStatus,
          };

          fetch("/api/support-email", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              action: "payout_notification",
              ...notificationPayload,
            }),
          }).catch((notificationError) => {
            console.error("Failed to send completed payout notification:", notificationError);
          });
        }

        toast({
          title: payoutStatus === "completed" ? "Payout Completed" : payoutData?.isEnqueued ? "Payout Queued" : "Payout Sent",
          description:
            payoutStatus === "completed"
              ? `${payoutAmountLabel} has been completed via PawaPay.`
              : payoutData?.isEnqueued
                ? `${payoutAmountLabel} was accepted but queued due to provider delay. It will complete automatically once the provider resumes.`
                : `${payoutAmountLabel} was approved and is processing via PawaPay to ${phone}.`,
        });
        refetchPayouts();
        setProcessingPayout(null);
        return;
      }

      // For bank transfers or rejections, just update status
      const { error } = await supabase
        .from("host_payouts")
        .update({
          status: action,
          admin_notes: notes || (action === "completed" ? "Bank transfer - processed manually" : null),
          processed_by: user?.id,
          processed_at: new Date().toISOString(),
        })
        .eq("id", payoutId);

      if (error) throw error;

      if (action === "completed") {
        const notificationPayload = {
          eventType: "completed",
          payoutId: payout.id,
          amount: Number(payout.amount || 0),
          currency: payout.currency || "RWF",
          method: payout.payout_method,
          phone: payout.payout_details?.phone || payout.payout_details?.phone_number,
          bankName: payout.payout_details?.bankName,
          bankAccount: payout.payout_details?.bankAccount,
          accountName: payout.payout_details?.accountName,
          hostName: payout.profiles?.full_name || "Host",
          hostEmail: payout.profiles?.email || null,
          status: "completed",
        };

        fetch("/api/support-email", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "payout_notification",
            ...notificationPayload,
          }),
        }).catch((notificationError) => {
          console.error("Failed to send completed payout notification:", notificationError);
        });
      }

      toast({
        title: action === "completed" ? "Payout Approved" : "Payout Rejected",
        description: action === "completed" 
          ? "Bank transfer payout marked as completed." 
          : "The payout has been rejected.",
      });
      refetchPayouts();
    } catch (error) {
      console.error("Error processing payout:", error);
      toast({
        title: "Error",
        description: "Failed to process payout. Please try again.",
        variant: "destructive",
      });
    } finally {
      setProcessingPayout(null);
    }
  };

  // Reviews - direct query with enhanced loading
  const { data: reviews = [], refetch: refetchReviews, isLoading: isReviewsLoading } = useQuery({
    queryKey: ["admin-reviews-direct"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("property_reviews")
        .select("id, property_id, reviewer_id, rating, comment, is_hidden, created_at")
        .order("created_at", { ascending: false })
        .limit(300); // Increase limit
      if (error) {
        // If table doesn't exist, return empty array instead of throwing
        if (error.message?.includes("does not exist") || error.code === "42P01" || error.code === "PGRST204") {
          console.warn("property_reviews table not yet created in database");
          return [];
        }
        throw error;
      }
      return (data ?? []) as ReviewRow[];
    },
    enabled: tab === "reviews" || tab === "overview", // Also for overview
    staleTime: 1000 * 30, // 30 seconds
    gcTime: 1000 * 60 * 15, // 15 minutes cache retention
    refetchOnWindowFocus: true,
    placeholderData: (previousData) => previousData,
  });

  // Support tickets - enhanced loading
  const { data: tickets = [], refetch: refetchTickets, isLoading: isTicketsLoading } = useQuery({
    queryKey: ["admin-tickets", ticketStatus],
    queryFn: async () => {
      let q = supabase
        .from("support_tickets")
        .select("id, user_id, subject, message, category, status, priority, response, created_at")
        .order("created_at", { ascending: false })
        .limit(300); // Increase limit
      if (ticketStatus && ticketStatus !== "all") q = q.eq("status", ticketStatus);
      const { data, error } = await q;
      if (error) {
        // If table doesn't exist, return empty array instead of throwing
        if (error.message?.includes("does not exist") || error.code === "42P01" || error.code === "PGRST204") {
          console.warn("support_tickets table not yet created in database");
          return [];
        }
        throw error;
      }
      return (data ?? []) as SupportTicketRow[];
    },
    enabled: true, // Always enabled to show in overview
    staleTime: 1000 * 30, // 30 seconds
    gcTime: 1000 * 60 * 10, // 10 minutes cache retention
    refetchOnWindowFocus: true,
    placeholderData: (previousData) => previousData,
  });

  const {
    data: postBookingOverview,
    refetch: refetchPostBookingOverview,
    isLoading: isPostBookingOverviewLoading,
  } = useQuery({
    queryKey: ["admin-post-booking-overview"],
    queryFn: fetchAdminPostBookingOverview,
    enabled: true,
    staleTime: 1000 * 30,
    gcTime: 1000 * 60 * 10,
    refetchOnWindowFocus: true,
    placeholderData: (previousData) => previousData,
  });

  const postBookingDisputes = postBookingOverview?.disputes ?? [];
  const openPostBookingDisputesCount = postBookingDisputes.filter((dispute) => {
    const status = String(dispute.status || "").toLowerCase();
    return status === "open" || status === "in_review";
  }).length;
  const recentPostBookingDisputes = postBookingDisputes.slice(0, 5);

  const refundRequestRefs = useMemo(() => {
    const refs = new Set<string>();

    const extractRefundRefs = (ticket: SupportTicketRow) => {
      const ticketRefs = new Set<string>();
      const bookingIdPattern = /-\s*Booking\s+([^:\s]+)\s*:/gi;

      const subjectMatch = String(ticket.subject || "").match(/refund request for booking\s+(.+)$/i);
      if (subjectMatch?.[1]) {
        ticketRefs.add(subjectMatch[1].trim().toLowerCase());
      }

      const message = String(ticket.message || "");
      const referenceMatch = message.match(/^Reference:\s*(.+)$/im);
      if (referenceMatch?.[1]) {
        ticketRefs.add(referenceMatch[1].trim().toLowerCase());
      }

      let lineMatch: RegExpExecArray | null;
      while ((lineMatch = bookingIdPattern.exec(message)) !== null) {
        if (lineMatch[1]) {
          ticketRefs.add(lineMatch[1].trim().toLowerCase());
        }
      }

      return Array.from(ticketRefs);
    };

    tickets.forEach((ticket) => {
      const status = String(ticket.status || "").toLowerCase();
      if (status === "closed" || status === "resolved") return;
      extractRefundRefs(ticket).forEach((ref) => refs.add(ref));
    });

    return refs;
  }, [tickets]);

  const findOpenRefundTicket = (booking: BookingRow) => {
    const bookingRef = String(booking.id || "").toLowerCase();
    const orderRef = String(booking.order_id || "").toLowerCase();

    const extractRefundRefs = (ticket: SupportTicketRow) => {
      const ticketRefs = new Set<string>();
      const bookingIdPattern = /-\s*Booking\s+([^:\s]+)\s*:/gi;

      const subjectMatch = String(ticket.subject || "").match(/refund request for booking\s+(.+)$/i);
      if (subjectMatch?.[1]) {
        ticketRefs.add(subjectMatch[1].trim().toLowerCase());
      }

      const message = String(ticket.message || "");
      const referenceMatch = message.match(/^Reference:\s*(.+)$/im);
      if (referenceMatch?.[1]) {
        ticketRefs.add(referenceMatch[1].trim().toLowerCase());
      }

      let lineMatch: RegExpExecArray | null;
      while ((lineMatch = bookingIdPattern.exec(message)) !== null) {
        if (lineMatch[1]) {
          ticketRefs.add(lineMatch[1].trim().toLowerCase());
        }
      }

      return Array.from(ticketRefs);
    };

    return (
      tickets.find((ticket) => {
        const status = String(ticket.status || "").toLowerCase();
        if (status === "closed" || status === "resolved") return false;
        const refs = extractRefundRefs(ticket);
        return refs.includes(bookingRef) || (!!orderRef && refs.includes(orderRef));
      }) || null
    );
  };

  const handleRefundDecision = async (booking: BookingRow, decision: "approve" | "decline") => {
    const actionKey = `${booking.id}:${decision}`;
    setProcessingRefundBooking(actionKey);

    try {
      const bookingUpdate =
        decision === "approve"
          ? {
              payment_status: "refunded",
              status: "cancelled",
            }
          : {
              payment_status: "paid",
              status: "confirmed",
            };

      const bookingQuery = supabase
        .from("bookings")
        .update({ ...bookingUpdate, updated_at: new Date().toISOString() } as never);

      const bookingResult = booking.order_id
        ? await bookingQuery.eq("order_id", booking.order_id)
        : await bookingQuery.eq("id", booking.id);

      if (bookingResult.error) throw bookingResult.error;

      const ticket = findOpenRefundTicket(booking);
      if (ticket) {
        const response =
          decision === "approve"
            ? "Admin: Refund approved and completed."
            : "Admin: Refund declined. Booking reactivated.";

        const { error: ticketError } = await supabase
          .from("support_tickets")
          .update({ status: "resolved", response } as never)
          .eq("id", ticket.id);

        if (ticketError) {
          console.error("Failed to resolve refund ticket:", ticketError);
        }
      }

      toast({
        title: decision === "approve" ? "Refund completed" : "Refund declined",
        description:
          decision === "approve"
            ? "Refund marked as completed and booking remains cancelled."
            : "Refund declined and booking restored to confirmed/paid.",
      });

      await Promise.all([refetchBookings(), refetchTickets(), refetchMetrics()]);
    } catch (error) {
      console.error("Error processing refund decision:", error);
      toast({
        variant: "destructive",
        title: "Action failed",
        description: error instanceof Error ? error.message : "Failed to update refund status.",
      });
    } finally {
      setProcessingRefundBooking(null);
    }
  };

  // Incidents
  const { data: incidents = [], refetch: refetchIncidents, isLoading: isIncidentsLoading } = useQuery({
    queryKey: ["admin-incidents"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("incident_reports")
        .select("id, reporter_id, reported_user_id, reported_property_id, incident_type, description, severity, status, resolution, created_at")
        .order("created_at", { ascending: false })
        .limit(200);
      if (error) throw error;
      return (data ?? []) as IncidentRow[];
    },
    enabled: tab === "safety",
  });

  // Blacklist
  const { data: blacklist = [], refetch: refetchBlacklist, isLoading: isBlacklistLoading } = useQuery({
    queryKey: ["admin-blacklist"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("blacklist")
        .select("id, user_id, reason, created_at, expires_at")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return (data ?? []) as BlacklistRow[];
    },
    enabled: tab === "safety",
  });

  // Note: Real-time updates are handled by the comprehensive subscription setup above

  // Push token stats — used by the notification generator to show registered device count
  const { data: pushTokenStats } = useQuery({
    queryKey: ["admin-push-token-stats"],
    queryFn: async () => {
      const { count: totalCount, error: totalErr } = await (supabase as any)
        .from("mobile_push_tokens")
        .select("*", { count: "exact", head: true });
      if (totalErr) return { total: 0, active: 0 };
      const { count: activeCount } = await (supabase as any)
        .from("mobile_push_tokens")
        .select("*", { count: "exact", head: true })
        .eq("is_active", true);
      return { total: totalCount ?? 0, active: activeCount ?? 0 };
    },
    enabled: tab === "support",
    staleTime: 1000 * 30,
    refetchOnWindowFocus: true,
  });

  // Helper for status badge
  const StatusBadge = ({ status }: { status: string }) => (
    <Badge className={statusColors[status] ?? "bg-gray-100 text-gray-800"}>{status}</Badge>
  );

  // Helper for payment status badge
  const PaymentStatusBadge = ({ status }: { status: string | null }) => {
    if (!status) return null;
    const colors: Record<string, string> = {
      pending: "bg-yellow-100 text-yellow-800",
      paid: "bg-green-100 text-green-800",
      failed: "bg-red-100 text-red-800",
      refunded: "bg-blue-100 text-blue-800",
    };
    return (
      <Badge className={colors[status] ?? "bg-gray-100 text-gray-800"}>
        {status}
      </Badge>
    );
  };

  // Actions
  const approveApplication = async (app: HostApplicationRow) => {
    try {
      // Update application status
      const { error: updateErr } = await supabase
        .from("host_applications")
        .update({ status: "approved" as never })
        .eq("id", app.id);
      if (updateErr) throw updateErr;

      // Add host role
      const { error: roleErr } = await supabase.from("user_roles").upsert(
        { user_id: app.user_id, role: "host" },
        { onConflict: "user_id,role" }
      );
      if (roleErr) throw roleErr;

      // Create listings from application data for ALL selected service types
      if (app.service_types && app.service_types.length > 0) {
        const createdListings: string[] = [];
        
        for (const serviceType of app.service_types) {
          try {
            if (serviceType === "accommodation") {
              // Get data from new JSON field or fall back to old flat fields
              const accommodationData = app.accommodation_data || {};
              
              const propertyPayload = {
                name: accommodationData.title || app.listing_title,
                title: accommodationData.title || app.listing_title,
                location: accommodationData.location || app.listing_location,
                address: null,
                property_type: accommodationData.property_type || app.listing_property_type || "Apartment",
                description: accommodationData.description || app.listing_description || app.about || "",
                price_per_night: accommodationData.price_per_night || app.listing_price_per_night || 50000,
                currency: accommodationData.currency || app.listing_currency || "RWF",
                max_guests: accommodationData.max_guests || app.listing_max_guests || 2,
                bedrooms: accommodationData.bedrooms || app.listing_bedrooms || 1,
                bathrooms: accommodationData.bathrooms || app.listing_bathrooms || 1,
                beds: accommodationData.beds || app.listing_beds || accommodationData.bedrooms || app.listing_bedrooms || 1,
                images: accommodationData.images || app.listing_images || [],
                main_image: (accommodationData.images || app.listing_images)?.[0] || null,
                amenities: accommodationData.amenities || app.listing_amenities || [],
                host_id: app.user_id,
                is_published: true,
                rating: 0,
                review_count: 0,
              };


              const { data: createdProperty, error: propErr } = await supabase
                .from("properties")
                .insert(propertyPayload as never)
                .select()
                .single();

              if (propErr) {
                console.error("[AdminDashboard] Property creation error:", propErr);
                throw propErr;
              }
              createdListings.push(`Property "${createdProperty.title}"`);
              
            } else if (serviceType === "tour") {
              // Get data from new JSON field or fall back to old flat fields
              const tourData = app.tour_data || {};
              
              const tourPayload = {
                title: tourData.title || app.listing_title,
                location: tourData.location || app.listing_location,
                description: tourData.description || app.listing_description || app.about || "",
                category: tourData.category || app.listing_tour_category || "Adventure",
                duration_days: tourData.duration_days || app.listing_tour_duration_days || 1,
                difficulty: tourData.difficulty || app.listing_tour_difficulty || "Easy",
                price_per_person: tourData.price_per_person || app.listing_tour_price_per_person || 100,
                currency: tourData.currency || app.listing_currency || "RWF",
                max_group_size: tourData.max_group_size || app.listing_tour_max_group_size || 10,
                images: tourData.images || app.listing_images || [],
                created_by: app.user_id,
                is_published: true,
                rating: 0,
                review_count: 0,
              };


              const { data: createdTour, error: tourErr } = await supabase
                .from("tours")
                .insert(tourPayload as never)
                .select()
                .single();

              if (tourErr) {
                console.error("[AdminDashboard] Tour creation error:", tourErr);
                throw tourErr;
              }
              createdListings.push(`Tour "${createdTour.title}"`);
              
            } else if (serviceType === "transport") {
              // Get data from new JSON field or fall back to old flat fields
              const transportData = app.transport_data || {};
              
              const vehiclePayload = {
                title: transportData.title || app.listing_title,
                provider_name: transportData.provider_name || app.listing_vehicle_provider_name || app.full_name || "Provider",
                vehicle_type: transportData.vehicle_type || app.listing_vehicle_type || "Car",
                seats: transportData.seats || app.listing_vehicle_seats || 4,
                price_per_day: transportData.price_per_day || app.listing_vehicle_price_per_day || 50,
                currency: transportData.currency || app.listing_currency || "RWF",
                driver_included: transportData.driver_included ?? app.listing_vehicle_driver_included ?? false,
                image_url: (transportData.images || app.listing_images)?.[0] || null,
                media: transportData.images || app.listing_images || [],
                created_by: app.user_id,
                is_published: true,
              };


              const { data: createdVehicle, error: vehicleErr } = await supabase
                .from("transport_vehicles")
                .insert(vehiclePayload as never)
                .select()
                .single();

              if (vehicleErr) {
                console.error("[AdminDashboard] Transport vehicle creation error:", vehicleErr);
                throw vehicleErr;
              }
              createdListings.push(`Transport "${createdVehicle.title}"`);
            }
          } catch (listingErr: any) {
            console.error(`❌ Failed to create ${serviceType} from application:`, listingErr);
            createdListings.push(`${serviceType} (failed: ${listingErr.message})`);
          }
        }

        // Show success message with all created listings
        if (createdListings.length > 0) {
          toast({ 
            title: "Application approved", 
            description: `${app.full_name} is now a host! Created: ${createdListings.join(", ")}` 
          });
        } else {
          toast({ 
            title: "Application approved", 
            description: `${app.full_name} is now a host!` 
          });
        }
        
        await Promise.all([refetchApplications(), refetchRoles(), refetchMetrics()]);
        return;
      }

      // If no listing data provided, just approve as host
      toast({ 
        title: "Application approved", 
        description: `${app.full_name} is now a host!` 
      });
      await Promise.all([refetchApplications(), refetchRoles(), refetchMetrics()]);
    } catch (e) {
      logError("admin.approveApplication", e);
      toast({ variant: "destructive", title: "Failed", description: uiErrorMessage(e, "Please try again.") });
    }
  };

  const rejectApplication = async (app: HostApplicationRow) => {
    const notes = window.prompt("Rejection reason (optional):");
    try {
      const { error } = await supabase
        .from("host_applications")
        .update({ status: "rejected" as never, review_notes: notes } as never)
        .eq("id", app.id);
      if (error) throw error;
      toast({ title: "Application rejected" });
      await refetchApplications();
    } catch (e) {
      logError("admin.rejectApplication", e);
      toast({ variant: "destructive", title: "Failed", description: uiErrorMessage(e, "Please try again.") });
    }
  };

  const handleAddRole = async (userId: string) => {
    const role = roleToAdd[userId];
    if (!role) {
      toast({ variant: "destructive", title: "Select a role first" });
      return;
    }
    try {
      const { error } = await supabase.from("user_roles").insert({ user_id: userId, role });
      if (error) throw error;
      toast({ title: "Role added", description: `${role} granted successfully.` });
      setRoleToAdd((prev) => ({ ...prev, [userId]: "" }));
      await Promise.all([refetchRoles(), refetchUsers()]);
    } catch (e) {
      logError("admin.addRole", e);
      toast({ variant: "destructive", title: "Failed to add role", description: uiErrorMessage(e, "Please try again.") });
    }
  };

  const removeRole = async (userId: string, role: string) => {
    if (!window.confirm(`Remove '${role}' role from this user?`)) return;
    try {
      const { error } = await supabase.from("user_roles").delete().eq("user_id", userId).eq("role", role);
      if (error) throw error;
      toast({ title: "Role removed" });
      await Promise.all([refetchRoles(), refetchUsers()]);
    } catch (e) {
      logError("admin.removeRole", e);
      toast({ variant: "destructive", title: "Failed", description: uiErrorMessage(e, "Please try again.") });
    }
  };

  const suspendUser = async (userId: string, applicationId?: string, customReason?: string) => {
    const reason = customReason || window.prompt("Suspension reason:");
    if (!reason) return;
    try {
      // Suspend the user profile
      const { error } = await supabase
        .from("profiles")
        .update({
          is_suspended: true,
          suspension_reason: reason,
          suspended_at: new Date().toISOString(),
          suspended_by: user?.id,
        } as never)
        .or(`id.eq.${userId},user_id.eq.${userId}`);
      if (error) throw error;

      // Mark host as suspended in host_applications (so their listings won't show)
      await supabase
        .from('host_applications')
        .update({ 
          suspended: true,
          suspension_reason: reason,
          suspended_at: new Date().toISOString(),
          suspended_by: user?.id,
        } as never)
        .eq('user_id', userId);

      // Unpublish all their listings to hide immediately
      await Promise.all([
        supabase.from('properties').update({ is_published: false } as never).eq('host_id', userId),
        supabase.from('tours').update({ is_published: false } as never).eq('created_by', userId),
        supabase.from('transport_vehicles').update({ is_published: false } as never).eq('created_by', userId),
      ]);

      // If applicationId provided, reject the application
      if (applicationId) {
        await supabase
          .from('host_applications')
          .update({ 
            status: 'rejected' as 'pending' | 'approved' | 'rejected',
            review_notes: reason
          })
          .eq('id', applicationId);

        // Remove host role if they had it
        await supabase
          .from('user_roles')
          .delete()
          .eq('user_id', userId)
          .eq('role', 'host');
      }

      toast({ title: "Host suspended", description: "Their listings have been hidden from the website." });
      await Promise.all([refetchUsers(), refetchMetrics(), refetchApplications(), refetchProperties(), refetchTours(), refetchVehicles()]);
    } catch (e) {
      logError("admin.suspendUser", e);
      toast({ variant: "destructive", title: "Failed", description: uiErrorMessage(e, "Please try again.") });
    }
  };

  const unsuspendUser = async (userId: string) => {
    try {
      // Unsuspend the user profile
      const { error } = await supabase
        .from("profiles")
        .update({ is_suspended: false, suspension_reason: null, suspended_at: null, suspended_by: null } as never)
        .or(`id.eq.${userId},user_id.eq.${userId}`);
      if (error) throw error;
      
      // Unsuspend in host_applications
      await supabase
        .from('host_applications')
        .update({ 
          suspended: false,
          suspension_reason: null,
          suspended_at: null,
          suspended_by: null,
        } as never)
        .eq('user_id', userId);

      toast({ title: "User unsuspended", description: "They can now republish their listings." });
      await Promise.all([refetchUsers(), refetchMetrics(), refetchApplications()]);
    } catch (e) {
      logError("admin.unsuspendUser", e);
      toast({ variant: "destructive", title: "Failed", description: uiErrorMessage(e, "Please try again.") });
    }
  };

  const togglePublished = async (table: string, id: string, next: boolean) => {
    try {
      const { error } = await supabase.from(table as never).update({ is_published: next } as never).eq("id", id);
      if (error) throw error;
      toast({ title: next ? "Published" : "Unpublished" });
      if (table === "properties") await refetchProperties();
      if (table === "tours") await refetchTours();
      if (table === "transport_vehicles") await refetchVehicles();
      if (table === "transport_routes") {
        queryClient.invalidateQueries({ queryKey: ["admin-transport-routes"] });
        queryClient.invalidateQueries({ queryKey: ["transport_routes"] });
      }
      await refetchMetrics();
    } catch (e) {
      logError("admin.togglePublished", e);
      toast({ variant: "destructive", title: "Failed", description: uiErrorMessage(e, "Please try again.") });
    }
  };

  const deleteItem = async (table: string, id: string, source?: string) => {
    if (!window.confirm("Delete this item permanently?")) return;
    try {
      // For tours, use the source to determine which table to delete from
      const targetTable = source || table;
      
      const { error } = await supabase.from(targetTable as never).delete().eq("id", id);
      if (error) throw error;
      
      toast({ title: "Deleted successfully" });
      queryClient.invalidateQueries();
      await refetchMetrics();
    } catch (e) {
      logError("admin.deleteItem", e);
      toast({ variant: "destructive", title: "Failed", description: uiErrorMessage(e, "Please try again.") });
    }
  };

  const updateBookingStatus = async (id: string, status: string, orderId?: string | null) => {
    try {
      const updateData: Record<string, unknown> = { status };
      if (status === "cancelled") {
        updateData.cancelled_by = user?.id;
        updateData.cancelled_at = new Date().toISOString();
      }
      const { error } = orderId
        ? await supabase.from("bookings").update(updateData as never).eq("order_id", orderId)
        : await supabase.from("bookings").update(updateData as never).eq("id", id);
      if (error) throw error;
      toast({ title: orderId ? "Order updated" : "Booking updated" });
      await Promise.all([refetchBookings(), refetchMetrics()]);
    } catch (e) {
      logError("admin.updateBookingStatus", e);
      toast({ variant: "destructive", title: "Failed", description: uiErrorMessage(e, "Please try again.") });
    }
  };

  const deleteBooking = async (id: string, guestName?: string) => {
    const confirmed = window.confirm(
      `Are you sure you want to permanently delete the booking for "${guestName || 'Unknown Guest'}"?\n\nThis action cannot be undone.`
    );
    if (!confirmed) return;
    
    try {
      const { error } = await supabase.from("bookings").delete().eq("id", id);
      if (error) throw error;
      toast({ title: "Booking deleted", description: "The booking has been permanently removed." });
      await Promise.all([refetchBookings(), refetchMetrics()]);
    } catch (e) {
      logError("admin.deleteBooking", e);
      toast({ variant: "destructive", title: "Failed to delete", description: uiErrorMessage(e, "Please try again.") });
    }
  };

  const hideReview = async (reviewId: string) => {
    const reason = window.prompt("Reason for hiding:");
    if (!reason) return;
    try {
      const { error } = await supabase
        .from("property_reviews")
        .update({
          is_hidden: true,
          hidden_reason: reason,
          hidden_by: user?.id,
          hidden_at: new Date().toISOString(),
        } as never)
        .eq("id", reviewId);
      if (error) throw error;
      toast({ title: "Review hidden" });
      await Promise.all([refetchReviews(), refetchMetrics()]);
    } catch (e) {
      logError("admin.hideReview", e);
      toast({ variant: "destructive", title: "Failed", description: uiErrorMessage(e, "Please try again.") });
    }
  };

  const unhideReview = async (reviewId: string) => {
    try {
      const { error } = await supabase
        .from("property_reviews")
        .update({ is_hidden: false, hidden_reason: null, hidden_by: null, hidden_at: null } as never)
        .eq("id", reviewId);
      if (error) throw error;
      toast({ title: "Review restored" });
      await Promise.all([refetchReviews(), refetchMetrics()]);
    } catch (e) {
      logError("admin.unhideReview", e);
      toast({ variant: "destructive", title: "Failed", description: uiErrorMessage(e, "Please try again.") });
    }
  };

  const openRespondDialog = (ticket: SupportTicketRow) => {
    setRespondingTicket(ticket);
    setResponseDraft("");
  };

  // Parse response to extract responder name
  const parseResponse = (response?: string | null) => {
    if (!response) return { name: null as string | null, message: "" };
    const match = response.match(/^Support:\s*(.+)\n([\s\S]*)$/);
    if (match) {
      return { name: match[1].trim(), message: match[2].trim() };
    }
    return { name: null as string | null, message: response };
  };

  const submitTicketResponse = async () => {
    if (!respondingTicket || !responseDraft.trim()) return;
    setSendingResponse(true);
    try {
      // Fetch the staff member's name from profiles table
      let responderName = "Support Team";
      if (user?.id) {
        const { data: profile } = await supabase
          .from("profiles")
          .select("full_name")
          .eq("user_id", user.id)
          .single();
        responderName = profile?.full_name || user?.email?.split("@")[0] || "Support Team";
      }
      
      const formattedResponse = `Support: ${responderName}\n${responseDraft.trim()}`;
      const { error } = await supabase
        .from("support_tickets")
        .update({
          response: formattedResponse,
          status: "resolved",
        } as never)
        .eq("id", respondingTicket.id);
      if (error) throw error;
      await notifyRefundStatus(respondingTicket.id, "resolved", responseDraft.trim());
      toast({ title: "Response sent" });
      setRespondingTicket(null);
      setResponseDraft("");
      await Promise.all([refetchTickets(), refetchMetrics()]);
    } catch (e) {
      logError("admin.respondToTicket", e);
      toast({ variant: "destructive", title: "Failed", description: uiErrorMessage(e, "Please try again.") });
    } finally {
      setSendingResponse(false);
    }
  };

  const updateTicketStatus = async (ticketId: string, status: string) => {
    try {
      const { error } = await supabase.from("support_tickets").update({ status } as never).eq("id", ticketId);
      if (error) throw error;
      await notifyRefundStatus(ticketId, status);
      toast({ title: "Ticket updated" });
      await Promise.all([refetchTickets(), refetchMetrics()]);
    } catch (e) {
      logError("admin.updateTicketStatus", e);
      toast({ variant: "destructive", title: "Failed", description: uiErrorMessage(e, "Please try again.") });
    }
  };

  const sendSpecialNotification = async () => {
    const title = specialNotificationTitle.trim();
    const body = specialNotificationBody.trim();

    if (title.length < 3) {
      toast({
        variant: "destructive",
        title: "Title is too short",
        description: "Use at least 3 characters for the notification title.",
      });
      return;
    }

    if (body.length < 3) {
      toast({
        variant: "destructive",
        title: "Body is too short",
        description: "Use at least 3 characters for the notification message.",
      });
      return;
    }

    const customUserIds = specialNotificationAudience === "custom"
      ? Array.from(
          new Set(
            specialNotificationCustomUserIds
              .split(/[\s,]+/)
              .map((value) => value.trim())
              .filter(Boolean),
          ),
        )
      : [];

    if (specialNotificationAudience === "custom" && customUserIds.length === 0) {
      toast({
        variant: "destructive",
        title: "User IDs required",
        description: "Enter at least one user ID for custom audience sends.",
      });
      return;
    }

    setSendingSpecialNotification(true);
    try {
      const sendPush = specialNotificationDelivery !== "in_app_only";
      const sendInApp = specialNotificationDelivery !== "push_only";

      const { data, error } = await supabase.functions.invoke("send-general-push", {
        body: {
          title,
          body,
          audience: specialNotificationAudience,
          userIds: customUserIds,
          sendPush,
          sendInApp,
          notificationType: specialNotificationType.trim() || "special",
          deepLink: specialNotificationDeepLink.trim() || undefined,
        },
      });

      if (error) throw error;

      const payload = (data || {}) as Record<string, any>;
      const recipientCount = Number(payload.recipientCount || 0);
      const inAppInserted = Number(payload.inAppInserted || 0);
      const pushSent = Number(payload.push?.sent || 0);
      const pushFailed = Number(payload.push?.failed || 0);
      const attemptedTokens = Number(payload.push?.attemptedTokens || 0);
      const skippedReason = String(payload.push?.skippedReason || "");

      const summaryParts = [
        `Recipients: ${recipientCount}`,
        `In-app: ${inAppInserted}`,
        `Push sent: ${pushSent}`,
      ];
      if (attemptedTokens > 0 || pushSent > 0 || pushFailed > 0) {
        summaryParts.push(`Devices: ${attemptedTokens}`);
      }
      if (pushFailed > 0) summaryParts.push(`Push failed: ${pushFailed}`);
      if (skippedReason) summaryParts.push(`Push: ${skippedReason.replace(/_/g, " ")}`);

      toast({
        title: "Special notification sent",
        description: summaryParts.join(" · "),
      });

      setSpecialNotificationTitle("");
      setSpecialNotificationBody("");
      setSpecialNotificationCustomUserIds("");
      setSpecialNotificationDeepLink("");
    } catch (e) {
      logError("admin.sendSpecialNotification", e);
      toast({
        variant: "destructive",
        title: "Failed to send notification",
        description: uiErrorMessage(e, "Please try again."),
      });
    } finally {
      setSendingSpecialNotification(false);
    }
  };

  const resolveIncident = async (incident: IncidentRow) => {
    const resolution = window.prompt("Resolution notes:");
    if (!resolution) return;
    try {
      const { error } = await supabase
        .from("incident_reports")
        .update({
          status: "resolved",
          resolution,
          resolved_by: user?.id,
          resolved_at: new Date().toISOString(),
        } as never)
        .eq("id", incident.id);
      if (error) throw error;
      toast({ title: "Incident resolved" });
      await refetchIncidents();
    } catch (e) {
      logError("admin.resolveIncident", e);
      toast({ variant: "destructive", title: "Failed", description: uiErrorMessage(e, "Please try again.") });
    }
  };

  const addToBlacklist = async () => {
    const userId = window.prompt("User ID to blacklist:");
    if (!userId) return;
    const reason = window.prompt("Reason:");
    if (!reason) return;
    try {
      const { error } = await supabase.from("blacklist").insert({
        user_id: userId,
        reason,
        blocked_by: user?.id,
      });
      if (error) throw error;
      toast({ title: "User blacklisted" });
      await Promise.all([refetchBlacklist(), refetchMetrics()]);
    } catch (e) {
      logError("admin.addToBlacklist", e);
      toast({ variant: "destructive", title: "Failed", description: uiErrorMessage(e, "Please try again.") });
    }
  };

  const removeFromBlacklist = async (id: string) => {
    if (!window.confirm("Remove from blacklist?")) return;
    try {
      const { error } = await supabase.from("blacklist").delete().eq("id", id);
      if (error) throw error;
      toast({ title: "Removed from blacklist" });
      await Promise.all([refetchBlacklist(), refetchMetrics()]);
    } catch (e) {
      logError("admin.removeFromBlacklist", e);
      toast({ variant: "destructive", title: "Failed", description: uiErrorMessage(e, "Please try again.") });
    }
  };

  // Export booking details
  const exportBooking = (booking: BookingRow) => {
    // Determine item details
    let itemName = "Unknown Item";
    let itemType = booking.booking_type || "property";
    
    if (itemType === "property" && booking.properties) {
      itemName = booking.properties.title;
    } else if (itemType === "tour" && booking.tour_packages) {
      itemName = `${booking.tour_packages.title} (${booking.tour_packages.city}, ${booking.tour_packages.country})`;
    } else if (itemType === "transport" && booking.transport_vehicles) {
      itemName = `${booking.transport_vehicles.title} - ${booking.transport_vehicles.vehicle_type}`;
    } else if (booking.properties) {
      itemName = booking.properties.title;
    }

    const bookingData = {
      'Booking ID': booking.id,
      'Order ID': booking.order_id || 'N/A',
      'Booking Type': itemType.toUpperCase(),
      'Item': itemName,
      'Item ID': booking.property_id || booking.tour_id || booking.transport_id || 'N/A',
      'Guest Name': booking.is_guest_booking ? booking.guest_name : booking.guest_id,
      'Guest Email': booking.guest_email || 'N/A',
      'Guest Phone': booking.guest_phone || 'N/A',
      'Check In': booking.check_in,
      'Check Out': booking.check_out,
      'Number of Guests': booking.guests,
      'Total Price': formatMoney(Number(booking.total_price || 0), String(booking.currency || 'RWF')),
      'Payment Method': booking.payment_method || 'N/A',
      'Payment Status': booking.payment_status || 'N/A',
      'Status': booking.status,
      'Special Requests': booking.special_requests || 'None',
      'Created At': new Date(booking.created_at).toLocaleString(),
    };
    
    const content = Object.entries(bookingData)
      .map(([key, value]) => `${key}: ${value}`)
      .join('\n');
    
    const blob = new Blob([content], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `booking-${booking.id.slice(0, 8)}-${new Date().toISOString().split('T')[0]}.txt`;
    link.click();
    URL.revokeObjectURL(url);
    toast({ title: "Booking exported successfully" });
  };

  // Export payment receipt
  const exportReceipt = (booking: BookingRow) => {
    // Determine item details
    let itemName = "Unknown Item";
    let itemType = booking.booking_type || "property";
    
    if (itemType === "property" && booking.properties) {
      itemName = booking.properties.title;
    } else if (itemType === "tour" && booking.tour_packages) {
      itemName = `${booking.tour_packages.title} (${booking.tour_packages.city}, ${booking.tour_packages.country})`;
    } else if (itemType === "transport" && booking.transport_vehicles) {
      itemName = `${booking.transport_vehicles.title} - ${booking.transport_vehicles.vehicle_type}`;
    } else if (booking.properties) {
      itemName = booking.properties.title;
    }

    const bookingCurrency =
      booking.booking_type === 'property' && booking.properties?.currency
        ? booking.properties.currency
        : booking.booking_type === 'tour' && booking.tour_packages?.currency
          ? booking.tour_packages.currency
          : booking.booking_type === 'transport' && booking.transport_vehicles?.currency
            ? booking.transport_vehicles.currency
            : booking.currency;

    const totalAmountLabel = formatMoney(Number(booking.total_price || 0), String(bookingCurrency || 'RWF'));

    const receiptContent = `
PAYMENT RECEIPT
================
Receipt Date: ${new Date().toLocaleString()}

BOOKING INFORMATION
-------------------
Booking ID: ${booking.id}
${booking.order_id ? `Order ID: ${booking.order_id} (Part of bulk order)` : ''}
Booking Type: ${itemType.toUpperCase()}
Item: ${itemName}
Guest Name: ${booking.is_guest_booking ? booking.guest_name : booking.guest_id}
Guest Email: ${booking.guest_email || 'N/A'}
Guest Phone: ${booking.guest_phone || 'N/A'}

${itemType === 'property' ? 'STAY' : 'SERVICE'} DETAILS
------------
${itemType === 'property' ? 'Check-in Date: ' + booking.check_in : 'Start Date: ' + booking.check_in}
${itemType === 'property' ? 'Check-out Date: ' + booking.check_out : 'End Date: ' + booking.check_out}
Number of ${itemType === 'property' ? 'Guests' : 'Participants'}: ${booking.guests}

PAYMENT DETAILS
---------------
Total Amount: ${totalAmountLabel}
Payment Method: ${booking.payment_method || 'Pending'}
Payment Status: ${booking.payment_status || 'N/A'}
Booking Status: ${booking.status}
Transaction Date: ${new Date(booking.created_at).toLocaleString()}

ADDITIONAL INFORMATION
----------------------
Special Requests: ${booking.special_requests || 'None'}

---
Thank you for booking with Merry360x
For support, contact: support@merry360x.com
    `.trim();
    
    const blob = new Blob([receiptContent], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `receipt-${booking.id.slice(0, 8)}-${new Date().toISOString().split('T')[0]}.txt`;
    link.click();
    URL.revokeObjectURL(url);
    toast({ title: "Receipt exported successfully" });
  };

  const downloadFile = (content: string, mimeType: string, filename: string) => {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const csvEscape = (value: unknown) => {
    const str = String(value ?? "");
    return `"${str.replace(/"/g, '""')}"`;
  };

  const createCsv = (headers: string[], rows: Array<Array<unknown>>) => {
    const headerLine = headers.map(csvEscape).join(',');
    const rowLines = rows.map((row) => row.map(csvEscape).join(','));
    return [headerLine, ...rowLines].join('\n');
  };

  const exportOverviewBookingsCsv = () => {
    if (bookings.length === 0) {
      toast({ variant: "destructive", title: "No bookings", description: "There are no bookings to export." });
      return;
    }

    const headers = [
      "Booking ID",
      "Order ID",
      "Type",
      "Item",
      "Guest",
      "Email",
      "Phone",
      "Check In",
      "Check Out",
      "Guests",
      "Amount",
      "Currency",
      "Payment Status",
      "Status",
      "Created At",
    ];

    const rows = bookings.map((booking) => {
      const itemName =
        booking.properties?.title ||
        booking.tour_packages?.title ||
        booking.transport_vehicles?.title ||
        "Unknown";

      const guestName = booking.is_guest_booking
        ? booking.guest_name || "Guest"
        : booking.profiles?.nickname || booking.profiles?.full_name || "User";

      return [
        booking.id,
        booking.order_id || "",
        booking.booking_type || "property",
        itemName,
        guestName,
        booking.guest_email || booking.profiles?.email || "",
        booking.guest_phone || booking.profiles?.phone || "",
        booking.check_in,
        booking.check_out,
        booking.guests,
        booking.total_price,
        booking.currency,
        booking.payment_status || "",
        booking.status,
        new Date(booking.created_at).toISOString(),
      ];
    });

    const csv = createCsv(headers, rows);
    const date = new Date().toISOString().split('T')[0];
    downloadFile(csv, 'text/csv;charset=utf-8', `admin-bookings-${date}.csv`);
    toast({ title: "Bookings CSV exported" });
  };

  const exportOverviewRevenueReport = () => {
    const revenueRows = metrics?.revenue_by_currency ?? [];
    const lines = [
      "REVENUE REPORT",
      "================",
      `Generated: ${new Date().toLocaleString()}`,
      "",
      "Summary",
      "-------",
      `Gross Revenue (RWF): ${formatMoney(Number(metrics?.revenue_gross ?? 0), "RWF")}`,
      `Bookings Paid: ${metrics?.bookings_paid ?? 0}`,
      `Refunds Total (RWF): ${formatMoney(Number(metrics?.refunds_total ?? 0), "RWF")}`,
      "",
      "Revenue by Currency",
      "-------------------",
      ...(revenueRows.length > 0
        ? revenueRows.map((row) => `${row.currency}: ${formatMoney(Number(row.amount ?? 0), row.currency)}`)
        : ["No currency revenue rows available"]),
    ];

    const date = new Date().toISOString().split('T')[0];
    downloadFile(lines.join('\n'), 'text/plain;charset=utf-8', `admin-revenue-report-${date}.txt`);
    toast({ title: "Revenue report exported" });
  };

  const exportOverviewUserReport = () => {
    if (adminUsers.length === 0) {
      toast({ variant: "destructive", title: "No users", description: "There are no users to export." });
      return;
    }

    const headers = [
      "User ID",
      "Email",
      "Full Name",
      "Phone",
      "Roles",
      "Suspended",
      "Verified",
      "Created At",
      "Last Sign In",
    ];

    const rows = adminUsers.map((adminUser) => [
      adminUser.user_id,
      adminUser.email || "",
      adminUser.full_name || "",
      adminUser.phone || "",
      (rolesByUserId.get(adminUser.user_id) || []).join('|'),
      adminUser.is_suspended ? "yes" : "no",
      adminUser.is_verified ? "yes" : "no",
      adminUser.created_at,
      adminUser.last_sign_in_at || "",
    ]);

    const csv = createCsv(headers, rows);
    const date = new Date().toISOString().split('T')[0];
    downloadFile(csv, 'text/csv;charset=utf-8', `admin-users-${date}.csv`);
    toast({ title: "User report exported" });
  };

  const exportOverviewHostPerformance = () => {
    const hostBookings = bookings.filter((booking) => Boolean(booking.host_id));
    if (hostBookings.length === 0) {
      toast({ variant: "destructive", title: "No host data", description: "No host-linked bookings found to export." });
      return;
    }

    const hostNameById = new Map<string, string>();
    applications.forEach((application) => {
      if (application.user_id && application.profiles?.full_name) {
        hostNameById.set(application.user_id, application.profiles.full_name);
      }
    });
    adminUsers.forEach((adminUser) => {
      if (adminUser.user_id && adminUser.full_name && !hostNameById.has(adminUser.user_id)) {
        hostNameById.set(adminUser.user_id, adminUser.full_name);
      }
    });

    const aggregate = new Map<string, { bookings: number; completed: number; confirmed: number; cancelled: number; gross: number }>();

    hostBookings.forEach((booking) => {
      const hostId = String(booking.host_id);
      const current = aggregate.get(hostId) || { bookings: 0, completed: 0, confirmed: 0, cancelled: 0, gross: 0 };
      current.bookings += 1;
      if (booking.status === "completed") current.completed += 1;
      if (booking.status === "confirmed") current.confirmed += 1;
      if (booking.status === "cancelled") current.cancelled += 1;
      current.gross += Number(booking.total_price || 0);
      aggregate.set(hostId, current);
    });

    const headers = ["Host ID", "Host Name", "Bookings", "Confirmed", "Completed", "Cancelled", "Gross Revenue"];
    const rows = Array.from(aggregate.entries())
      .map(([hostId, stats]) => [
        hostId,
        hostNameById.get(hostId) || "Unknown Host",
        stats.bookings,
        stats.confirmed,
        stats.completed,
        stats.cancelled,
        stats.gross,
      ])
      .sort((a, b) => Number(b[6]) - Number(a[6]));

    const csv = createCsv(headers, rows);
    const date = new Date().toISOString().split('T')[0];
    downloadFile(csv, 'text/csv;charset=utf-8', `admin-host-performance-${date}.csv`);
    toast({ title: "Host performance exported" });
  };

  const profileMediaByUserId = useMemo(() => {
    const map = new Map<string, ProfileMediaRow>();
    profileMedia.forEach((row) => {
      map.set(row.user_id, row);
    });
    return map;
  }, [profileMedia]);

  const latestApplicationByUserId = useMemo(() => {
    const map = new Map<string, HostApplicationRow>();
    applications.forEach((application) => {
      if (!map.has(application.user_id)) {
        map.set(application.user_id, application);
      }
    });
    return map;
  }, [applications]);

  const userDataRows = useMemo(() => {
    const rows = adminUsers.map((adminUser) => {
      const profile = profileMediaByUserId.get(adminUser.user_id);
      const application = latestApplicationByUserId.get(adminUser.user_id);

      const avatarUrl = profile?.avatar_url ?? null;
      const idUrl = application?.national_id_photo_url ?? null;
      const selfieUrl = application?.selfie_photo_url ?? null;
      const tourLicenseUrl = application?.tour_license_url ?? null;
      const rdbCertificateUrl = application?.rdb_certificate_url ?? null;
      const isCoreCollected = Boolean(avatarUrl && idUrl && selfieUrl);

      return {
        user_id: adminUser.user_id,
        full_name: adminUser.full_name || profile?.full_name || application?.full_name || "—",
        email: adminUser.email || profile?.email || application?.profiles?.email || "—",
        user_type: application ? "host" : "user",
        avatar_url: avatarUrl,
        national_id_photo_url: idUrl,
        selfie_photo_url: selfieUrl,
        tour_license_url: tourLicenseUrl,
        rdb_certificate_url: rdbCertificateUrl,
        is_collected: isCoreCollected,
        collected_count: [avatarUrl, idUrl, selfieUrl, tourLicenseUrl, rdbCertificateUrl].filter(Boolean).length,
      };
    });

    const query = userDataSearch.trim().toLowerCase();
    return rows.filter((row) => {
      if (userDataScope === "hosts" && row.user_type !== "host") return false;
      if (userDataScope === "users" && row.user_type !== "user") return false;
      if (userDataFilter === "collected" && !row.is_collected) return false;
      if (userDataFilter === "missing" && row.is_collected) return false;
      if (!query) return true;
      return (
        String(row.full_name || "").toLowerCase().includes(query) ||
        String(row.email || "").toLowerCase().includes(query) ||
        String(row.user_id || "").toLowerCase().includes(query)
      );
    });
  }, [adminUsers, latestApplicationByUserId, profileMediaByUserId, userDataFilter, userDataScope, userDataSearch]);

  const userDataStats = useMemo(() => {
    const total = userDataRows.length;
    const users = userDataRows.filter((row) => row.user_type === "user").length;
    const hosts = userDataRows.filter((row) => row.user_type === "host").length;
    const collected = userDataRows.filter((row) => row.is_collected).length;
    const missing = total - collected;
    return { total, users, hosts, collected, missing };
  }, [userDataRows]);

  const downloadUserDataBundle = async (row: {
    user_id: string;
    full_name: string;
    email: string;
    user_type: "host" | "user";
    avatar_url: string | null;
    national_id_photo_url: string | null;
    selfie_photo_url: string | null;
    tour_license_url: string | null;
    rdb_certificate_url: string | null;
    is_collected: boolean;
    collected_count: number;
  }) => {
    try {
      const response = await fetch("/api/review?action=export-user-data", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          user: {
            user_id: row.user_id,
            full_name: row.full_name,
            email: row.email,
            type: row.user_type,
          },
          documents: {
            profile_picture: row.avatar_url,
            national_id: row.national_id_photo_url,
            selfie: row.selfie_photo_url,
            tour_license: row.tour_license_url,
            rdb_certificate: row.rdb_certificate_url,
          },
        }),
      });

      if (!response.ok) {
        const body = await response.json().catch(() => ({}));
        throw new Error(body?.error || "Failed to create ZIP export");
      }

      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `admin-user-data-${row.user_id.slice(0, 8)}-${new Date().toISOString().split("T")[0]}.zip`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      toast({ title: "User ZIP downloaded" });
    } catch (error: any) {
      toast({
        variant: "destructive",
        title: "Download failed",
        description: error?.message || "Could not download user ZIP bundle.",
      });
    }
  };

  const exportAllUserDataCsv = () => {
    if (userDataRows.length === 0) {
      toast({ variant: "destructive", title: "No rows", description: "No user data rows to export." });
      return;
    }

    const headers = [
      "User ID",
      "Full Name",
      "Email",
      "Type",
      "Profile Picture",
      "National ID",
      "Selfie",
      "Tour License",
      "RDB Certificate",
      "Collected",
      "Collected Count",
    ];

    const rows = userDataRows.map((row) => [
      row.user_id,
      row.full_name,
      row.email,
      row.user_type,
      row.avatar_url || "",
      row.national_id_photo_url || "",
      row.selfie_photo_url || "",
      row.tour_license_url || "",
      row.rdb_certificate_url || "",
      row.is_collected ? "yes" : "no",
      row.collected_count,
    ]);

    const date = new Date().toISOString().split("T")[0];
    downloadFile(createCsv(headers, rows), "text/csv;charset=utf-8", `admin-user-data-report-${date}.csv`);
    toast({ title: "User data CSV exported" });
  };

  const exportAllUserDataJson = () => {
    if (userDataRows.length === 0) {
      toast({ variant: "destructive", title: "No rows", description: "No user data rows to export." });
      return;
    }

    const payload = {
      exported_at: new Date().toISOString(),
      total_rows: userDataRows.length,
      filters: {
        search: userDataSearch,
        status: userDataFilter,
        scope: userDataScope,
      },
      users: userDataRows,
    };

    const date = new Date().toISOString().split("T")[0];
    downloadFile(
      JSON.stringify(payload, null, 2),
      "application/json;charset=utf-8",
      `admin-user-data-report-${date}.json`
    );
    toast({ title: "User data JSON exported" });
  };

  // Save legal content
  const saveLegalContent = async () => {
    setSavingLegal(true);
    try {
      const sections = legalContent
        .split('\n\n')
        .filter(s => s.trim())
        .map((text, index) => ({ id: index + 1, text: text.trim() }));

      const typeLabels: Record<string, string> = {
        privacy_policy: 'Privacy Policy',
        terms_and_conditions: 'Terms and Conditions',
        safety_guidelines: 'Safety Guidelines',
        refund_policy: 'Refund & Cancellation Policy',
        eula: 'End User License Agreement'
      };

      // Use upsert to create or update the record
      const { error } = await supabase
        .from("legal_content")
        .upsert({
          content_type: legalContentType,
          title: typeLabels[legalContentType],
          content: { sections },
          last_updated_by: user?.id,
          updated_at: new Date().toISOString(),
        }, { onConflict: 'content_type' });

      if (error) throw error;

      await refetchLegalContent();
      localStorage.removeItem(legalDraftStorageKey);
      toast({
        title: "Success",
        description: `${typeLabels[legalContentType]} updated successfully`,
      });
    } catch (e) {
      logError(e, "saveLegalContent");
      toast({
        variant: "destructive",
        title: "Failed to save",
        description: uiErrorMessage(e, "Please try again."),
      });
    } finally {
      setSavingLegal(false);
    }
  };

  const pendingApps = applications.filter((a) => a.status === "pending");
  const filteredBookingsById = useMemo(() => {
    const query = bookingIdSearch.trim().toLowerCase();

    const filteredByStatus = bookingStatus === "all" || bookingStatus === "refund_requested"
      ? bookings
      : bookings.filter((booking) => {
          const normalizedStatus = String(booking.status || "").toLowerCase();
          const paymentStatus = getBookingPaymentStatus(booking);

          switch (bookingStatus) {
            case "pending":
              return isPendingBookingStatus(booking.status);
            case "booked":
              return isBookedBookingStatus(booking.status);
            case "not_booked":
              return isNotBookedBookingStatus(booking.status);
            case "pending_payment":
              return paymentStatus === "pending";
            case "failed_payment":
              return ["failed", "cancelled", "rejected", "expired"].includes(paymentStatus);
            default:
              return normalizedStatus === bookingStatus;
          }
        });

    const filteredByRefundRequest = bookingStatus === "refund_requested"
      ? filteredByStatus.filter((booking) => {
          const bookingId = String(booking.id || "").toLowerCase();
          const orderId = String(booking.order_id || "").toLowerCase();
          return refundRequestRefs.has(bookingId) || (orderId && refundRequestRefs.has(orderId));
        })
      : filteredByStatus;

    const filteredBySource = bookingSourceFilter === "all"
      ? filteredByRefundRequest
      : filteredByRefundRequest.filter((booking) => {
          const isExternal = booking.booking_source === "external";
          return bookingSourceFilter === "external" ? isExternal : !isExternal;
        });

    if (!query) return filteredBySource;
    return filteredBySource.filter((booking) => {
      const bookingId = String(booking.id || "").toLowerCase();
      const orderId = String(booking.order_id || "").toLowerCase();
      const extRef = String(booking.external_reference || "").toLowerCase();
      return bookingId.includes(query) || orderId.includes(query) || extRef.includes(query);
    });
  }, [bookings, bookingIdSearch, bookingStatus, bookingSourceFilter, refundRequestRefs]);

  const updateBookingCalcOverride = useCallback((key: keyof typeof bookingCalcFeeOverrides, rawValue: string) => {
    const parsed = Number(rawValue);
    const safeValue = Number.isFinite(parsed) ? Math.max(0, Math.min(100, parsed)) : 0;
    setBookingCalcFeeOverrides((prev) => ({ ...prev, [key]: safeValue }));
  }, []);

  const resetBookingCalcOverrides = useCallback(() => {
    setBookingCalcFeeOverrides({
      pawapayFeePercent: PAWAPAY_PROCESSING_FEE_PERCENT,
      accommodationGuestFeePercent: getGuestFeePercent("accommodation"),
      accommodationHostFeePercent: getProviderFeePercent("accommodation"),
      tourGuestFeePercent: getGuestFeePercent("tour"),
      tourHostFeePercent: getProviderFeePercent("tour"),
      transportGuestFeePercent: getGuestFeePercent("transport"),
      transportHostFeePercent: getProviderFeePercent("transport"),
    });
  }, []);

  const bookingCalculationRows = useMemo(() => {
    return filteredBookingsById.map((booking) => {
      const bookingType = String(booking.booking_type || "").toLowerCase();
      const serviceType: "accommodation" | "tour" | "transport" =
        bookingType === "property"
          ? "accommodation"
          : bookingType === "tour"
            ? "tour"
            : "transport";

      const bookingPrice = Number(booking.total_price || 0);
      const paidAmount = Math.max(0, bookingPrice > 0 ? bookingPrice : Number(booking.checkout_requests?.total_amount || 0));
      const paidCurrency = String(booking.currency || booking.checkout_requests?.currency || "RWF").toUpperCase();

      // Use checkout-level discount in checkout currency to avoid cross-currency item mismatches.
      const guestFeePercent = serviceType === "accommodation"
        ? bookingCalcFeeOverrides.accommodationGuestFeePercent
        : serviceType === "tour"
          ? bookingCalcFeeOverrides.tourGuestFeePercent
          : bookingCalcFeeOverrides.transportGuestFeePercent;
      const hostFeePercent = serviceType === "accommodation"
        ? bookingCalcFeeOverrides.accommodationHostFeePercent
        : serviceType === "tour"
          ? bookingCalcFeeOverrides.tourHostFeePercent
          : bookingCalcFeeOverrides.transportHostFeePercent;

      // Calculation order:
      // 1) base amount before discount
      // 2) discount -> base after discount
      // 3) guest fee on discounted base
      // 4) PawaPay fee on guest paid total (base after discount + guest fee)
      // 5) host earning from discounted base only: base after discount - host fee
      const discountApplied = Math.max(0, Number(booking.checkout_requests?.metadata?.discount_amount || 0));
      const { listingSubtotal: itemResolvedSubtotal } = resolveListingSubtotalForBooking(booking as any, serviceType);
      const listingSubtotalAfterDiscount = Math.max(0, itemResolvedSubtotal);
      const listingSubtotalBeforeDiscount = Math.max(0, listingSubtotalAfterDiscount + discountApplied);

      const guestFee = (listingSubtotalAfterDiscount * guestFeePercent) / 100;
      const guestPaidTotal = listingSubtotalAfterDiscount + guestFee;
      const pawapayFee = (guestPaidTotal * bookingCalcFeeOverrides.pawapayFeePercent) / 100;
      const amountAfterPawapay = Math.max(0, guestPaidTotal - pawapayFee);

      const hostFee = (listingSubtotalAfterDiscount * hostFeePercent) / 100;
      const hostNet = Math.max(0, listingSubtotalAfterDiscount - hostFee);
      const platformTotal = guestFee + hostFee;

      return {
        booking,
        serviceType,
        paidAmount,
        paidCurrency,
        baseBeforeDiscount: listingSubtotalBeforeDiscount,
        discountApplied,
        baseAfterDiscount: listingSubtotalAfterDiscount,
        guestFee,
        hostFee,
        hostNet,
        platformTotal,
        pawapayFee,
        afterPawapay: amountAfterPawapay,
      };
    });
  }, [bookingCalcFeeOverrides, filteredBookingsById]);

  const bookingOrderCount = useMemo(
    () => new Set(bookings.map((booking) => booking.order_id).filter(Boolean)).size,
    [bookings]
  );
  const pendingPaymentBookings = useMemo(
    () => bookings.filter((booking) => getBookingPaymentStatus(booking) === "pending").length,
    [bookings]
  );
  const failedPaymentBookings = useMemo(
    () => bookings.filter((booking) => ["failed", "cancelled", "rejected", "expired"].includes(getBookingPaymentStatus(booking))).length,
    [bookings]
  );
  const cancelledBookingsCount = useMemo(
    () => bookings.filter((booking) => isNotBookedBookingStatus(booking.status)).length,
    [bookings]
  );
  const bookedBookingsCount = useMemo(
    () => bookings.filter((booking) => isBookedBookingStatus(booking.status)).length,
    [bookings]
  );
  const unpaidConfirmedBookings = useMemo(
    () => bookings.filter((booking) => booking.status === "confirmed" && booking.payment_status !== "paid").length,
    [bookings]
  );
  const cancelledPaidBookings = useMemo(
    () => bookings.filter((booking) => booking.status === "cancelled" && booking.payment_status === "paid").length,
    [bookings]
  );
  const refundRequestedCount = useMemo(
    () => bookings.filter((booking) => {
      const bookingId = String(booking.id || "").toLowerCase();
      const orderId = String(booking.order_id || "").toLowerCase();
      return refundRequestRefs.has(bookingId) || (orderId && refundRequestRefs.has(orderId));
    }).length,
    [bookings, refundRequestRefs]
  );
  const externalBookingsCount = useMemo(
    () => bookings.filter((booking) => booking.booking_source === "external").length,
    [bookings]
  );
  const onlineBookingsCount = useMemo(
    () => bookings.filter((booking) => booking.booking_source !== "external").length,
    [bookings]
  );

  const isConfirmedPaidBooking = (booking: BookingRow): boolean => {
    const status = String(booking.status || "").toLowerCase();
    if (status !== "confirmed" && status !== "completed") return false;

    const paymentStatus = String(booking.checkout_requests?.payment_status || booking.payment_status || "").toLowerCase();
    const isUnpaidFlow = ["failed", "pending", "requested", "unpaid", "not_paid", "expired"].includes(paymentStatus);
    const isRefundFlow = paymentStatus === "requested" || paymentStatus === "refunded" || paymentStatus.includes("refund");
    return !isUnpaidFlow && !isRefundFlow;
  };

  const adminPaidFinancialOverview = useMemo(() => {
    return bookings.reduce(
      (totals, booking) => {
        if (!isConfirmedPaidBooking(booking)) return totals;

        const bookingType = String(booking.booking_type || "").toLowerCase();
        const serviceType: "accommodation" | "tour" | "transport" =
          bookingType === "property"
            ? "accommodation"
            : bookingType === "tour"
              ? "tour"
              : "transport";

        const bookingPrice = Number(booking.total_price || 0);
        const paidAmount = bookingPrice > 0 ? bookingPrice : Number(booking.checkout_requests?.total_amount || 0);
        const paidCurrency = String(booking.currency || booking.checkout_requests?.currency || "RWF").toUpperCase();
        if (!(paidAmount > 0)) return totals;

        const financials = calculateBookingFinancialsFromGuestPaidTotal(paidAmount, serviceType);
        const pawapay = calculatePawaPayProcessing(financials.guestTotal);

        const discountRaw = Math.max(0, Number(booking.checkout_requests?.metadata?.discount_amount || 0));
        const discountCurrency = String(booking.checkout_requests?.metadata?.discount_currency || "RWF").toUpperCase();

        totals.totalAmountBooked += toRwfAmount(financials.guestTotal, paidCurrency);
        totals.totalDiscountApplied += toRwfAmount(discountRaw, discountCurrency);
        totals.totalAmountAfterPlatformFees += toRwfAmount(financials.guestTotal, paidCurrency) + toRwfAmount(discountRaw, discountCurrency);
        totals.totalAmountAfterServiceFees += toRwfAmount(financials.hostNetEarnings, paidCurrency);
        totals.platformGuestFees += toRwfAmount(financials.guestFee, paidCurrency);
        totals.hostFees += toRwfAmount(financials.hostFee, paidCurrency);
        totals.earnedFromCharges += toRwfAmount(financials.platformTotalEarnings, paidCurrency);
        totals.totalPawapayFees += toRwfAmount(pawapay.processingFee, paidCurrency);
        totals.totalAmountAfterPawapay += toRwfAmount(pawapay.netAmount, paidCurrency);
        return totals;
      },
      {
        totalAmountAfterPlatformFees: 0,
        totalDiscountApplied: 0,
        totalAmountBooked: 0,
        totalPawapayFees: 0,
        totalAmountAfterPawapay: 0,
        totalAmountAfterServiceFees: 0,
        platformGuestFees: 0,
        hostFees: 0,
        earnedFromCharges: 0,
      }
    );
  }, [bookings]);

  const displayedRevenueGross =
    adminPaidFinancialOverview.totalAmountAfterServiceFees +
    adminPaidFinancialOverview.earnedFromCharges;

  const adminHostNetEarningsTotal = adminPaidFinancialOverview.totalAmountAfterServiceFees;
  const allHostsEarnings = useMemo(() => {
    const hostNameById = new Map<string, string>();

    applications.forEach((application) => {
      if (application.user_id && application.profiles?.full_name) {
        hostNameById.set(application.user_id, application.profiles.full_name);
        hostNameById.set(normalizeHostId(application.user_id), application.profiles.full_name);
      }
    });

    adminUsers.forEach((adminUser) => {
      if (adminUser.user_id && adminUser.full_name && !hostNameById.has(adminUser.user_id)) {
        hostNameById.set(adminUser.user_id, adminUser.full_name);
        hostNameById.set(normalizeHostId(adminUser.user_id), adminUser.full_name);
      }
    });

    const payoutTotalsByHost = new Map<string, { pendingAndProcessingRwf: number; completedRwf: number }>();
    payouts.forEach((payout: any) => {
      const hostId = normalizeHostId(payout.host_id);
      if (!hostId) return;
      const amountRwf = toRwfAmount(Number(payout.amount || 0), payout.currency || "RWF");
      const status = String(payout.status || "").toLowerCase();

      const current = payoutTotalsByHost.get(hostId) || { pendingAndProcessingRwf: 0, completedRwf: 0 };
      if (status === "pending" || status === "processing") {
        current.pendingAndProcessingRwf += amountRwf;
      } else if (status === "completed") {
        current.completedRwf += amountRwf;
      }
      payoutTotalsByHost.set(hostId, current);
    });

    const totals = new Map<string, { hostId: string; hostName: string; bookings: number; hostEarningsRwf: number; walletEarningsRwf: number }>();

    bookings.forEach((booking) => {
      if (!isConfirmedPaidBooking(booking)) return;

      const resolvedHostId = normalizeHostId(
        booking.host_id ||
          booking.properties?.host_id ||
          booking.tour_packages?.host_id ||
          booking.transport_vehicles?.created_by,
      );
      if (!resolvedHostId) return;

      const bookingType = String(booking.booking_type || "").toLowerCase();
      const serviceType: "accommodation" | "tour" | "transport" =
        bookingType === "property"
          ? "accommodation"
          : bookingType === "tour"
            ? "tour"
            : "transport";

      const bookingPrice = Number(booking.total_price || 0);
      const paidAmount = bookingPrice > 0 ? bookingPrice : Number(booking.checkout_requests?.total_amount || 0);
      const paidCurrency = String(booking.currency || booking.checkout_requests?.currency || "RWF").toUpperCase();
      if (!(paidAmount > 0)) return;

      const financials = calculateBookingFinancialsFromGuestPaidTotal(paidAmount, serviceType);
      const hostEarningsRwf = toRwfAmount(financials.hostNetEarnings, paidCurrency);

      const hostId = resolvedHostId;
      const current = totals.get(hostId) || {
        hostId,
        hostName: hostNameById.get(hostId) || hostNameById.get(String(booking.host_id || "").trim()) || "Unknown Host",
        bookings: 0,
        hostEarningsRwf: 0,
        walletEarningsRwf: 0,
      };

      current.bookings += 1;
      current.hostEarningsRwf += hostEarningsRwf;
      totals.set(hostId, current);
    });

    totals.forEach((row, hostId) => {
      const payoutTotals = payoutTotalsByHost.get(hostId) || { pendingAndProcessingRwf: 0, completedRwf: 0 };
      row.walletEarningsRwf = Math.max(
        0,
        row.hostEarningsRwf - payoutTotals.pendingAndProcessingRwf - payoutTotals.completedRwf,
      );
    });

    return Array.from(totals.values()).sort((a, b) => b.hostEarningsRwf - a.hostEarningsRwf);
  }, [adminUsers, applications, bookings, payouts]);

  const walletEarningsByHostId = useMemo(() => {
    const map = new Map<string, number>();
    allHostsEarnings.forEach((host) => {
      const normalizedHostId = normalizeHostId(host.hostId);
      if (normalizedHostId) map.set(normalizedHostId, host.walletEarningsRwf || 0);
      if (host.hostId) map.set(host.hostId, host.walletEarningsRwf || 0);
    });
    return map;
  }, [allHostsEarnings]);

  const accommodationGuestFeePercent = getGuestFeePercent("accommodation");
  const accommodationHostFeePercent = getProviderFeePercent("accommodation");
  const tourGuestFeePercent = getGuestFeePercent("tour");
  const tourHostFeePercent = getProviderFeePercent("tour");
  const transportGuestFeePercent = getGuestFeePercent("transport");
  const transportHostFeePercent = getProviderFeePercent("transport");
  const formatPercentLabel = (value: number) => `${Number(value.toFixed(2)).toString()}%`;

  useEffect(() => {
    const loadAdminFxRates = async () => {
      setAdminFxRatesLoading(true);
      const { data, error } = await (supabase as any)
        .from("admin_fx_rates")
        .select("currency_code,rate_to_rwf,updated_at,is_active")
        .eq("is_active", true)
        .order("currency_code", { ascending: true });

      if (error) {
        setAdminFxRatesLoading(false);
        return;
      }

      const rows = Array.isArray(data) ? data : [];
      if (rows.length === 0) {
        setRuntimeAdminFxToRwf(DEFAULT_ADMIN_FX_TO_RWF);
        setAdminFxRatesLoading(false);
        return;
      }

      const loaded: Record<string, number> = {};
      let latestUpdatedAt: string | null = null;

      for (const row of rows) {
        const code = String(row.currency_code || "").toUpperCase().trim();
        const rate = Number(row.rate_to_rwf || 0);
        if (!code || !Number.isFinite(rate) || rate <= 0) continue;
        loaded[code] = rate;

        const updatedAt = row.updated_at ? String(row.updated_at) : null;
        if (updatedAt && (!latestUpdatedAt || new Date(updatedAt) > new Date(latestUpdatedAt))) {
          latestUpdatedAt = updatedAt;
        }
      }

      const merged = { ...DEFAULT_ADMIN_FX_TO_RWF, ...loaded };
      setAdminFxRates(merged);
      setAdminFxRateInputs(Object.fromEntries(Object.entries(merged).map(([code, rate]) => [code, String(rate)])));
      setRuntimeAdminFxToRwf(merged);
      setAdminFxRatesUpdatedAt(latestUpdatedAt);
      setAdminFxRatesLoading(false);
    };

    loadAdminFxRates();
  }, []);

  const saveAdminFxRates = async () => {
    setAdminFxRatesSaving(true);

    const parsedRates: Record<string, number> = {};
    for (const [code, raw] of Object.entries(adminFxRateInputs)) {
      const parsed = Number(raw);
      if (!Number.isFinite(parsed) || parsed <= 0) {
        toast({
          variant: "destructive",
          title: "Invalid conversion rate",
          description: `Enter a valid positive rate for ${code}.`,
        });
        setAdminFxRatesSaving(false);
        return;
      }
      parsedRates[code.toUpperCase()] = parsed;
    }

    const payload = Object.entries(parsedRates).map(([code, rate]) => ({
      currency_code: code,
      rate_to_rwf: rate,
      is_active: true,
      updated_by: user?.id || null,
    }));

    const { error } = await (supabase as any)
      .from("admin_fx_rates")
      .upsert(payload, { onConflict: "currency_code" });

    if (error) {
      toast({
        variant: "destructive",
        title: "Could not save rates",
        description: error.message || "Please try again.",
      });
      setAdminFxRatesSaving(false);
      return;
    }

    const nowIso = new Date().toISOString();
    setAdminFxRates(parsedRates);
    setRuntimeAdminFxToRwf(parsedRates);
    setAdminFxRatesUpdatedAt(nowIso);

    toast({
      title: "Rates saved",
      description: "Admin conversion rates were updated.",
    });

    setAdminFxRatesSaving(false);
  };

  const resetAdminFxRateInputs = () => {
    setAdminFxRateInputs(
      Object.fromEntries(Object.entries(DEFAULT_ADMIN_FX_TO_RWF).map(([code, rate]) => [code, String(rate)]))
    );
    toast({
      title: "Defaults loaded",
      description: "Default conversion rates were loaded. Click Save Conversion Rates to apply.",
    });
  };

  const saveAccommodationGuestFee = () => {
    const parsed = Number(accommodationGuestFeeInput);
    if (!Number.isFinite(parsed)) {
      toast({
        variant: "destructive",
        title: "Invalid fee",
        description: "Enter a valid percentage number.",
      });
      return;
    }

    setSavingAccommodationGuestFee(true);
    const normalized = persistAccommodationGuestFeePercent(parsed);
    setAccommodationGuestFeePercent(normalized);
    setAccommodationGuestFeeInput(String(normalized));
    setSavingAccommodationGuestFee(false);

    toast({
      title: "Fee updated",
      description: `Accommodation guest service fee is now ${normalized}%.`,
    });
  };

  const adminFinancialOverview = useMemo(() => {
    return bookings.reduce(
      (totals, booking) => {
        const status = String(booking.status || "").toLowerCase();
        if (status !== "confirmed" && status !== "completed") return totals;

        const bookingType = String(booking.booking_type || "").toLowerCase();
        const serviceType: "accommodation" | "tour" | "transport" =
          bookingType === "property"
            ? "accommodation"
            : bookingType === "tour"
              ? "tour"
              : "transport";

        const listingSourceCurrency =
          bookingType === "property" && booking.properties?.currency
            ? booking.properties.currency
            : bookingType === "tour" && booking.tour_packages?.currency
              ? booking.tour_packages.currency
              : bookingType === "transport" && booking.transport_vehicles?.currency
                ? booking.transport_vehicles.currency
                : booking.currency || "RWF";

        const bookingPrice = Number(booking.total_price || 0);
        const checkoutAmount = bookingPrice > 0 ? bookingPrice : Number(booking.checkout_requests?.total_amount || 0);
        const checkoutCurrency = String(booking.currency || booking.checkout_requests?.currency || listingSourceCurrency || "RWF");
        const checkoutItems = booking.checkout_requests?.metadata?.items;
        const bookingTypeForItem = String(booking.booking_type || "").toLowerCase();
        const targetReferenceId = bookingTypeForItem === "property"
          ? booking.property_id
          : bookingTypeForItem === "tour"
            ? booking.tour_id
            : ((booking as any).airport_transfer_pricing_id || booking.transport_id);
        const allowedItemTypes = bookingTypeForItem === "property"
          ? ["property"]
          : bookingTypeForItem === "tour"
            ? ["tour", "tour_package"]
            : ["transport_vehicle", "transport", "airport_transfer_pricing", "transport_route", "transport_service"];

        const matchedItem = Array.isArray(checkoutItems) && targetReferenceId
          ? checkoutItems.find((item: any) => {
              const itemType = String(item?.item_type || "").toLowerCase();
              const itemReferenceId = String(item?.reference_id || "");
              if (!allowedItemTypes.includes(itemType)) return false;
              if (itemReferenceId === String(targetReferenceId)) return true;
              if ((booking as any).airport_transfer_pricing_id && itemReferenceId === String((booking as any).airport_transfer_pricing_id)) return true;
              if ((booking as any).external_reference && String((booking as any).external_reference).includes(itemReferenceId)) return true;
              if (booking.transport_id && itemReferenceId === String(booking.transport_id)) return true;
              return false;
            })
          : null;

        const itemQuantity = Math.max(1, Number(matchedItem?.quantity || 1));
        const itemPrice = Number(matchedItem?.price || 0);
        const itemDiscount = Math.max(0, Number(matchedItem?.discount_applied || 0));

        const discountCurrency = String(
          matchedItem?.calculated_price_currency || checkoutCurrency || listingSourceCurrency || "RWF"
        ).toUpperCase();

        const listingAfterDiscountRaw = matchedItem
          ? Math.max(0, (itemPrice * itemQuantity) - itemDiscount)
          : bookingPrice > 0
            ? Math.max(0, bookingPrice / (1 + getGuestFeePercent(serviceType) / 100))
            : checkoutAmount > 0
              ? Math.max(0, checkoutAmount / (1 + getGuestFeePercent(serviceType) / 100))
              : 0;

        const listingAfterDiscountCurrency = String(
          matchedItem?.calculated_price_currency || checkoutCurrency || listingSourceCurrency || "RWF"
        ).toUpperCase();

        const financials = calculateBookingFinancialsFromDiscountedListing(listingAfterDiscountRaw, serviceType);

        const checkoutDiscountRaw = Math.max(0, Number(booking.checkout_requests?.metadata?.discount_amount || 0));
        const checkoutDiscountCurrency = String(booking.checkout_requests?.metadata?.discount_currency || "RWF").toUpperCase();
        const computedDiscountRaw = matchedItem ? itemDiscount : checkoutDiscountRaw;
        const computedDiscountCurrency = matchedItem ? discountCurrency : checkoutDiscountCurrency;
        const discountAppliedRwf = toRwfAmount(computedDiscountRaw, computedDiscountCurrency);

        const guestTotalRwf = toRwfAmount(financials.guestTotal, listingAfterDiscountCurrency);
        const platformGuestFeeRwf = toRwfAmount(financials.guestFee, listingAfterDiscountCurrency);
        const hostFeeRwf = toRwfAmount(financials.hostFee, listingAfterDiscountCurrency);
        const hostNetRwf = toRwfAmount(financials.hostNetEarnings, listingAfterDiscountCurrency);
        const pawapay = calculatePawaPayProcessing(guestTotalRwf);

        totals.totalAmountAfterPlatformFees += guestTotalRwf + discountAppliedRwf;
        totals.totalDiscountApplied += discountAppliedRwf;
        totals.totalAmountBooked += guestTotalRwf;
        totals.totalPawapayFees += pawapay.processingFee;
        totals.totalAmountAfterPawapay += pawapay.netAmount;
        totals.totalAmountAfterServiceFees += hostNetRwf;
        totals.platformGuestFees += platformGuestFeeRwf;
        totals.hostFees += hostFeeRwf;
        totals.earnedFromCharges = totals.platformGuestFees + totals.hostFees;

        return totals;
      },
      {
        totalAmountAfterPlatformFees: 0,
        totalDiscountApplied: 0,
        totalAmountBooked: 0,
        totalPawapayFees: 0,
        totalAmountAfterPawapay: 0,
        totalAmountAfterServiceFees: 0,
        platformGuestFees: 0,
        hostFees: 0,
        earnedFromCharges: 0,
      }
    );
  }, [bookings]);

  const tabLoadingMessage: Record<TabValue, string> = {
    overview: "Loading overview...",
    ads: "Loading ads...",
    "host-applications": "Loading host applications...",
    users: "Loading users...",
    "user-data": "Loading user data...",
    accommodations: "Loading accommodations...",
    tours: "Loading tours...",
    transport: "Loading transport...",
    bookings: "Loading bookings...",
    "booking-calculations": "Loading booking calculations...",
    payments: "Loading payments...",
    payouts: "Loading payouts...",
    reviews: "Loading reviews...",
    support: "Loading support...",
    safety: "Loading safety...",
    reports: "Loading reports...",
    "legal-content": "Loading legal content...",
    affiliates: "Loading referrals...",
  };

  const isActiveTabLoading =
    (tab === "overview" && (isMetricsLoading || isApplicationsLoading || isBookingsLoading || isTicketsLoading || isPostBookingOverviewLoading)) ||
    (tab === "ads" && isAdsLoading) ||
    (tab === "host-applications" && isApplicationsLoading) ||
    (tab === "users" && isUsersLoading) ||
    (tab === "accommodations" && isPropertiesLoading) ||
    (tab === "tours" && isToursLoading) ||
    (tab === "transport" && isTransportLoading) ||
    (tab === "bookings" && isBookingsLoading) ||
    (tab === "booking-calculations" && isBookingsLoading) ||
    (tab === "payments" && isBookingsLoading) ||
    (tab === "payouts" && isPayoutsLoading) ||
    (tab === "reviews" && isReviewsLoading) ||
    (tab === "support" && (isTicketsLoading || isPostBookingOverviewLoading)) ||
    (tab === "safety" && (isIncidentsLoading || isBlacklistLoading));

  if (isActiveTabLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <LoadingSpinner message={tabLoadingMessage[tab]} className="py-0" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background flex flex-col" style={tab === 'overview' && resolvedTheme === 'dark' ? { background: '#121212' } : undefined}>
      <Navbar />

      <main className="flex-1 container max-w-7xl mx-auto px-4 py-8" style={{ background: tab === 'overview' ? 'transparent' : undefined }}>
        <div className="flex items-center justify-between mb-6" style={tab === 'overview' && resolvedTheme === 'dark' ? { color: '#FFFFFF' } : undefined}>
          <h1 className="text-2xl font-bold" style={tab === 'overview' && resolvedTheme === 'dark' ? { color: '#FFFFFF' } : {}}>Admin Dashboard</h1>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={() => navigate("/admin/post-booking")}>
              <Shield className="w-4 h-4 mr-2" />
              Post-Booking Console
              {openPostBookingDisputesCount > 0 && (
                <Badge variant="destructive" className="ml-2 px-1.5 py-0 text-xs h-5 min-w-[20px] rounded-full">
                  {openPostBookingDisputesCount}
                </Badge>
              )}
            </Button>

            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                void refetchMetrics();
                void refetchTickets();
                void refetchPostBookingOverview();
              }}
            >
              <RefreshCw className="w-4 h-4 mr-2" />
              Refresh
            </Button>
          </div>
        </div>

        <Tabs value={tab} onValueChange={setAdminTab}>
          <TabsList className="flex flex-wrap h-auto gap-1 mb-6">
            <TabsTrigger value="overview" className="gap-1">
              <BarChart3 className="w-4 h-4" /> Overview
            </TabsTrigger>
            <TabsTrigger value="ads" className="gap-1">
              <Megaphone className="w-4 h-4" /> Ads
            </TabsTrigger>
            <TabsTrigger value="host-applications" className="gap-1">
              <UserPlus className="w-4 h-4" /> Hosts
              {applications.filter(a => a.status === 'pending').length > 0 && (
                <Badge variant="destructive" className="ml-1 px-1.5 py-0 text-xs">
                  {applications.filter(a => a.status === 'pending').length}
                </Badge>
              )}
            </TabsTrigger>
            <TabsTrigger value="users" className="gap-1">
              <Users className="w-4 h-4" /> Users
            </TabsTrigger>
            <TabsTrigger value="user-data" className="gap-1">
              <Download className="w-4 h-4" /> User Data
            </TabsTrigger>
            <TabsTrigger value="accommodations" className="gap-1">
              <Home className="w-4 h-4" /> Stays
            </TabsTrigger>
            <TabsTrigger value="tours" className="gap-1">
              <MapPin className="w-4 h-4" /> Tours
            </TabsTrigger>
            <TabsTrigger value="transport" className="gap-1">
              <Car className="w-4 h-4" /> Transport
            </TabsTrigger>
            <TabsTrigger value="bookings" className="gap-1">
              <Calendar className="w-4 h-4" /> Bookings
              {bookings.filter(b => isPendingBookingStatus(b.status)).length > 0 && (
                <Badge variant="destructive" className="ml-1 px-1.5 py-0 text-xs h-5 min-w-[20px] rounded-full">
                  {bookings.filter(b => isPendingBookingStatus(b.status)).length}
                </Badge>
              )}
            </TabsTrigger>
            <TabsTrigger value="booking-calculations" className="gap-1">
              <BarChart3 className="w-4 h-4" /> Booking Calculations
            </TabsTrigger>
            <TabsTrigger value="payments" className="gap-1">
              <CreditCard className="w-4 h-4" /> Payments
              {bookings.filter(b => b.payment_status !== 'paid' && b.status === 'confirmed').length > 0 && (
                <Badge variant="destructive" className="ml-1 px-1.5 py-0 text-xs h-5 min-w-[20px] rounded-full">
                  {bookings.filter(b => b.payment_status !== 'paid' && b.status === 'confirmed').length}
                </Badge>
              )}
            </TabsTrigger>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-9 gap-1 border border-border bg-background/70 whitespace-nowrap"
              onClick={() => navigate("/admin/post-booking")}
            >
              <Shield className="w-4 h-4" /> Post-Booking
              {openPostBookingDisputesCount > 0 && (
                <Badge variant="destructive" className="ml-1 px-1.5 py-0 text-xs h-5 min-w-[20px] rounded-full">
                  {openPostBookingDisputesCount}
                </Badge>
              )}
            </Button>
            <TabsTrigger value="payouts" className="gap-1">
              <Banknote className="w-4 h-4" /> Payouts
              {payouts.filter((p: any) => p.status === 'pending').length > 0 && (
                <Badge variant="destructive" className="ml-1 px-1.5 py-0 text-xs h-5 min-w-[20px] rounded-full">
                  {payouts.filter((p: any) => p.status === 'pending').length}
                </Badge>
              )}
            </TabsTrigger>
            <TabsTrigger value="reviews" className="gap-1">
              <Star className="w-4 h-4" /> Reviews
            </TabsTrigger>
            <TabsTrigger value="support" className="gap-1 relative">
              <MessageSquare className="w-4 h-4" /> Support
              {(metrics?.tickets_open ?? 0) > 0 && (
                <span className="absolute -top-1 -right-1 flex h-5 w-5 items-center justify-center rounded-full bg-red-500 text-[10px] font-bold text-white animate-pulse">
                  {(metrics?.tickets_open ?? 0) > 99 ? "99+" : metrics?.tickets_open}
                </span>
              )}
            </TabsTrigger>
            <TabsTrigger value="safety" className="gap-1">
              <Shield className="w-4 h-4" /> Safety
            </TabsTrigger>
            <TabsTrigger value="reports" className="gap-1">
              <FileText className="w-4 h-4" /> Reports
            </TabsTrigger>
            <TabsTrigger value="legal-content" className="gap-1">
              <FileText className="w-4 h-4" /> Legal Content
            </TabsTrigger>
            <TabsTrigger value="affiliates" className="gap-1">
              <Users className="w-4 h-4" /> Referrals & Partner Program
            </TabsTrigger>
          </TabsList>

          {/* OVERVIEW TAB */}
          <TabsContent value="overview">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8" style={{ background: 'transparent' }}>
              <MetricCard
                label="Revenue"
                value={formatMoney(displayedRevenueGross, "RWF")}
                icon={<DollarSign className="w-6 h-6" />}
                accentColor="#1DB954"
                accentGradient="from-[#1DB954] to-[#1ED760]"
              />
              <MetricCard
                label="Total Bookings"
                value={formatNumber(metrics?.bookings_total ?? 0)}
                icon={<Calendar className="w-6 h-6" />}
                accentColor="#3B82F6"
                accentGradient="from-[#3B82F6] to-[#60A5FA]"
                subLabel={`Pending: ${formatNumber(metrics?.bookings_pending ?? 0)}`}
              />
              <MetricCard
                label="Total Users"
                value={formatNumber(metrics?.users_total ?? 0)}
                icon={<Users className="w-6 h-6" />}
                accentColor="#8B5CF6"
                accentGradient="from-[#8B5CF6] to-[#A78BFA]"
                subLabel={`Hosts: ${formatNumber(metrics?.hosts_total ?? 0)}`}
              />
              <MetricCard
                label="Properties"
                value={formatNumber(metrics?.properties_total ?? 0)}
                icon={<Home className="w-6 h-6" />}
                accentColor="#F59E0B"
                accentGradient="from-[#F59E0B] to-[#FBBF24]"
                subLabel={`Live: ${formatNumber(metrics?.properties_published ?? 0)}`}
              />
              <MetricCard
                label="Host Earnings"
                value={formatMoney(adminHostNetEarningsTotal, "RWF")}
                icon={<Wallet className="w-6 h-6" />}
                accentColor="#10B981"
                accentGradient="from-[#10B981] to-[#34D399]"
              />
              <MetricCard
                label="Gross Bookings"
                value={formatMoney(adminPaidFinancialOverview.totalAmountAfterPlatformFees, "RWF")}
                icon={<Percent className="w-6 h-6" />}
                accentColor="#6366F1"
                accentGradient="from-[#6366F1] to-[#818CF8]"
              />
              <MetricCard
                label="Discounts Applied"
                value={formatMoney(adminPaidFinancialOverview.totalDiscountApplied, "RWF")}
                icon={<Wallet className="w-6 h-6" />}
                accentColor="#F97316"
                accentGradient="from-[#F97316] to-[#FB923C]"
              />
              <MetricCard
                label="Platform Earnings"
                value={formatMoney(adminPaidFinancialOverview.earnedFromCharges, "RWF")}
                icon={<DollarSign className="w-6 h-6" />}
                accentColor="#EC4899"
                accentGradient="from-[#EC4899] to-[#F472B6]"
                subLabel={`Guest: ${formatMoney(adminPaidFinancialOverview.platformGuestFees, "RWF")} • Host: ${formatMoney(adminPaidFinancialOverview.hostFees, "RWF")}`}
              />
              <MetricCard
                label="PawaPay Fees"
                value={formatMoney(adminPaidFinancialOverview.totalPawapayFees, "RWF")}
                icon={<Wallet className="w-6 h-6" />}
                accentColor="#EF4444"
                accentGradient="from-[#EF4444] to-[#F87171]"
              />
              <MetricCard
                label="Net Received"
                value={formatMoney(adminPaidFinancialOverview.totalAmountAfterPawapay, "RWF")}
                icon={<DollarSign className="w-6 h-6" />}
                accentColor="#14B8A6"
                accentGradient="from-[#14B8A6] to-[#2DD4BF]"
              />
            </div>

            <Card className="p-4 mb-6">
              <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between mb-4">
                <div>
                  <h3 className="font-semibold flex items-center gap-2">
                    <Activity className="w-4 h-4" /> Live Traffic
                    <span className="inline-flex items-center gap-1 rounded-full bg-green-500/15 px-2 py-0.5 text-[10px] font-medium text-green-600 dark:text-green-400">
                      <span className="h-1.5 w-1.5 rounded-full bg-green-500 animate-pulse" />
                      LIVE
                    </span>
                  </h3>
                  <p className="text-xs text-muted-foreground">Updated {analyticsLastUpdated.toLocaleTimeString()}</p>
                </div>

                <div className="w-full md:w-auto flex flex-col md:flex-row gap-2 md:items-center">
                  <div className="w-full md:w-[200px]">
                    <Select value={analyticsChart} onValueChange={(value) => setAnalyticsChart(value as any)}>
                      <SelectTrigger>
                        <SelectValue placeholder="Chart" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="traffic">Traffic</SelectItem>
                        <SelectItem value="revenue">Revenue</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="w-full md:w-[200px]">
                    <Select
                      value={analyticsChart === "revenue" ? revenueAnalyticsRange : trafficAnalyticsRange}
                      onValueChange={(value) => {
                        if (analyticsChart === "revenue") {
                          setRevenueAnalyticsRange(value as any);
                        } else {
                          setTrafficAnalyticsRange(value as any);
                        }
                      }}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Range" />
                      </SelectTrigger>
                      <SelectContent>
                        {analyticsChart === "revenue" ? (
                          <>
                            <SelectItem value="12w">Last 12 weeks</SelectItem>
                            <SelectItem value="12m">Last 12 months</SelectItem>
                          </>
                        ) : (
                          <>
                            <SelectItem value="1h">Last 1 hour</SelectItem>
                            <SelectItem value="24h">Last 24 hours</SelectItem>
                            <SelectItem value="7d">Last 7 days</SelectItem>
                            <SelectItem value="30d">Last 30 days</SelectItem>
                          </>
                        )}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </div>

              {showAnalyticsNotConfigured && (
                <Alert className="mb-4">
                  <AlertDescription>
                    Analytics is not configured in the database yet (missing `web_events` + RPCs). Apply the Supabase
                    migration `20260316090000_create_web_events_analytics.sql` and refresh. Error: {uiErrorMessage(
                      (webAnalyticsSeriesError as any) || (liveWebAnalyticsError as any),
                    )}
                  </AlertDescription>
                </Alert>
              )}

              {analyticsChart === "traffic" ? (
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-4">
                  <div className="rounded-lg border p-3">
                    <div className="flex items-center gap-2 text-muted-foreground mb-1">
                      <Users className="w-4 h-4" />
                      <span className="text-sm">Visitors</span>
                    </div>
                    <p className="text-2xl font-bold text-foreground">
                      {isLiveWebAnalyticsLoading ? "—" : formatNumber(liveWebAnalytics?.live_visitors ?? 0)}
                    </p>
                  </div>
                  <div className="rounded-lg border p-3">
                    <div className="flex items-center gap-2 text-muted-foreground mb-1">
                      <Home className="w-4 h-4" />
                      <span className="text-sm">Hosts</span>
                    </div>
                    <p className="text-2xl font-bold text-foreground">
                      {isLiveWebAnalyticsLoading ? "—" : formatNumber(liveWebAnalytics?.live_hosts ?? 0)}
                    </p>
                  </div>
                  <div className="rounded-lg border p-3">
                    <div className="flex items-center gap-2 text-muted-foreground mb-1">
                      <User className="w-4 h-4" />
                      <span className="text-sm">Guests</span>
                    </div>
                    <p className="text-2xl font-bold text-foreground">
                      {isLiveWebAnalyticsLoading ? "—" : formatNumber(liveWebAnalytics?.live_guests ?? 0)}
                    </p>
                  </div>
                  <div className="rounded-lg border p-3">
                    <div className="flex items-center gap-2 text-muted-foreground mb-1">
                      <AlertTriangle className="w-4 h-4" />
                      <span className="text-sm">Failed attempts</span>
                    </div>
                    <p className="text-2xl font-bold text-destructive">
                      {isLiveWebAnalyticsLoading ? "—" : formatNumber(liveWebAnalytics?.failed_attempts ?? 0)}
                    </p>
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-4">
                  <div className="rounded-lg border p-3">
                    <div className="flex items-center gap-2 text-muted-foreground mb-1">
                      <DollarSign className="w-4 h-4" />
                      <span className="text-sm">Revenue (Gross)</span>
                    </div>
                    <p className="text-2xl font-bold text-primary">{formatMoney(displayedRevenueGross, "RWF")}</p>
                  </div>
                  <div className="rounded-lg border p-3">
                    <div className="flex items-center gap-2 text-muted-foreground mb-1">
                      <DollarSign className="w-4 h-4" />
                      <span className="text-sm">Platform Earnings</span>
                    </div>
                    <p className="text-2xl font-bold text-primary">
                      {formatMoney(adminPaidFinancialOverview.earnedFromCharges, "RWF")}
                    </p>
                  </div>
                  <div className="rounded-lg border p-3">
                    <div className="flex items-center gap-2 text-muted-foreground mb-1">
                      <Wallet className="w-4 h-4" />
                      <span className="text-sm">Host Earnings</span>
                    </div>
                    <p className="text-2xl font-bold text-foreground">
                      {formatMoney(adminHostNetEarningsTotal, "RWF")}
                    </p>
                  </div>
                  <div className="rounded-lg border p-3">
                    <div className="flex items-center gap-2 text-muted-foreground mb-1">
                      <Banknote className="w-4 h-4" />
                      <span className="text-sm">Net Received</span>
                    </div>
                    <p className="text-2xl font-bold text-foreground">
                      {formatMoney(adminPaidFinancialOverview.totalAmountAfterPawapay, "RWF")}
                    </p>
                  </div>
                </div>
              )}

              <ChartContainer config={analyticsConfig} className="w-full">
                <AreaChart data={analyticsChartData} margin={{ left: 12, right: 12, top: 8, bottom: 0 }}>
                  <CartesianGrid vertical={false} />
                  <XAxis
                    dataKey="bucket"
                    tickLine={false}
                    axisLine={false}
                    tickMargin={8}
                    minTickGap={24}
                    tickFormatter={formatAnalyticsBucket}
                  />
                  <YAxis
                    tickLine={false}
                    axisLine={false}
                    tickMargin={8}
                    allowDecimals={false}
                    tickFormatter={(value) => {
                      const n = Number(value ?? 0);
                      if (analyticsChart === "revenue") return `${(n / 1000).toFixed(0)}k`;
                      return n >= 1000 ? `${(n / 1000).toFixed(1)}k` : String(n);
                    }}
                  />
                  <ChartTooltip
                    cursor={false}
                    content={
                      <ChartTooltipContent
                        labelFormatter={(label) => {
                          const d = new Date(label);
                          return d.toLocaleString(undefined, {
                            month: "short",
                            day: "numeric",
                            hour: "2-digit",
                            minute: "2-digit",
                          });
                        }}
                        formatter={(value, name) => {
                          if (analyticsChart === "revenue" && name === "revenue_rwf") {
                            return <span className="font-mono">{formatMoney(Number(value ?? 0), "RWF")}</span>;
                          }
                          return <span className="font-mono">{Number(value ?? 0).toLocaleString()}</span>;
                        }}
                      />
                    }
                  />

                  {analyticsChart === "traffic" ? (
                    <>
                      <Area
                        dataKey="page_views"
                        type="monotone"
                        stroke="var(--color-page_views)"
                        fill="var(--color-page_views)"
                        fillOpacity={0.2}
                        strokeWidth={2}
                      />
                      <Area
                        dataKey="failed_attempts"
                        type="monotone"
                        stroke="var(--color-failed_attempts)"
                        fill="var(--color-failed_attempts)"
                        fillOpacity={0.12}
                        strokeWidth={2}
                      />
                    </>
                  ) : (
                    <Area
                      dataKey="revenue_rwf"
                      type="monotone"
                      stroke="var(--color-revenue_rwf)"
                      fill="var(--color-revenue_rwf)"
                      fillOpacity={0.18}
                      strokeWidth={2}
                    />
                  )}

                  <ChartLegend content={<ChartLegendContent />} />
                </AreaChart>
              </ChartContainer>

              {isAnalyticsLoading && (
                <div className="mt-3 text-xs text-muted-foreground flex items-center gap-2">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Refreshing analytics…</span>
                </div>
              )}
            </Card>

            <Card className="p-4 mb-6">
              <h3 className="font-semibold mb-4 flex items-center gap-2">
                <BarChart3 className="w-4 h-4" /> Advanced Business Analytics
              </h3>

              <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-4">
                <div className="rounded-lg border p-3 bg-muted/20">
                  <p className="text-xs text-muted-foreground">Booking confirmation rate</p>
                  <p className="text-2xl font-bold text-foreground">{adminAdvancedAnalytics.confirmationRate.toFixed(1)}%</p>
                </div>
                <div className="rounded-lg border p-3 bg-muted/20">
                  <p className="text-xs text-muted-foreground">Cancellation rate</p>
                  <p className="text-2xl font-bold text-destructive">{adminAdvancedAnalytics.cancellationRate.toFixed(1)}%</p>
                </div>
                <div className="rounded-lg border p-3 bg-muted/20">
                  <p className="text-xs text-muted-foreground">Avg lead time</p>
                  <p className="text-2xl font-bold text-foreground">{adminAdvancedAnalytics.avgLeadDays.toFixed(1)}d</p>
                </div>
                <div className="rounded-lg border p-3 bg-muted/20">
                  <p className="text-xs text-muted-foreground">Repeat guest rate</p>
                  <p className="text-2xl font-bold text-primary">{adminAdvancedAnalytics.repeatGuestRate.toFixed(1)}%</p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="rounded-lg border p-3">
                  <p className="text-sm font-medium mb-2">Booking Type Mix</p>
                  <div className="space-y-2">
                    {adminAdvancedAnalytics.bookingTypeBreakdown.slice(0, 4).map((row) => (
                      <div key={`type-${row.type}`}>
                        <div className="flex items-center justify-between text-xs mb-1">
                          <span className="capitalize">{row.type}</span>
                          <span>{formatNumber(row.count)} ({row.share.toFixed(1)}%)</span>
                        </div>
                        <div className="h-2 rounded bg-muted overflow-hidden">
                          <div className="h-full bg-primary" style={{ width: `${Math.min(100, row.share)}%` }} />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="rounded-lg border p-3">
                  <p className="text-sm font-medium mb-2">Paid Booking Method Mix</p>
                  <div className="space-y-2">
                    {adminAdvancedAnalytics.paymentMethodBreakdown.slice(0, 4).map((row) => (
                      <div key={`pm-${row.method}`}>
                        <div className="flex items-center justify-between text-xs mb-1">
                          <span className="capitalize">{row.method.replaceAll("_", " ")}</span>
                          <span>{formatNumber(row.count)} ({row.share.toFixed(1)}%)</span>
                        </div>
                        <div className="h-2 rounded bg-muted overflow-hidden">
                          <div className="h-full bg-emerald-500" style={{ width: `${Math.min(100, row.share)}%` }} />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="rounded-lg border p-3">
                  <p className="text-sm font-medium mb-2">Booking Region Mix</p>
                  {regionChartData.length > 0 ? (
                    <>
                      <div className="h-44">
                        <ResponsiveContainer width="100%" height="100%">
                          <PieChart>
                            <Pie
                              data={regionChartData}
                              dataKey="count"
                              nameKey="region"
                              cx="50%"
                              cy="50%"
                              innerRadius={42}
                              outerRadius={72}
                              strokeWidth={2}
                            >
                              {regionChartData.map((entry) => (
                                <Cell key={`region-pie-${entry.region}`} fill={entry.fill} />
                              ))}
                            </Pie>
                            <Tooltip
                              formatter={(value: number, _name, item) => {
                                const row = item?.payload as { region: string; share: number };
                                return [`${value} bookings (${row?.share?.toFixed(1) ?? "0.0"}%)`, row?.region ?? "Region"];
                              }}
                            />
                          </PieChart>
                        </ResponsiveContainer>
                      </div>
                      <div className="space-y-2 mt-2">
                        {regionChartData.map((row) => (
                          <div key={`region-${row.region}`} className="flex items-center justify-between text-xs">
                            <div className="flex items-center gap-2 min-w-0">
                              <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: row.fill }} />
                              <span className="truncate">{row.region}</span>
                            </div>
                            <span>{formatNumber(row.count)} ({row.share.toFixed(1)}%)</span>
                          </div>
                        ))}
                      </div>
                    </>
                  ) : (
                    <p className="text-xs text-muted-foreground">No region data yet.</p>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 mt-4">
                <div className="rounded-lg border p-3 bg-muted/10">
                  <p className="text-xs text-muted-foreground">Paid GMV (RWF)</p>
                  <p className="text-lg font-semibold text-foreground">{formatMoney(adminAdvancedAnalytics.paidRevenueRwf, "RWF")}</p>
                </div>
                <div className="rounded-lg border p-3 bg-muted/10">
                  <p className="text-xs text-muted-foreground">Realized GMV (confirmed/completed)</p>
                  <p className="text-lg font-semibold text-foreground">{formatMoney(adminAdvancedAnalytics.realizedRevenueRwf, "RWF")}</p>
                </div>
              </div>
            </Card>

            <Card className="p-4 mb-6">
              <h3 className="font-semibold mb-2 flex items-center gap-2">
                <Percent className="w-4 h-4" /> Calculation Formulas
              </h3>
              <div className="space-y-2 text-xs text-muted-foreground">
                <p className="font-medium text-foreground">Simple formula builder (per booking)</p>
                <p>
                  1) <span className="font-medium text-foreground">Base amount</span> = listing subtotal before discount.
                </p>
                <p>
                  2) <span className="font-medium text-foreground">Discounted base</span> = base amount - discount.
                </p>
                <p>
                  3) <span className="font-medium text-foreground">Guest fee</span> = discounted base x guest fee%.
                </p>
                <p>
                  4) <span className="font-medium text-foreground">Guest total</span> = discounted base + guest fee.
                </p>
                <p>
                  5) <span className="font-medium text-foreground">PawaPay fee</span> = guest total x 3.1%.
                </p>
                <p>
                  6) <span className="font-medium text-foreground">Host fee</span> = discounted base x host fee%.
                </p>
                <p>
                  7) <span className="font-medium text-foreground">Host earning only</span> = discounted base - host fee (platform fee excluded).
                </p>
                <p>
                  8) <span className="font-medium text-foreground">Platform earning</span> = guest fee + host fee.
                </p>
                <div className="rounded border bg-muted/20 p-2 space-y-1">
                  <p className="font-medium text-foreground">Worked example (10% discount + 3.1% PawaPay)</p>
                  <p>Gross bookings (pre-discount) = 100,000 RWF</p>
                  <p>Discount (10%) = 10,000 RWF</p>
                  <p>Discounted base = 90,000 RWF</p>
                  <p>Guest fee (10%) = 9,000 RWF</p>
                  <p>Guest total = 99,000 RWF</p>
                  <p>PawaPay fee (3.1%) = 3,069 RWF</p>
                  <p>Host fee (3%) = 2,700 RWF</p>
                  <p>Host earning = 87,300 RWF</p>
                  <p>Platform earning = 11,700 RWF</p>
                </div>
                <p>
                  Current rates: accommodation (guest {formatPercentLabel(accommodationGuestFeePercent)}, host {formatPercentLabel(accommodationHostFeePercent)}), tour (guest {formatPercentLabel(tourGuestFeePercent)}, host {formatPercentLabel(tourHostFeePercent)}), transport (guest {formatPercentLabel(transportGuestFeePercent)}, host {formatPercentLabel(transportHostFeePercent)}).
                </p>
              </div>
            </Card>

            <Card className="p-4 mb-6">
              <h3 className="font-semibold mb-2 flex items-center gap-2">
                <DollarSign className="w-4 h-4" /> Conversion Rates (to RWF)
              </h3>
              <p className="text-xs text-muted-foreground mb-3">
                Last updated: {adminFxRatesUpdatedAt ? new Date(adminFxRatesUpdatedAt).toLocaleString() : "Not available"}
              </p>
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2 text-xs">
                <div className="rounded border p-2 bg-muted/20">
                  <span className="text-muted-foreground">RWF</span>
                  <p className="font-semibold">1 RWF = 1 RWF</p>
                </div>
                {Object.entries(adminFxRates).map(([code, rate]) => (
                  <div key={code} className="rounded border p-2 bg-muted/20">
                    <span className="text-muted-foreground">{code}</span>
                    <p className="font-semibold">1 {code} = {formatMoney(rate, "RWF")}</p>
                  </div>
                ))}
              </div>
              <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                {Object.entries(adminFxRateInputs).map(([code, value]) => (
                  <div key={`fx-${code}`} className="rounded border p-2 bg-muted/10">
                    <p className="text-xs text-muted-foreground mb-1">1 {code} = ? RWF</p>
                    <Input
                      type="number"
                      min={0}
                      step="0.000001"
                      value={value}
                      onChange={(e) =>
                        setAdminFxRateInputs((prev) => ({
                          ...prev,
                          [code]: e.target.value,
                        }))
                      }
                      placeholder={`Rate for ${code}`}
                      title={`${code} -> RWF`}
                      disabled={adminFxRatesLoading || adminFxRatesSaving}
                    />
                  </div>
                ))}
              </div>
              <div className="mt-3 flex justify-end gap-2">
                <Button
                  variant="outline"
                  onClick={resetAdminFxRateInputs}
                  disabled={adminFxRatesLoading || adminFxRatesSaving}
                >
                  Reset to Defaults
                </Button>
                <Button onClick={saveAdminFxRates} disabled={adminFxRatesLoading || adminFxRatesSaving}>
                  {adminFxRatesSaving ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : null}
                  Save Conversion Rates
                </Button>
              </div>
            </Card>

            <Card className="p-4 mb-6">
              <h3 className="font-semibold mb-3 flex items-center gap-2">
                <Percent className="w-4 h-4" /> Accommodation Guest Fee
              </h3>
              <div className="flex flex-col sm:flex-row gap-2 sm:items-end">
                <div className="space-y-1">
                  <p className="text-sm text-muted-foreground">Guest service fee percent</p>
                  <Input
                    type="number"
                    min={0}
                    max={100}
                    step="0.1"
                    value={accommodationGuestFeeInput}
                    onChange={(e) => setAccommodationGuestFeeInput(e.target.value)}
                    className="w-40"
                  />
                </div>
                <Button onClick={saveAccommodationGuestFee} disabled={savingAccommodationGuestFee}>
                  {savingAccommodationGuestFee ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : null}
                  Save Fee
                </Button>
              </div>
            </Card>

            <div className="grid md:grid-cols-2 gap-6 mb-6">
              <Card className="p-4">
                <h3 className="font-semibold mb-4 flex items-center gap-2">
                  <Activity className="w-4 h-4" /> Platform Stats
                </h3>
                <div className="grid grid-cols-2 gap-3 text-sm">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Tours</span>
                    <span>{metrics?.tours_published ?? 0} / {metrics?.tours_total ?? 0}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Vehicles</span>
                    <span>{metrics?.transport_vehicles_published ?? 0} / {metrics?.transport_vehicles_total ?? 0}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Reviews</span>
                    <span>{metrics?.reviews_total ?? 0}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Cart Items</span>
                    <span>{metrics?.orders_total ?? 0}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Suspended</span>
                    <span className="text-destructive">{metrics?.users_suspended ?? 0}</span>
                  </div>
                </div>
              </Card>

              <Card className="p-4">
                <h3 className="font-semibold mb-4 flex items-center gap-2">
                  <UserPlus className="w-4 h-4" /> Pending Hosts ({pendingApps.length})
                </h3>
                {pendingApps.length === 0 ? (
                  <p className="text-sm text-muted-foreground">No pending applications</p>
                ) : (
                  <div className="space-y-2 max-h-48 overflow-y-auto">
                    {pendingApps.slice(0, 5).map((app) => (
                      <div key={app.id} className="flex items-center justify-between p-2 border rounded">
                        <div>
                          <p className="font-medium text-sm">{app.full_name || "No name"}</p>
                          <p className="text-xs text-muted-foreground">{app.hosting_location}</p>
                        </div>
                        <div className="flex gap-1">
                          <Button size="sm" onClick={() => approveApplication(app)}>
                            <CheckCircle className="w-3 h-3" />
                          </Button>
                          <Button size="sm" variant="outline" onClick={() => rejectApplication(app)}>
                            <XCircle className="w-3 h-3" />
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </Card>
            </div>

            <Card className="p-4 mb-6">
              <h3 className="font-semibold mb-2 flex items-center gap-2">
                <Wallet className="w-4 h-4" /> All Hosts Total Earnings
              </h3>
              {allHostsEarnings.length === 0 ? (
                <p className="text-sm text-muted-foreground">No host earnings found yet.</p>
              ) : (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader className="sticky top-0 z-10 bg-background">
                      <TableRow>
                        <TableHead>Host</TableHead>
                        <TableHead>Host ID</TableHead>
                        <TableHead className="text-right">Bookings</TableHead>
                        <TableHead className="text-right">Total Host Earnings</TableHead>
                        <TableHead className="text-right">Wallet Earnings</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {allHostsEarnings.map((host) => (
                        <TableRow key={host.hostId}>
                          <TableCell className="font-medium">{host.hostName}</TableCell>
                          <TableCell className="font-mono text-xs">{host.hostId}</TableCell>
                          <TableCell className="text-right">{host.bookings}</TableCell>
                          <TableCell className="text-right font-semibold text-emerald-700">
                            {formatMoney(host.hostEarningsRwf, "RWF")}
                          </TableCell>
                          <TableCell className="text-right font-semibold text-primary">
                            {formatMoney(host.walletEarningsRwf, "RWF")}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </Card>

            <Card className="p-4 mb-6">
              <h3 className="font-semibold mb-4 flex items-center gap-2">
                <Calendar className="w-4 h-4 text-primary" />
                Booking Status Shortcuts
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3">
                <button
                  type="button"
                  className="rounded-lg border p-4 text-left hover:bg-muted/40 transition-colors"
                  onClick={() => {
                    setBookingStatus("pending_payment");
                    setAdminTab("bookings");
                  }}
                >
                  <p className="text-xs text-muted-foreground">Pending payment</p>
                  <p className="text-2xl font-semibold text-amber-600">{pendingPaymentBookings}</p>
                  <p className="text-xs text-muted-foreground mt-1">Open bookings waiting for payment</p>
                </button>
                <button
                  type="button"
                  className="rounded-lg border p-4 text-left hover:bg-muted/40 transition-colors"
                  onClick={() => {
                    setBookingStatus("failed_payment");
                    setAdminTab("bookings");
                  }}
                >
                  <p className="text-xs text-muted-foreground">Failed payment</p>
                  <p className="text-2xl font-semibold text-destructive">{failedPaymentBookings}</p>
                  <p className="text-xs text-muted-foreground mt-1">Failed, cancelled, rejected, or expired payments</p>
                </button>
                <button
                  type="button"
                  className="rounded-lg border p-4 text-left hover:bg-muted/40 transition-colors"
                  onClick={() => {
                    setBookingStatus("not_booked");
                    setAdminTab("bookings");
                  }}
                >
                  <p className="text-xs text-muted-foreground">Not booked</p>
                  <p className="text-2xl font-semibold">{cancelledBookingsCount}</p>
                  <p className="text-xs text-muted-foreground mt-1">Cancelled bookings and orders</p>
                </button>
                <button
                  type="button"
                  className="rounded-lg border p-4 text-left hover:bg-muted/40 transition-colors"
                  onClick={() => {
                    setBookingStatus("booked");
                    setAdminTab("bookings");
                  }}
                >
                  <p className="text-xs text-muted-foreground">Booked</p>
                  <p className="text-2xl font-semibold text-emerald-700">{bookedBookingsCount}</p>
                  <p className="text-xs text-muted-foreground mt-1">Confirmed or completed bookings</p>
                </button>
              </div>
            </Card>

            {/* Pending Payments Section */}
            <Card className="p-4 mb-6">
              <h3 className="font-semibold mb-4 flex items-center gap-2">
                <DollarSign className="w-4 h-4 text-yellow-600" /> 
                Pending Payments ({pendingPaymentBookings})
              </h3>
              {pendingPaymentBookings === 0 ? (
                <p className="text-sm text-muted-foreground">No pending payments</p>
              ) : (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader className="sticky top-0 z-10 bg-background">
                      <TableRow>
                        <TableHead>Booking ID</TableHead>
                        <TableHead>Guest</TableHead>
                        <TableHead>Property</TableHead>
                        <TableHead>Amount</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead>Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {bookings.filter((b) => getBookingPaymentStatus(b) === 'pending').slice(0, 10).map((b) => (
                        <TableRow key={b.id}>
                          <TableCell className="font-mono text-xs">{b.id.slice(0, 8)}...</TableCell>
                          <TableCell className="text-sm">
                            {b.is_guest_booking ? b.guest_name || "Guest" : b.profiles?.full_name || b.guest_id?.slice(0, 8)}
                          </TableCell>
                          <TableCell className="text-sm">{b.properties?.title || "—"}</TableCell>
                          <TableCell className="font-medium">
                            {formatMoney(
                              toRwfAmount(
                                Number(b.total_price || b.checkout_requests?.total_amount || 0),
                                String(
                                  b.currency ||
                                    b.checkout_requests?.currency ||
                                    (b.booking_type === "property" && b.properties?.currency
                                      ? b.properties.currency
                                      : b.booking_type === "tour" && b.tour_packages?.currency
                                        ? b.tour_packages.currency
                                        : b.booking_type === "transport" && b.transport_vehicles?.currency
                                          ? b.transport_vehicles.currency
                                          : "RWF")
                                )
                              ),
                              "RWF"
                            )}
                          </TableCell>
                          <TableCell>
                            <div className="flex gap-1">
                              <StatusBadge status={b.status} />
                              <PaymentStatusBadge status={getBookingPaymentStatus(b) || null} />
                            </div>
                          </TableCell>
                          <TableCell>
                            <Button 
                              size="sm" 
                              variant="outline" 
                              onClick={async () => {
                                setSelectedBooking(b);
                                // If this is a bulk order, fetch all bookings with the same order_id
                                if (b.order_id) {
                                  // Fetch all bookings in this order
                                  const { data: orderItems } = await supabase
                                    .from("bookings")
                                    .select("*")
                                    .eq("order_id", b.order_id)
                                    .order("created_at", { ascending: false });
                                  
                                  if (orderItems && orderItems.length > 0) {
                                    // Fetch related details separately
                                    const propertyIds = [...new Set(orderItems.filter(item => item.property_id).map(item => item.property_id))];
                                    const tourIds = [...new Set(orderItems.filter(item => item.tour_id).map(item => item.tour_id))];
                                    const transportIds = [...new Set(orderItems.filter(item => item.transport_id).map(item => item.transport_id))];
                                    const hostIds = [...new Set(orderItems.filter(item => item.host_id).map(item => item.host_id))];
                                    
                                    const [properties, tours, vehicles, hosts] = await Promise.all([
                                      propertyIds.length > 0 
                                        ? supabase.from("properties").select("id, title, currency").in("id", propertyIds).then(r => r.data || [])
                                        : Promise.resolve([]),
                                      tourIds.length > 0
                                        ? supabase.from("tour_packages").select("id, title, currency").in("id", tourIds).then(r => r.data || [])
                                        : Promise.resolve([]),
                                      transportIds.length > 0
                                        ? supabase.from("transport_vehicles").select("id, title, vehicle_type, currency").in("id", transportIds).then(r => r.data || [])
                                        : Promise.resolve([]),
                                      hostIds.length > 0
                                        ? supabase.from("profiles").select("user_id, full_name").in("user_id", hostIds).then(r => r.data || [])
                                        : Promise.resolve([])
                                    ]);
                                    
                                    // Enrich order items with related data
                                    const enrichedItems = orderItems.map(item => {
                                      const enriched = { ...item };
                                      if (item.property_id) {
                                        enriched.properties = properties.find(p => p.id === item.property_id) || null;
                                      }
                                      if (item.tour_id) {
                                        enriched.tour_packages = tours.find(t => t.id === item.tour_id) || null;
                                      }
                                      if (item.transport_id) {
                                        enriched.transport_vehicles = vehicles.find(v => v.id === item.transport_id) || null;
                                      }
                                      if (item.host_id) {
                                        enriched.profiles = hosts.find(h => h.user_id === item.host_id) || null;
                                      }
                                      return enriched;
                                    });
                                    
                                    setOrderBookings(enrichedItems);
                                  } else {
                                    setOrderBookings([]);
                                  }
                                } else {
                                  setOrderBookings([]);
                                }
                                setBookingDetailsOpen(true);
                              }}
                            >
                              <Eye className="w-3 h-3 mr-1" />
                              View
                            </Button>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </Card>

            <div className="grid md:grid-cols-3 gap-4">
              <Card 
                className={`p-4 border-l-4 border-l-yellow-500 cursor-pointer hover:shadow-md transition-shadow ${(metrics?.tickets_open ?? 0) > 0 ? 'ring-2 ring-red-500 ring-opacity-50 animate-pulse' : ''}`}
                onClick={() => setAdminTab("support")}
              >
                <h4 className="font-medium flex items-center gap-2">
                  <MessageSquare className="w-4 h-4" /> Open Tickets
                  {(metrics?.tickets_open ?? 0) > 0 && (
                    <span className="ml-auto flex h-6 w-6 items-center justify-center rounded-full bg-red-500 text-xs font-bold text-white">
                      {(metrics?.tickets_open ?? 0) > 99 ? "99+" : formatNumber(metrics?.tickets_open ?? 0)}
                    </span>
                  )}
                </h4>
                <p className="text-2xl font-bold">{formatNumber(metrics?.tickets_open ?? 0)}</p>
                {(metrics?.tickets_open ?? 0) > 0 && (
                  <p className="text-xs text-red-600 mt-1">⚠️ Needs attention - Click to view</p>
                )}
              </Card>
              <Card className="p-4 border-l-4 border-l-red-500">
                <h4 className="font-medium flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4" /> Open Incidents
                </h4>
                <p className="text-2xl font-bold">{formatNumber(metrics?.incidents_open ?? 0)}</p>
              </Card>
              <Card className="p-4 border-l-4 border-l-gray-500">
                <h4 className="font-medium flex items-center gap-2">
                  <Ban className="w-4 h-4" /> Blacklisted
                </h4>
                <p className="text-2xl font-bold">{formatNumber(metrics?.blacklist_count ?? 0)}</p>
              </Card>
            </div>
          </TabsContent>

          {/* ADS TAB */}
          <TabsContent value="ads">
            <div className="grid lg:grid-cols-2 gap-6">
        <Card className="p-6">
                <h2 className="text-lg font-semibold mb-1">Header Ad Strip</h2>
                <p className="text-sm text-muted-foreground mb-4">
                  These banners rotate above the header every 5 seconds.
                </p>

                <div className="space-y-3">
                  <div>
                    <label className="text-sm font-medium">Message *</label>
                    <Input
                      value={newBanner.message}
                      onChange={(e) => setNewBanner((b) => ({ ...b, message: e.target.value }))}
                      placeholder="e.g., New: 10% off weekly stays"
                      className="mt-1"
                    />
            </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="text-sm font-medium">CTA Label</label>
                      <Input
                        value={newBanner.cta_label ?? ""}
                        onChange={(e) => setNewBanner((b) => ({ ...b, cta_label: e.target.value || null }))}
                        placeholder="e.g., Learn more"
                        className="mt-1"
                      />
                    </div>
                    <div>
                      <label className="text-sm font-medium">CTA URL</label>
                      <Input
                        value={newBanner.cta_url ?? ""}
                        onChange={(e) => setNewBanner((b) => ({ ...b, cta_url: e.target.value || null }))}
                        placeholder="https://..."
                        className="mt-1"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-3">
                    <div>
                      <label className="text-sm font-medium">Sort</label>
                      <Input
                        type="number"
                        value={newBanner.sort_order}
                        onChange={(e) => setNewBanner((b) => ({ ...b, sort_order: Number(e.target.value) }))}
                        className="mt-1"
                      />
                    </div>
                    <div>
                      <label className="text-sm font-medium">Background</label>
                      <Input
                        value={newBanner.bg_color ?? ""}
                        onChange={(e) => setNewBanner((b) => ({ ...b, bg_color: e.target.value || null }))}
                        placeholder="rgba(...) or #fff"
                        className="mt-1"
                      />
                    </div>
                    <div>
                      <label className="text-sm font-medium">Text</label>
                      <Input
                        value={newBanner.text_color ?? ""}
                        onChange={(e) => setNewBanner((b) => ({ ...b, text_color: e.target.value || null }))}
                        placeholder="#111"
                        className="mt-1"
                      />
                    </div>
                  </div>

                  <div className="flex items-center justify-between border rounded-lg p-3">
                    <div>
                      <p className="text-sm font-medium">Active</p>
                      <p className="text-xs text-muted-foreground">Only active banners show publicly</p>
                    </div>
                    <Select
                      value={newBanner.is_active ? "active" : "inactive"}
                      onValueChange={(v) => setNewBanner((b) => ({ ...b, is_active: v === "active" }))}
                    >
                      <SelectTrigger className="w-40"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="active">Active</SelectItem>
                        <SelectItem value="inactive">Inactive</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="flex justify-end gap-2 pt-2">
                    <Button variant="outline" size="sm" onClick={() => refetchAdBanners()}>
                      <RefreshCw className="w-4 h-4 mr-2" /> Refresh
                    </Button>
                    <Button size="sm" onClick={() => upsertBanner(newBanner)}>
                      <CheckCircle className="w-4 h-4 mr-2" /> Add Banner
                    </Button>
                  </div>
                </div>
              </Card>

              <Card className="p-6">
                <div className="flex items-center justify-between mb-4">
                  <h2 className="text-lg font-semibold">Existing Banners</h2>
                  <Badge variant="outline">{adBanners.length}</Badge>
                </div>

            <div className="space-y-3">
                  {adBanners.map((b) => (
                    <div key={b.id} className="border rounded-xl p-4 space-y-3">
                      {(() => {
                        const draft = { ...b, ...(bannerEdits[b.id] ?? {}) } as AdBannerRow;
                        const hasEdits = Boolean(bannerEdits[b.id]);
                        return (
                          <div className="space-y-3">
                            <div className="flex items-start justify-between gap-3">
                              <div className="flex-1">
                                <Input
                                  value={draft.message}
                                  onChange={(e) =>
                                    setBannerEdits((prev) => ({
                                      ...prev,
                                      [b.id]: { ...(prev[b.id] ?? {}), message: e.target.value },
                                    }))
                                  }
                                />
                              </div>
                              <div className="flex gap-2">
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => upsertBanner({ ...b, is_active: !b.is_active })}
                                  title={b.is_active ? "Deactivate" : "Activate"}
                                >
                                  {b.is_active ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                                </Button>
                                <Button
                                  size="sm"
                                  variant="outline"
                                  disabled={!hasEdits}
                                  onClick={() => upsertBanner(draft)}
                                  title="Save changes"
                                >
                                  <CheckCircle className="w-4 h-4" />
                                </Button>
                                <Button
                                  size="sm"
                                  variant="outline"
                                  disabled={!hasEdits}
                                  onClick={() =>
                                    setBannerEdits((prev) => {
                                      const next = { ...prev };
                                      delete next[b.id];
                                      return next;
                                    })
                                  }
                                  title="Discard changes"
                                >
                                  <XCircle className="w-4 h-4" />
                                </Button>
                                <Button size="sm" variant="destructive" onClick={() => deleteBanner(b.id)}>
                                  <Trash2 className="w-4 h-4" />
                                </Button>
                              </div>
                            </div>

                            <div className="grid grid-cols-2 gap-3">
                              <Input
                                value={draft.cta_label ?? ""}
                                onChange={(e) =>
                                  setBannerEdits((prev) => ({
                                    ...prev,
                                    [b.id]: { ...(prev[b.id] ?? {}), cta_label: e.target.value || null },
                                  }))
                                }
                                placeholder="CTA label"
                              />
                              <Input
                                value={draft.cta_url ?? ""}
                                onChange={(e) =>
                                  setBannerEdits((prev) => ({
                                    ...prev,
                                    [b.id]: { ...(prev[b.id] ?? {}), cta_url: e.target.value || null },
                                  }))
                                }
                                placeholder="CTA url"
                              />
                            </div>

                            <div className="grid grid-cols-3 gap-3">
                              <Input
                                type="number"
                                value={draft.sort_order ?? 0}
                                onChange={(e) =>
                                  setBannerEdits((prev) => ({
                                    ...prev,
                                    [b.id]: { ...(prev[b.id] ?? {}), sort_order: Number(e.target.value) },
                                  }))
                                }
                                placeholder="Sort"
                              />
                              <Input
                                value={draft.bg_color ?? ""}
                                onChange={(e) =>
                                  setBannerEdits((prev) => ({
                                    ...prev,
                                    [b.id]: { ...(prev[b.id] ?? {}), bg_color: e.target.value || null },
                                  }))
                                }
                                placeholder="Background"
                              />
                              <Input
                                value={draft.text_color ?? ""}
                                onChange={(e) =>
                                  setBannerEdits((prev) => ({
                                    ...prev,
                                    [b.id]: { ...(prev[b.id] ?? {}), text_color: e.target.value || null },
                                  }))
                                }
                                placeholder="Text"
                              />
                            </div>

                            <div
                              className="rounded-lg px-3 py-2 text-sm flex items-center justify-between gap-2"
                              style={{
                                backgroundColor: draft.bg_color || "rgba(239, 68, 68, 0.08)",
                                color: draft.text_color || "inherit",
                              }}
                            >
                              <span className="font-medium">{draft.message}</span>
                              {draft.cta_label && draft.cta_url && (
                                <span className="underline underline-offset-4 font-semibold">{draft.cta_label}</span>
                              )}
                            </div>
                          </div>
                        );
                      })()}
                    </div>
                  ))}

                  {adBanners.length === 0 && (
                    <div className="text-center text-muted-foreground py-10">
                      No banners yet. Add one on the left.
                    </div>
                  )}
                </div>
              </Card>
            </div>
          </TabsContent>

          {/* HOSTS TAB */}
          <TabsContent value="host-applications">
            <Card className="p-6">
              <div className="flex items-center justify-between mb-6">
                <div>
                  <h2 className="text-lg font-semibold">Hosts</h2>
                  <p className="text-sm text-muted-foreground">
                    Review and manage host profiles and documents
                  </p>
                </div>
                <Button variant="outline" size="sm" onClick={() => refetchApplications()}>
                  <RefreshCw className="w-4 h-4 mr-2" />
                  Refresh
                </Button>
              </div>

              {applications.length === 0 ? (
                <div className="text-center py-12">
                  <UserPlus className="w-12 h-12 mx-auto mb-4 text-muted-foreground" />
                  <p className="text-muted-foreground">No hosts yet</p>
                </div>
              ) : (
                <div className="space-y-6">
                  {/* Pending Applications */}
                  {applications.filter(a => a.status === 'pending').length > 0 && (
                    <div>
                      <h3 className="text-md font-semibold mb-3 flex items-center gap-2">
                        <AlertTriangle className="w-4 h-4 text-yellow-600" />
                        Pending Review ({applications.filter(a => a.status === 'pending').length})
                      </h3>
                      <div className="space-y-4">
                        {applications.filter(a => a.status === 'pending').map((app: any) => (
                          <Card key={app.id} className="p-5 border-l-4 border-l-yellow-500">
                            <div className="grid lg:grid-cols-2 gap-6">
                              {/* Left: Application Info */}
                              <div className="space-y-4">
                                <div>
                                  <h4 className="font-semibold text-lg mb-2">{app.full_name || 'No name'}</h4>
                                  <div className="space-y-1 text-sm">
                                    <p><span className="text-muted-foreground">Phone:</span> {app.phone || '—'}</p>
                                    <p><span className="text-muted-foreground">Type:</span> {app.applicant_type || 'individual'}</p>
                                    {app.business_name && (
                                      <p><span className="text-muted-foreground">Business:</span> {app.business_name}</p>
                                    )}
                                    {app.business_tin && (
                                      <p><span className="text-muted-foreground">TIN:</span> {app.business_tin}</p>
                                    )}
                                    {app.national_id_number && (
                                      <p><span className="text-muted-foreground">National ID:</span> {app.national_id_number}</p>
                                    )}
                                    <p><span className="text-muted-foreground">Location:</span> {app.hosting_location || '—'}</p>
                                    <p className="text-xs text-muted-foreground mt-2">
                                      Applied: {new Date(app.created_at).toLocaleString()}
                                    </p>
                                  </div>
                                </div>

                                {app.about && (
                                  <div>
                                    <label className="text-sm font-medium text-muted-foreground">About</label>
                                    <p className="text-sm mt-1">{app.about}</p>
                                  </div>
                                )}
                              </div>

                              {/* Right: Documents */}
                              <div className="space-y-4">
                                <div>
                                  <label className="text-sm font-medium mb-2 block">National ID Photo</label>
                                  {app.national_id_photo_url ? (
                                    <div>
                                      <div 
                                        onClick={() => setViewingDocument({ url: app.national_id_photo_url, title: `National ID - ${app.full_name}` })}
                                        className="block border rounded-lg overflow-hidden hover:ring-2 ring-primary cursor-pointer transition-all"
                                      >
                                        <img 
                                          src={app.national_id_photo_url} 
                                          alt="National ID" 
                                          className="w-full h-48 object-cover"
                                        />
                                        <div className="bg-muted p-2 text-center text-xs flex items-center justify-center gap-2">
                                          <Eye className="w-3 h-3" />
                                          Click to view full size
                                        </div>
                                      </div>
                                      <Button
                                        size="sm"
                                        variant="outline"
                                        className="w-full mt-2"
                                        onClick={() => window.open(app.national_id_photo_url, '_blank')}
                                      >
                                        <Download className="w-3 h-3 mr-2" />
                                        Download
                                      </Button>
                                    </div>
                                  ) : (
                                    <div className="border rounded-lg p-8 text-center text-muted-foreground">
                                      <ImageIcon className="w-8 h-8 mx-auto mb-2" />
                                      <p className="text-sm">No ID photo uploaded</p>
                                    </div>
                                  )}
                                </div>

                                <div>
                                  <label className="text-sm font-medium mb-2 block">Selfie Photo</label>
                                  {app.selfie_photo_url ? (
                                    <div>
                                      <div 
                                        onClick={() => setViewingDocument({ url: app.selfie_photo_url, title: `Selfie - ${app.full_name}` })}
                                        className="block border rounded-lg overflow-hidden hover:ring-2 ring-primary cursor-pointer transition-all"
                                      >
                                        <img 
                                          src={app.selfie_photo_url} 
                                          alt="Selfie" 
                                          className="w-full h-48 object-cover"
                                        />
                                        <div className="bg-muted p-2 text-center text-xs flex items-center justify-center gap-2">
                                          <Eye className="w-3 h-3" />
                                          Click to view full size
                                        </div>
                                      </div>
                                      <Button
                                        size="sm"
                                        variant="outline"
                                        className="w-full mt-2"
                                        onClick={() => window.open(app.selfie_photo_url, '_blank')}
                                      >
                                        <Download className="w-3 h-3 mr-2" />
                                        Download
                                      </Button>
                                    </div>
                                  ) : (
                                    <div className="border rounded-lg p-8 text-center text-muted-foreground">
                                      <ImageIcon className="w-8 h-8 mx-auto mb-2" />
                                      <p className="text-sm">No selfie uploaded</p>
                                    </div>
                                  )}
                                </div>

                                {/* ID/Selfie Verification Warning */}
                                {app.national_id_photo_url && app.selfie_photo_url && (
                                  <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-3">
                                    <div className="flex items-start gap-2">
                                      <AlertCircle className="w-4 h-4 text-yellow-600 mt-0.5 flex-shrink-0" />
                                      <div className="flex-1">
                                        <p className="text-sm font-medium text-yellow-800">Verify Identity Match</p>
                                        <p className="text-xs text-yellow-700 mt-1">
                                          Compare the National ID photo with the selfie photo to confirm they match the same person.
                                        </p>
                                      </div>
                                    </div>
                                  </div>
                                )}

                                {/* Review Actions */}
                                <div className="space-y-2 pt-2">
                                  <div className="flex gap-2">
                                  <Button 
                                    size="sm" 
                                    className="flex-1 bg-green-600 hover:bg-green-700"
                                    onClick={async () => {
                                      try {
                                        const { error } = await supabase.rpc('approve_host_application', {
                                          application_id: app.id,
                                          note: null,
                                        } as any);

                                        if (error) throw error;

                                        toast({ title: 'Application Approved', description: 'Host role has been granted and listings published.' });
                                        refetchApplications();
                                      } catch (e) {
                                        logError('admin.approve_host', e);
                                        toast({ variant: 'destructive', title: 'Failed to approve', description: uiErrorMessage(e) });
                                      }
                                    }}
                                  >
                                    <CheckCircle className="w-4 h-4 mr-2" />
                                    Approve
                                  </Button>
                                  <Button 
                                    size="sm" 
                                    variant="outline"
                                    className="flex-1"
                                    onClick={async () => {
                                      try {
                                        const { error } = await supabase
                                          .from('host_applications')
                                          .update({ status: 'rejected' })
                                          .eq('id', app.id);
                                        
                                        if (error) throw error;
                                        toast({ title: 'Application Rejected' });
                                        refetchApplications();
                                      } catch (e) {
                                        logError('admin.reject_host', e);
                                        toast({ variant: 'destructive', title: 'Failed to reject', description: uiErrorMessage(e) });
                                      }
                                    }}
                                  >
                                    <XCircle className="w-4 h-4 mr-2" />
                                    Reject
                                  </Button>
                                  </div>

                                  {/* Contact & Suspend Workflow for ID Mismatch */}
                                  {app.national_id_photo_url && app.selfie_photo_url && (
                                    <div className="border-t pt-2 space-y-2">
                                      <p className="text-xs font-medium text-muted-foreground">If ID & Selfie don't match:</p>
                                      <div className="flex gap-2">
                                        {!contactedHosts.has(app.id) ? (
                                          <Button
                                            size="sm"
                                            variant="outline"
                                            className="flex-1 border-blue-200 text-blue-700 hover:bg-blue-50"
                                            onClick={() => {
                                              setContactedHosts(prev => new Set([...prev, app.id]));
                                              toast({ 
                                                title: 'Marked as Contacted', 
                                                description: `Contact ${app.full_name} (${app.phone}) to verify their identity before taking action.` 
                                              });
                                            }}
                                          >
                                            <Mail className="w-3 h-3 mr-2" />
                                            1. Contact Host First
                                          </Button>
                                        ) : (
                                          <>
                                            <Button
                                              size="sm"
                                              variant="outline"
                                              className="border-green-200 text-green-700"
                                              onClick={() => {
                                                setContactedHosts(prev => {
                                                  const newSet = new Set(prev);
                                                  newSet.delete(app.id);
                                                  return newSet;
                                                });
                                                toast({ title: 'Cleared contact status' });
                                              }}
                                            >
                                              <CheckCircle className="w-3 h-3 mr-2" />
                                              Contacted ✓
                                            </Button>
                                            <Button
                                              size="sm"
                                              variant="destructive"
                                              className="flex-1"
                                              onClick={() => setSuspendingHost(app.id)}
                                            >
                                              <UserX className="w-3 h-3 mr-2" />
                                              2. Suspend & Reject
                                            </Button>
                                          </>
                                        )}
                                      </div>
                                    </div>
                                  )}
                                </div>
                              </div>
                            </div>
                          </Card>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* All Hosts Table */}
                  <div>
                    <h3 className="text-md font-semibold mb-3">All Hosts</h3>
                    <div className="overflow-x-auto">
                      <Table>
                        <TableHeader className="sticky top-0 z-10 bg-background">
                          <TableRow>
                            <TableHead>Host</TableHead>
                            <TableHead>Phone</TableHead>
                            <TableHead>Type</TableHead>
                            <TableHead>Status</TableHead>
                            <TableHead className="text-right">Wallet Earnings</TableHead>
                            <TableHead>Documents</TableHead>
                            <TableHead>Applied</TableHead>
                            <TableHead>Actions</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {applications.map((app: any) => {
                            const walletEarnings =
                              walletEarningsByHostId.get(normalizeHostId(app.user_id)) ||
                              walletEarningsByHostId.get(String(app.user_id || "").trim()) ||
                              0;

                            return (
                            <TableRow key={app.id} className={app.suspended ? 'bg-red-50' : ''}>
                              <TableCell>
                                <div>
                                  <p className="font-medium">{app.full_name || '—'}</p>
                                  {app.business_name && (
                                    <p className="text-xs text-muted-foreground">{app.business_name}</p>
                                  )}
                                  {app.profiles?.email && (
                                    <p className="text-xs text-muted-foreground">{app.profiles.email}</p>
                                  )}
                                </div>
                              </TableCell>
                              <TableCell className="text-sm">{app.phone || '—'}</TableCell>
                              <TableCell>
                                <Badge variant="outline">{app.applicant_type || 'individual'}</Badge>
                              </TableCell>
                              <TableCell>
                                <div className="flex flex-col gap-1">
                                  {/* Show pending if approved but profile not complete */}
                                  {app.status === 'approved' && !app.profile_complete ? (
                                    <Badge className={statusColors['pending'] || 'bg-yellow-100'}>
                                      pending
                                    </Badge>
                                  ) : (
                                    <Badge className={statusColors[app.status] || 'bg-gray-100'}>
                                      {app.status}
                                    </Badge>
                                  )}
                                  {app.suspended && (
                                    <Badge variant="destructive" className="text-xs">
                                      🚫 Suspended
                                    </Badge>
                                  )}
                                  {app.status === 'approved' && !app.profile_complete && (
                                    <Badge variant="outline" className="text-xs text-amber-600 border-amber-400">
                                      Profile Incomplete
                                    </Badge>
                                  )}
                                </div>
                              </TableCell>
                              <TableCell className={`text-right font-semibold ${walletEarnings > 0 ? "text-emerald-700" : "text-muted-foreground"}`}>
                                {formatMoney(walletEarnings, "RWF")}
                              </TableCell>
                              <TableCell className="text-sm">
                                <div className="flex gap-1 flex-wrap">
                                  {app.national_id_photo_url ? (
                                    <Badge variant="outline" className="text-green-600">ID ✓</Badge>
                                  ) : (
                                    <Badge variant="outline" className="text-gray-400">No ID</Badge>
                                  )}
                                  {app.selfie_photo_url ? (
                                    <Badge variant="outline" className="text-green-600">Selfie ✓</Badge>
                                  ) : (
                                    <Badge variant="outline" className="text-gray-400">No Selfie</Badge>
                                  )}
                                  {app.tour_license_url && (
                                    <Badge variant="outline" className="text-blue-600">License ✓</Badge>
                                  )}
                                  {app.rdb_certificate_url && (
                                    <Badge variant="outline" className="text-purple-600">RDB ✓</Badge>
                                  )}
                                </div>
                              </TableCell>
                              <TableCell className="text-sm text-muted-foreground">
                                {new Date(app.created_at).toLocaleDateString()}
                              </TableCell>
                              <TableCell>
                                <div className="flex gap-1">
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    onClick={() => {
                                      setSelectedApplication(app);
                                      setApplicationDetailsOpen(true);
                                    }}
                                  >
                                    <Eye className="w-3 h-3 mr-1" />
                                    Details
                                  </Button>
                                  {app.national_id_photo_url && (
                                    <Button
                                      size="sm"
                                      variant="outline"
                                      onClick={() => setViewingDocument({ 
                                        url: app.national_id_photo_url, 
                                        title: `National ID - ${app.full_name}` 
                                      })}
                                    >
                                      <Eye className="w-3 h-3 mr-1" />
                                      ID
                                    </Button>
                                  )}
                                  {app.selfie_photo_url && (
                                    <Button
                                      size="sm"
                                      variant="outline"
                                      onClick={() => setViewingDocument({ 
                                        url: app.selfie_photo_url, 
                                        title: `Selfie - ${app.full_name}` 
                                      })}
                                    >
                                      <Eye className="w-3 h-3 mr-1" />
                                      Selfie
                                    </Button>
                                  )}
                                  {/* Suspend/Unsuspend button for approved hosts */}
                                  {app.status === 'approved' && !app.suspended && (
                                    <Button
                                      size="sm"
                                      variant="outline"
                                      className="text-destructive border-destructive hover:bg-destructive/10"
                                      onClick={() => suspendUser(app.user_id)}
                                      title="Suspend this host"
                                    >
                                      <Ban className="w-3 h-3 mr-1" />
                                      Suspend
                                    </Button>
                                  )}
                                  {app.suspended && (
                                    <Button
                                      size="sm"
                                      variant="outline"
                                      className="text-green-600 border-green-600 hover:bg-green-50"
                                      onClick={() => unsuspendUser(app.user_id)}
                                      title="Unsuspend this host"
                                    >
                                      <CheckCircle className="w-3 h-3 mr-1" />
                                      Unsuspend
                                    </Button>
                                  )}
                                </div>
                              </TableCell>
                            </TableRow>
                            );
                          })}
                        </TableBody>
                      </Table>
                    </div>
                  </div>
                </div>
              )}
            </Card>
          </TabsContent>

          {/* USERS TAB */}
          <TabsContent value="users">
            <Card className="p-6">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 mb-4">
                <h2 className="text-lg font-semibold">User & Host Management</h2>
                <div className="relative flex-1 md:max-w-sm">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                  <Input
                    value={userSearch}
                    onChange={(e) => setUserSearch(e.target.value)}
                    placeholder="Search users..."
                    className="pl-9"
                  />
                </div>
              </div>

              <div className="overflow-x-auto">
                <Table>
                  <TableHeader className="sticky top-0 z-10 bg-background">
                    <TableRow>
                      <TableHead>User</TableHead>
                      <TableHead>Email</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Roles</TableHead>
                      <TableHead>Joined</TableHead>
                      <TableHead>Assign Role</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {adminUsers.map((u) => {
                      const roles = rolesByUserId.get(u.user_id) ?? [];
                      return (
                        <TableRow key={u.user_id}>
                          <TableCell>
                            <div>
                              <p className="font-medium">{u.full_name || "—"}</p>
                              <p className="text-xs text-muted-foreground">{u.phone || "No phone"}</p>
                            </div>
                          </TableCell>
                          <TableCell className="text-sm">{u.email}</TableCell>
                          <TableCell>
                            {u.is_suspended ? (
                              <Badge variant="destructive">Suspended</Badge>
                            ) : u.is_verified ? (
                              <Badge variant="outline" className="text-green-600">Verified</Badge>
                            ) : (
                              <Badge variant="outline">Active</Badge>
                            )}
                          </TableCell>
                          <TableCell>
                            <div className="flex flex-wrap gap-1">
                              {roles.length === 0 && <span className="text-xs text-muted-foreground">No roles</span>}
                              {roles.map((r) => (
                                <Badge
                                  key={r}
                                  variant={r === "admin" ? "default" : "secondary"}
                                  className="cursor-pointer hover:bg-destructive hover:text-destructive-foreground"
                                  onClick={() => removeRole(u.user_id, r)}
                                  title="Click to remove"
                                >
                                  {r} ×
                                </Badge>
                              ))}
                            </div>
                          </TableCell>
                          <TableCell className="text-sm text-muted-foreground">
                            {new Date(u.created_at).toLocaleDateString()}
                          </TableCell>
                          <TableCell>
                            <div className="flex gap-1">
                              <Select
                                value={roleToAdd[u.user_id] || ""}
                                onValueChange={(v) => setRoleToAdd((prev) => ({ ...prev, [u.user_id]: v }))}
                              >
                                <SelectTrigger className="w-24 h-8">
                                  <SelectValue placeholder="Role" />
                                </SelectTrigger>
                                <SelectContent>
                                  <SelectItem value="host">Host</SelectItem>
                                  <SelectItem value="financial_staff">Financial Staff</SelectItem>
                                  <SelectItem value="operations_staff">Operations Staff</SelectItem>
                                  <SelectItem value="customer_support">Customer Support</SelectItem>
                                  <SelectItem value="certificate_override">Certificate Override</SelectItem>
                                  <SelectItem value="admin">Admin</SelectItem>
                                </SelectContent>
                              </Select>
                              <Button
                                size="sm"
                                onClick={() => handleAddRole(u.user_id)}
                                disabled={!roleToAdd[u.user_id]}
                              >
                                Add
                              </Button>
                            </div>
                          </TableCell>
                          <TableCell>
                            <div className="flex justify-end gap-1">
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => {
                                  setSelectedUser(u);
                                  setUserDetailsOpen(true);
                                }}
                              >
                                <Eye className="w-3 h-3" />
                              </Button>
                              {u.is_suspended ? (
                                <Button size="sm" variant="outline" onClick={() => unsuspendUser(u.user_id)}>
                                  Activate
                                </Button>
                              ) : (
                                <Button size="sm" variant="destructive" onClick={() => suspendUser(u.user_id)}>
                                  <Ban className="w-3 h-3" />
                                </Button>
                              )}
                            </div>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
            </Card>
          </TabsContent>

          <TabsContent value="user-data">
            <Card className="p-6">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 mb-4">
                <h2 className="text-lg font-semibold">User Data Collection</h2>
                <div className="flex flex-col sm:flex-row gap-2 w-full md:w-auto">
                  <Input
                    value={userDataSearch}
                    onChange={(e) => setUserDataSearch(e.target.value)}
                    placeholder="Search user name, email, ID"
                    className="w-full sm:w-72"
                  />
                  <div className="flex gap-1">
                    <Button
                      size="sm"
                      variant={userDataFilter === "all" ? "default" : "outline"}
                      onClick={() => setUserDataFilter("all")}
                    >
                      All
                    </Button>
                    <Button
                      size="sm"
                      variant={userDataFilter === "collected" ? "default" : "outline"}
                      onClick={() => setUserDataFilter("collected")}
                    >
                      Collected
                    </Button>
                    <Button
                      size="sm"
                      variant={userDataFilter === "missing" ? "default" : "outline"}
                      onClick={() => setUserDataFilter("missing")}
                    >
                      Missing
                    </Button>
                  </div>
                  <div className="flex gap-1">
                    <Button
                      size="sm"
                      variant={userDataScope === "all" ? "default" : "outline"}
                      onClick={() => setUserDataScope("all")}
                    >
                      All Users
                    </Button>
                    <Button
                      size="sm"
                      variant={userDataScope === "users" ? "default" : "outline"}
                      onClick={() => setUserDataScope("users")}
                    >
                      Users
                    </Button>
                    <Button
                      size="sm"
                      variant={userDataScope === "hosts" ? "default" : "outline"}
                      onClick={() => setUserDataScope("hosts")}
                    >
                      Hosts
                    </Button>
                  </div>
                  <div className="flex gap-1">
                    <Button size="sm" variant="outline" onClick={exportAllUserDataCsv}>
                      <Download className="w-3 h-3 mr-1" />
                      Export CSV
                    </Button>
                    <Button size="sm" variant="outline" onClick={exportAllUserDataJson}>
                      <Download className="w-3 h-3 mr-1" />
                      Export JSON
                    </Button>
                  </div>
                </div>
              </div>

              <div className="overflow-x-auto">
                <div className="flex flex-wrap items-center gap-2 mb-3">
                  <Badge
                    variant="secondary"
                    className="cursor-pointer"
                    onClick={() => {
                      setUserDataScope("all");
                      setUserDataFilter("all");
                    }}
                  >
                    Total: {userDataStats.total}
                  </Badge>
                  <Badge
                    variant={userDataScope === "users" ? "default" : "outline"}
                    className="cursor-pointer"
                    onClick={() => setUserDataScope("users")}
                  >
                    Users: {userDataStats.users}
                  </Badge>
                  <Badge
                    variant={userDataScope === "hosts" ? "default" : "outline"}
                    className="cursor-pointer"
                    onClick={() => setUserDataScope("hosts")}
                  >
                    Hosts: {userDataStats.hosts}
                  </Badge>
                  <Badge
                    className="cursor-pointer bg-green-100 text-green-800"
                    onClick={() => setUserDataFilter("collected")}
                  >
                    Collected: {userDataStats.collected}
                  </Badge>
                  <Badge
                    variant="destructive"
                    className="cursor-pointer"
                    onClick={() => setUserDataFilter("missing")}
                  >
                    Missing: {userDataStats.missing}
                  </Badge>
                </div>
                <Table>
                  <TableHeader className="sticky top-0 z-10 bg-background">
                    <TableRow>
                      <TableHead>User</TableHead>
                      <TableHead>Type</TableHead>
                      <TableHead>Profile Pic</TableHead>
                      <TableHead>ID</TableHead>
                      <TableHead>Selfie</TableHead>
                      <TableHead>Tour License</TableHead>
                      <TableHead>RDB Cert</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {userDataRows.map((row) => (
                      <TableRow key={row.user_id}>
                        <TableCell>
                          <div>
                            <p className="font-medium">{row.full_name}</p>
                            <p className="text-xs text-muted-foreground">{row.email}</p>
                            <p className="text-xs font-mono text-muted-foreground">{row.user_id.slice(0, 8)}...</p>
                          </div>
                        </TableCell>
                        <TableCell>
                          <Badge variant={row.user_type === "host" ? "default" : "outline"} className="capitalize">
                            {row.user_type}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          {row.avatar_url ? <CheckCircle className="w-4 h-4 text-green-600" /> : <XCircle className="w-4 h-4 text-destructive" />}
                        </TableCell>
                        <TableCell>
                          {row.national_id_photo_url ? <CheckCircle className="w-4 h-4 text-green-600" /> : <XCircle className="w-4 h-4 text-destructive" />}
                        </TableCell>
                        <TableCell>
                          {row.selfie_photo_url ? <CheckCircle className="w-4 h-4 text-green-600" /> : <XCircle className="w-4 h-4 text-destructive" />}
                        </TableCell>
                        <TableCell>
                          {row.tour_license_url ? <CheckCircle className="w-4 h-4 text-green-600" /> : <XCircle className="w-4 h-4 text-destructive" />}
                        </TableCell>
                        <TableCell>
                          {row.rdb_certificate_url ? <CheckCircle className="w-4 h-4 text-green-600" /> : <XCircle className="w-4 h-4 text-destructive" />}
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            {row.is_collected ? <CheckCircle className="w-4 h-4 text-green-600" /> : <XCircle className="w-4 h-4 text-destructive" />}
                            <span className="text-sm">{row.is_collected ? "Collected" : "Missing"}</span>
                            <Badge variant="outline" className="text-xs">{row.collected_count}/5</Badge>
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="flex justify-end">
                            <Button size="sm" variant="outline" onClick={() => downloadUserDataBundle(row)}>
                              <Download className="w-3 h-3 mr-1" />
                              Download
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                    {userDataRows.length === 0 && (
                      <TableRow>
                        <TableCell colSpan={9} className="text-center text-muted-foreground py-8">
                          No users found for this filter.
                        </TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
              </div>
            </Card>
          </TabsContent>

          {/* ACCOMMODATIONS TAB */}
          <TabsContent value="accommodations">
            <Card className="p-6">
              <h2 className="text-lg font-semibold mb-4">Accommodation Management</h2>
              {/* {propertiesLoading ? (
                <div className="flex items-center justify-center py-8">
                  <div className="flex items-center gap-2">
                    <div className="w-6 h-6 border-2 border-primary border-t-transparent rounded-full animate-spin" />
                    <span className="text-muted-foreground">Loading properties...</span>
                  </div>
                </div>
              ) : */ (
                <div className="overflow-x-auto">
                <Table>
                  <TableHeader className="sticky top-0 z-10 bg-background">
                    <TableRow>
                      <TableHead className="w-16">Image</TableHead>
                      <TableHead>Property</TableHead>
                      <TableHead>Host</TableHead>
                      <TableHead>Location</TableHead>
                      <TableHead>Price</TableHead>
                      <TableHead>Rating</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {properties.map((p) => (
                      <TableRow key={p.id}>
                        <TableCell>
                          <Thumb src={p.images?.[0]} alt={p.title} />
                        </TableCell>
                        <TableCell className="font-medium">{p.title}</TableCell>
                        <TableCell>
                          {(() => {
                            const host = p.host_id ? adminUserById.get(p.host_id) : undefined;
                            const name = host?.full_name || host?.email || "—";
                            return (
                              <div className="text-sm leading-tight">
                                <button
                                  type="button"
                                  onClick={() => openHostInUsers(p.host_id)}
                                  className="font-medium text-foreground truncate max-w-[180px] text-left hover:underline"
                                >
                                  {name}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => openHostInUsers(p.host_id)}
                                  className="text-muted-foreground truncate max-w-[180px] text-left hover:underline"
                                >
                                  {host?.email || p.host_id || "—"}
                                </button>
                              </div>
                            );
                          })()}
                        </TableCell>
                        <TableCell className="text-sm text-muted-foreground">{p.location || "—"}</TableCell>
                        <TableCell>{formatMoney(p.price_per_night ?? 0, p.currency ?? "RWF")}</TableCell>
                        <TableCell>
                          {p.rating ? (
                            <span className="flex items-center gap-1">
                              <Star className="w-3 h-3 fill-yellow-400 text-yellow-400" />
                              {Number(p.rating).toFixed(1)}
                            </span>
                          ) : (
                            "—"
                          )}
                        </TableCell>
                        <TableCell>
                          <div className="flex gap-1">
                            {p.is_published ? (
                              <Badge className="bg-green-100 text-green-800">Live</Badge>
                            ) : (
                              <Badge variant="outline">Draft</Badge>
                            )}
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="flex justify-end gap-1">
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => togglePublished("properties", p.id, !p.is_published)}
                            >
                              {p.is_published ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
                            </Button>
                            <Button
                              size="sm"
                              variant="destructive"
                              onClick={() => deleteItem("properties", p.id)}
                            >
                              <Trash2 className="w-3 h-3" />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                    {properties.length === 0 && (
                      <TableRow>
                        <TableCell colSpan={8} className="text-center text-muted-foreground py-8">
                          No properties found
                        </TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
                </div>
              )}
            </Card>
          </TabsContent>

          {/* TOURS TAB */}
          <TabsContent value="tours">
            <Card className="p-6">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-lg font-semibold">Tours & Experiences Management</h2>
                <Button 
                  size="sm" 
                  variant="outline" 
                  onClick={() => refetchTours()}
                  className="gap-2"
                >
                  <RefreshCw className="w-3 h-3" />
                  Refresh
                </Button>
              </div>
              {/* {toursLoading ? (
                <div className="flex items-center justify-center py-8">
                  <div className="flex items-center gap-2">
                    <div className="w-6 h-6 border-2 border-primary border-t-transparent rounded-full animate-spin" />
                    <span className="text-muted-foreground">Loading tours...</span>
                  </div>
                </div>
              ) : */ (
                <div className="overflow-x-auto">
                <Table>
                  <TableHeader className="sticky top-0 z-10 bg-background">
                    <TableRow>
                      <TableHead className="w-16">Image</TableHead>
                      <TableHead>Tour</TableHead>
                      <TableHead>Type</TableHead>
                      <TableHead>Location</TableHead>
                      <TableHead>Price</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {tours.map((t) => (
                      <TableRow key={t.id}>
                        <TableCell>
                          <Thumb src={t.images?.[0]} alt={t.title} />
                        </TableCell>
                        <TableCell className="font-medium">{t.title}</TableCell>
                        <TableCell>
                          {t.source === "tour_packages" ? (
                            <Badge variant="outline" className="text-xs bg-purple-50 text-purple-700 border-purple-200 dark:bg-purple-950 dark:text-purple-300 dark:border-purple-800">
                              Package
                            </Badge>
                          ) : (
                            <Badge variant="outline" className="text-xs bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950 dark:text-blue-300 dark:border-blue-800">
                              Tour
                            </Badge>
                          )}
                        </TableCell>
                        <TableCell className="text-sm text-muted-foreground">{t.location || "—"}</TableCell>
                        <TableCell>
                          {(() => {
                            const pricingModel = getTourPricingModel(t.pricing_tiers);
                            const pricingDurationValue = Number((t.pricing_tiers as { pricing_duration_value?: number } | null)?.pricing_duration_value || 0);
                            const pricingDurationUnit = pricingModel === "per_hour" ? "hour" : pricingModel === "per_minute" ? "minute" : null;

                            return (
                              <>
                                {formatMoney(t.price_per_person ?? 0, t.currency ?? "RWF")}
                                <span className="text-xs text-muted-foreground ml-1">{getTourPriceSuffix(pricingModel)}</span>
                                {pricingDurationValue > 0 && pricingDurationUnit && (
                                  <span className="text-xs text-muted-foreground ml-1">· {pricingDurationValue} {pricingDurationValue === 1 ? pricingDurationUnit : `${pricingDurationUnit}s`}</span>
                                )}
                              </>
                            );
                          })()}
                        </TableCell>
                        <TableCell>
                          <div className="flex gap-1">
                            {t.is_published ? (
                              <Badge className="bg-green-100 text-green-800">Live</Badge>
                            ) : (
                              <Badge variant="outline">Draft</Badge>
                            )}
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="flex justify-end gap-1">
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => togglePublished("tours", t.id, !t.is_published)}
                            >
                              {t.is_published ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
                            </Button>
                            <Button
                              size="sm"
                              variant="destructive"
                              onClick={() => deleteItem("tours", t.id, t.source)}
                            >
                              <Trash2 className="w-3 h-3" />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                    {tours.length === 0 && (
                      <TableRow>
                        <TableCell colSpan={6} className="text-center text-muted-foreground py-8">
                          No tours found
                        </TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
                </div>
              )}
            </Card>
          </TabsContent>

          {/* TRANSPORT TAB */}
          <TabsContent value="transport">
            <AdminTransportManagement
              vehicles={vehicles}
              onTogglePublished={togglePublished}
              onDeleteItem={deleteItem}
              refetchVehicles={refetchVehicles}
              userId={user?.id}
            />
          </TabsContent>

          {/* BOOKINGS TAB */}
          <TabsContent value="bookings">
            <Card className="p-6">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 mb-4">
                <div>
                  <h2 className="text-lg font-semibold">Bookings & Orders Management</h2>
                  <p className="text-sm text-muted-foreground">Clear view of booking references, guest details, schedule, and payment tracking</p>
                </div>
                <div className="flex items-center gap-2 w-full md:w-auto">
                  <Button
                    onClick={() => setAddExternalBookingOpen(true)}
                    className="bg-purple-600 hover:bg-purple-700 text-white gap-1.5 whitespace-nowrap shadow-sm"
                  >
                    <PlusCircle className="w-4 h-4" />
                    Add External Booking
                  </Button>
                  <Button variant="outline" onClick={() => setAdminTab("booking-calculations")}>View Booking Calculations</Button>
                  <Input
                    value={bookingIdSearch}
                    onChange={(e) => setBookingIdSearch(e.target.value)}
                    placeholder="Search Booking ID / Order ID / Ref"
                    className="w-full md:w-64"
                  />
                  <Select value={bookingStatus} onValueChange={setBookingStatus}>
                    <SelectTrigger className="w-44">
                      <SelectValue placeholder="All statuses" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All</SelectItem>
                      <SelectItem value="pending">Pending</SelectItem>
                      <SelectItem value="pending_payment">Pending payment</SelectItem>
                      <SelectItem value="failed_payment">Failed payment</SelectItem>
                      <SelectItem value="booked">Booked</SelectItem>
                      <SelectItem value="not_booked">Not booked</SelectItem>
                      <SelectItem value="confirmed">Confirmed</SelectItem>
                      <SelectItem value="completed">Completed</SelectItem>
                      <SelectItem value="cancelled">Cancelled</SelectItem>
                      <SelectItem value="refund_requested">Refund Requested</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-8 gap-3 mb-4">
                <div className="rounded-lg border p-3">
                  <p className="text-xs text-muted-foreground">Bookings</p>
                  <p className="text-xl font-semibold">{bookings.length}</p>
                </div>
                <div className="rounded-lg border p-3">
                  <p className="text-xs text-muted-foreground">Orders</p>
                  <p className="text-xl font-semibold">{bookingOrderCount}</p>
                </div>
                <div className="rounded-lg border p-3">
                  <p className="text-xs text-muted-foreground">Booked</p>
                  <p className="text-xl font-semibold text-emerald-700">{bookedBookingsCount}</p>
                </div>
                <div className="rounded-lg border p-3">
                  <p className="text-xs text-muted-foreground">Not Booked</p>
                  <p className="text-xl font-semibold">{cancelledBookingsCount}</p>
                </div>
                <div className="rounded-lg border p-3">
                  <p className="text-xs text-muted-foreground">Pending Payment</p>
                  <p className="text-xl font-semibold text-amber-600">{pendingPaymentBookings}</p>
                </div>
                <div className="rounded-lg border p-3">
                  <p className="text-xs text-muted-foreground">Failed Payment</p>
                  <p className="text-xl font-semibold text-destructive">{failedPaymentBookings}</p>
                </div>
                <div className="rounded-lg border p-3">
                  <p className="text-xs text-muted-foreground">Confirmed, Unpaid</p>
                  <p className="text-xl font-semibold text-amber-600">{unpaidConfirmedBookings}</p>
                </div>
                <div className="rounded-lg border p-3">
                  <p className="text-xs text-muted-foreground">Cancelled, Paid</p>
                  <p className="text-xl font-semibold text-destructive">{cancelledPaidBookings}</p>
                </div>
                <div className="rounded-lg border p-3">
                  <p className="text-xs text-muted-foreground">Refund Requested</p>
                  <p className="text-xl font-semibold text-amber-600">{refundRequestedCount}</p>
                </div>
                <div className="rounded-lg border p-3 border-purple-200 dark:border-purple-900 bg-purple-50/40 dark:bg-purple-950/20">
                  <p className="text-xs text-purple-700 dark:text-purple-300 font-medium">External Bookings</p>
                  <p className="text-xl font-semibold text-purple-700 dark:text-purple-300">{externalBookingsCount}</p>
                </div>
              </div>

              <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Button
                    size="sm"
                    variant={bookingStatus === "all" ? "default" : "outline"}
                    onClick={() => setBookingStatus("all")}
                  >
                    All Statuses
                  </Button>
                  <Button
                    size="sm"
                    variant={bookingStatus === "refund_requested" ? "default" : "outline"}
                    onClick={() => setBookingStatus("refund_requested")}
                    className="gap-1"
                  >
                    Refund Decisions
                    {refundRequestedCount > 0 && (
                      <Badge variant="secondary" className="h-5 min-w-[20px] px-1.5 text-xs">
                        {refundRequestedCount}
                      </Badge>
                    )}
                  </Button>
                </div>

                {/* Source Filter */}
                <div className="flex items-center gap-1 bg-muted/50 p-1 rounded-lg border">
                  <span className="text-xs text-muted-foreground px-2 font-medium">Channel:</span>
                  <Button
                    size="sm"
                    variant={bookingSourceFilter === "all" ? "secondary" : "ghost"}
                    className="h-7 text-xs px-2.5"
                    onClick={() => setBookingSourceFilter("all")}
                  >
                    All ({bookings.length})
                  </Button>
                  <Button
                    size="sm"
                    variant={bookingSourceFilter === "online" ? "secondary" : "ghost"}
                    className="h-7 text-xs px-2.5"
                    onClick={() => setBookingSourceFilter("online")}
                  >
                    Online ({onlineBookingsCount})
                  </Button>
                  <Button
                    size="sm"
                    variant={bookingSourceFilter === "external" ? "secondary" : "ghost"}
                    className="h-7 text-xs px-2.5 text-purple-700 dark:text-purple-300 font-medium"
                    onClick={() => setBookingSourceFilter("external")}
                  >
                    External ({externalBookingsCount})
                  </Button>
                </div>
              </div>

              <div className="overflow-x-auto">
                <Table className="min-w-[1680px] table-fixed">
                  <TableHeader className="sticky top-0 z-10 bg-background">
                    <TableRow>
                      <TableHead className="w-[170px]">Reference</TableHead>
                      <TableHead className="w-[280px]">Service</TableHead>
                      <TableHead className="w-[280px]">Guest & Contact</TableHead>
                      <TableHead className="w-[210px]">Schedule</TableHead>
                      <TableHead className="w-[60px] text-center">Guests</TableHead>
                      <TableHead className="w-[240px]">Payment & Amount</TableHead>
                      <TableHead className="w-[170px]">Host Earning</TableHead>
                      <TableHead className="w-[100px]">Booking</TableHead>
                      <TableHead className="w-[340px] text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredBookingsById.map((b) => {
                      // Determine item name and type based on booking_type
                      let itemName = "Unknown";
                      let itemType = b.booking_type || "property";
                      let itemMissing = false;
                      
                      if (itemType === "property" && b.properties) {
                        itemName = b.properties.title;
                      } else if (itemType === "tour" && b.tour_packages) {
                        itemName = b.tour_packages.title;
                      } else if (itemType === "transport" && b.transport_vehicles) {
                        itemName = b.transport_vehicles.title;
                      } else if (b.properties) {
                        // Fallback to property if no booking_type specified
                        itemName = b.properties.title;
                      } else {
                        // Item was likely deleted
                        itemMissing = true;
                        if (b.property_id) itemName = `Deleted Property`;
                        else if (b.tour_id) itemName = `Deleted Tour`;
                        else if (b.transport_id) itemName = `Deleted Transport`;
                      }

                      const listingCurrency =
                        b.booking_type === "property" && b.properties?.currency
                          ? b.properties.currency
                          : b.booking_type === "tour" && b.tour_packages?.currency
                            ? b.tour_packages.currency
                            : b.booking_type === "transport" && b.transport_vehicles?.currency
                              ? b.transport_vehicles.currency
                              : b.currency || "RWF";

                      // Use per-booking total_price (not the full cart total_amount) for individual row amounts
                      const paymentCurrencySource = String(b.currency || b.checkout_requests?.currency || listingCurrency || "RWF");
                      const paymentAmountSource = Number(b.total_price || 0);
                      const cartTotalSource = Number(b.checkout_requests?.total_amount || b.total_price || 0);
                      const paymentAmountRwf = toRwfAmount(paymentAmountSource, paymentCurrencySource);
                      const isPartOfCart = b.order_id && cartTotalSource !== paymentAmountSource;
                      const paymentMethod = b.checkout_requests?.payment_method || b.payment_method || "—";
                      const effectivePaymentStatus = getBookingPaymentStatus(b) || null;
                      const bookingType = String(b.booking_type || "").toLowerCase();
                      const serviceType: "accommodation" | "tour" | "transport" =
                        bookingType === "property"
                          ? "accommodation"
                          : bookingType === "tour"
                            ? "tour"
                            : "transport";
                      const guestFeePercent = getGuestFeePercent(serviceType);
                      const listingSubtotalAfterDiscount = paymentAmountSource > 0
                        ? Math.max(0, paymentAmountSource / (1 + guestFeePercent / 100))
                        : 0;
                      const bookingFinancials = calculateBookingFinancialsFromDiscountedListing(
                        listingSubtotalAfterDiscount,
                        serviceType,
                      );
                      const hostEarningRwf = toRwfAmount(bookingFinancials.hostNetEarnings, paymentCurrencySource);

                      return (
                      <TableRow key={b.id}>
                        <TableCell>
                          <div className="space-y-1">
                            <div className="flex items-center gap-1.5">
                              {b.booking_source === "external" ? (
                                <Badge className="bg-purple-100 text-purple-800 dark:bg-purple-950 dark:text-purple-300 border-purple-300 text-[10px] h-4 px-1.5 font-bold">
                                  EXTERNAL
                                </Badge>
                              ) : (
                                <Badge variant="outline" className="text-[10px] h-4 px-1.5 font-semibold text-muted-foreground">
                                  ONLINE
                                </Badge>
                              )}
                            </div>
                            <div>
                              <p className="text-[11px] uppercase tracking-wide text-muted-foreground">Booking</p>
                              <p className="font-mono text-xs break-all leading-4">{b.id}</p>
                            </div>
                            <div>
                              <p className="text-[11px] uppercase tracking-wide text-muted-foreground">Order</p>
                              {b.order_id ? (
                                <Badge variant="secondary" className="font-mono text-[11px] break-all whitespace-normal leading-4">
                                  {b.order_id}
                                </Badge>
                              ) : b.external_reference ? (
                                <Badge variant="outline" className="font-mono text-[11px] break-all whitespace-normal leading-4 border-purple-200 text-purple-700 dark:text-purple-300">
                                  Ref: {b.external_reference}
                                </Badge>
                              ) : (
                                <span className="text-xs text-muted-foreground">Single booking</span>
                              )}
                            </div>
                          </div>
                        </TableCell>
                        <TableCell className="align-top">
                          <div className="flex items-start gap-2 min-w-0 max-w-[280px]">
                            {/* Item Image */}
                            {itemMissing ? (
                              <div className="w-12 h-12 rounded bg-red-100 dark:bg-red-900/30 flex items-center justify-center shrink-0">
                                <AlertTriangle className="w-6 h-6 text-red-500" />
                              </div>
                            ) : itemType === "property" && b.properties?.images?.[0] ? (
                              <img 
                                src={b.properties.images[0]} 
                                alt={itemName}
                                className="w-12 h-12 rounded object-cover shrink-0"
                              />
                            ) : itemType === "property" ? (
                              <div className="w-12 h-12 rounded bg-muted flex items-center justify-center shrink-0">
                                <Home className="w-6 h-6 text-muted-foreground" />
                              </div>
                            ) : itemType === "tour" ? (
                              <div className="w-12 h-12 rounded bg-primary/10 flex items-center justify-center shrink-0">
                                <MapPin className="w-6 h-6 text-primary" />
                              </div>
                            ) : itemType === "transport" ? (
                              <div className="w-12 h-12 rounded bg-secondary/50 flex items-center justify-center shrink-0">
                                <Car className="w-6 h-6 text-secondary-foreground" />
                              </div>
                            ) : (
                              <div className="w-12 h-12 rounded bg-muted flex items-center justify-center shrink-0">
                                <Home className="w-6 h-6 text-muted-foreground" />
                              </div>
                            )}
                            
                            <div className="flex flex-col gap-0.5 min-w-0 flex-1">
                              <span className={`text-sm font-medium truncate ${itemMissing ? 'text-red-500' : ''}`}>{itemName}</span>
                              <div className="flex items-center gap-1">
                                {itemMissing && <span className="text-xs text-red-500">⚠️ Deleted</span>}
                                {!itemMissing && itemType === "property" && <span className="text-xs text-muted-foreground">🏠 Property</span>}
                                {!itemMissing && itemType === "tour" && <span className="text-xs text-muted-foreground">🗺️ Tour</span>}
                                {!itemMissing && itemType === "transport" && <span className="text-xs text-muted-foreground">🚗 Transport</span>}
                              </div>
                              <span className="text-[11px] text-muted-foreground truncate">{itemType === "property" ? (b.property_id?.slice(0, 8) || "—") : itemType === "tour" ? (b.tour_id?.slice(0, 8) || "—") : (b.transport_id?.slice(0, 8) || "—")}</span>
                            </div>
                          </div>
                        </TableCell>
                        <TableCell className="text-sm align-top">
                          {(() => {
                            const guestName = String(
                              b.is_guest_booking
                                ? (b.guest_name || "")
                                : (b.profiles?.nickname || b.profiles?.full_name || b.guest_name || "")
                            ).trim();
                            const guestEmail = String(
                              b.is_guest_booking
                                ? (b.guest_email || "")
                                : (b.profiles?.email || b.guest_email || "")
                            ).trim();
                            const guestPhone = String(
                              b.is_guest_booking
                                ? (b.guest_phone || "")
                                : (b.profiles?.phone || b.guest_phone || "")
                            ).trim();

                            const hasGuestContact = Boolean(guestName || guestEmail || guestPhone);

                            if (!hasGuestContact) {
                              return <span className="text-xs text-muted-foreground">No guest contact</span>;
                            }

                            return (
                              <div className="min-w-0 max-w-[280px]">
                                {guestName && <div className="font-medium truncate">{guestName}</div>}
                                {guestEmail && <div className="text-xs text-muted-foreground truncate">{guestEmail}</div>}
                                {guestPhone && <div className="text-xs text-muted-foreground truncate">{guestPhone}</div>}
                              </div>
                            );
                          })()}
                        </TableCell>
                        <TableCell>
                          <div className="space-y-1 text-sm whitespace-nowrap">
                            <div>
                              <p className="text-[11px] uppercase tracking-wide text-muted-foreground">
                                {bookingType === "transport" ? "Transfer / Ride" : bookingType === "tour" ? "Tour Date" : "Stay"}
                              </p>
                              <p className="text-muted-foreground">{b.check_in} → {b.check_out}</p>
                            </div>
                            <div>
                              <p className="text-[11px] uppercase tracking-wide text-muted-foreground">Created</p>
                              <p className="text-muted-foreground">{new Date(b.created_at).toLocaleDateString()}</p>
                            </div>
                          </div>
                        </TableCell>
                        <TableCell className="text-center">{b.guests}</TableCell>
                        <TableCell className="align-top">
                          <div className="space-y-1">
                            <div className="font-medium whitespace-nowrap">
                              {formatMoney(paymentAmountRwf, "RWF")}
                            </div>
                            {isPartOfCart && (
                              <div className="text-[10px] text-muted-foreground">
                                Cart total: {formatMoney(toRwfAmount(cartTotalSource, String(b.checkout_requests?.currency || paymentCurrencySource)), "RWF")}
                              </div>
                            )}
                            <div className="text-xs text-muted-foreground">Method: {paymentMethod}</div>
                            <PaymentStatusBadge status={effectivePaymentStatus} />
                            {(refundRequestRefs.has(String(b.id || "").toLowerCase()) || (b.order_id && refundRequestRefs.has(String(b.order_id).toLowerCase()))) && (
                              <Badge className="bg-amber-100 text-amber-800">Refund Requested</Badge>
                            )}
                          </div>
                        </TableCell>
                        <TableCell className="align-top">
                          <div className="space-y-1">
                            <div className="font-medium whitespace-nowrap text-emerald-700">
                              {formatMoney(hostEarningRwf, "RWF")}
                            </div>
                            <div className="text-xs text-muted-foreground">
                              Net after fee ({bookingFinancials.hostFeePercent}%)
                            </div>
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="flex flex-wrap gap-1">
                            <StatusBadge status={b.status} />
                            <BookingStateBadge status={b.status} />
                          </div>
                        </TableCell>
                        <TableCell className="align-top">
                          {(() => {
                            const isRefundRequested =
                              refundRequestRefs.has(String(b.id || "").toLowerCase()) ||
                              (b.order_id && refundRequestRefs.has(String(b.order_id).toLowerCase()));
                            const isApproveLoading = processingRefundBooking === `${b.id}:approve`;
                            const isDeclineLoading = processingRefundBooking === `${b.id}:decline`;

                            return (
                          <div className="flex flex-wrap justify-end gap-1 min-w-[320px]">
                            {!isBookedBookingStatus(b.status) && (
                              <Button
                                size="sm"
                                variant="default"
                                className="gap-1 whitespace-nowrap"
                                onClick={() => updateBookingStatus(b.id, "confirmed", b.order_id)}
                              >
                                <CheckCircle className="w-3 h-3" />
                                Mark Booked
                              </Button>
                            )}
                            {!isNotBookedBookingStatus(b.status) && (
                              <Button
                                size="sm"
                                variant="secondary"
                                className="whitespace-nowrap"
                                onClick={() => updateBookingStatus(b.id, "cancelled", b.order_id)}
                              >
                                Mark Not Booked
                              </Button>
                            )}
                            {b.status === 'confirmed' && effectivePaymentStatus !== 'paid' && (
                              <Button
                                size="sm"
                                variant="default"
                                onClick={() => markAsPaid(b.id)}
                                disabled={markingPaid === b.id}
                                className="gap-1 whitespace-nowrap"
                              >
                                <CheckCircle className="w-3 h-3" />
                                {markingPaid === b.id ? 'Marking...' : 'Mark Paid'}
                              </Button>
                            )}
                            {isRefundRequested && b.status === 'cancelled' && effectivePaymentStatus === 'paid' && (
                              <>
                                <Button
                                  size="sm"
                                  variant="default"
                                  className="whitespace-nowrap"
                                  onClick={() => handleRefundDecision(b, "approve")}
                                  disabled={isApproveLoading || isDeclineLoading}
                                >
                                  {isApproveLoading ? 'Processing...' : 'Complete Refund'}
                                </Button>
                                <Button
                                  size="sm"
                                  variant="destructive"
                                  className="whitespace-nowrap"
                                  onClick={() => handleRefundDecision(b, "decline")}
                                  disabled={isApproveLoading || isDeclineLoading}
                                >
                                  {isDeclineLoading ? 'Processing...' : 'Decline & Reactivate'}
                                </Button>
                              </>
                            )}
                            <Button 
                              size="sm" 
                              variant="outline" 
                              className="whitespace-nowrap"
                              onClick={async () => {
                                setSelectedBooking(b);
                                // Calculate refund if cancelled and paid
                                if (b.status === 'cancelled' && effectivePaymentStatus === 'paid') {
                                  const refund = await getRefundInfo(b.id, b.order_id);
                                  setRefundInfo(refund);
                                } else {
                                  setRefundInfo(null);
                                }
                                // If this is a bulk order, fetch all bookings with the same order_id
                                if (b.order_id) {
                                  // Fetch all bookings in this order
                                  const { data: orderItems } = await supabase
                                    .from("bookings")
                                    .select("*")
                                    .eq("order_id", b.order_id)
                                    .order("created_at", { ascending: false });
                                  
                                  if (orderItems && orderItems.length > 0) {
                                    // Fetch related details separately
                                    const propertyIds = [...new Set(orderItems.filter(item => item.property_id).map(item => item.property_id))];
                                    const tourIds = [...new Set(orderItems.filter(item => item.tour_id).map(item => item.tour_id))];
                                    const transportIds = [...new Set(orderItems.filter(item => item.transport_id).map(item => item.transport_id))];
                                    const hostIds = [...new Set(orderItems.filter(item => item.host_id).map(item => item.host_id))];
                                    
                                    const [properties, tours, vehicles, hosts] = await Promise.all([
                                      propertyIds.length > 0 
                                        ? supabase.from("properties").select("id, title, currency").in("id", propertyIds).then(r => r.data || [])
                                        : Promise.resolve([]),
                                      tourIds.length > 0
                                        ? supabase.from("tour_packages").select("id, title, currency").in("id", tourIds).then(r => r.data || [])
                                        : Promise.resolve([]),
                                      transportIds.length > 0
                                        ? supabase.from("transport_vehicles").select("id, title, vehicle_type, currency").in("id", transportIds).then(r => r.data || [])
                                        : Promise.resolve([]),
                                      hostIds.length > 0
                                        ? supabase.from("profiles").select("user_id, full_name").in("user_id", hostIds).then(r => r.data || [])
                                        : Promise.resolve([])
                                    ]);
                                    
                                    // Enrich order items with related data
                                    const enrichedItems = orderItems.map(item => {
                                      const enriched = { ...item };
                                      if (item.property_id) {
                                        enriched.properties = properties.find(p => p.id === item.property_id) || null;
                                      }
                                      if (item.tour_id) {
                                        enriched.tour_packages = tours.find(t => t.id === item.tour_id) || null;
                                      }
                                      if (item.transport_id) {
                                        enriched.transport_vehicles = vehicles.find(v => v.id === item.transport_id) || null;
                                      }
                                      if (item.host_id) {
                                        enriched.profiles = hosts.find(h => h.user_id === item.host_id) || null;
                                      }
                                      return enriched;
                                    });
                                    
                                    setOrderBookings(enrichedItems);
                                  } else {
                                    setOrderBookings([]);
                                  }
                                } else {
                                  setOrderBookings([]);
                                }
                                setBookingDetailsOpen(true);
                              }}
                            >
                              <Eye className="w-3 h-3 mr-1" />
                              Details
                            </Button>
                            <Button 
                              size="sm" 
                              variant="outline" 
                              className="whitespace-nowrap"
                              onClick={() => exportBooking(b)}
                            >
                              <Download className="w-3 h-3 mr-1" />
                              Export
                            </Button>
                            {b.status === "completed" || b.status === "confirmed" ? (
                              <Button 
                                size="sm" 
                                variant="outline" 
                                className="whitespace-nowrap"
                                onClick={() => exportReceipt(b)}
                              >
                                <FileText className="w-3 h-3 mr-1" />
                                Receipt
                              </Button>
                            ) : null}
                            <Select onValueChange={(v) => updateBookingStatus(b.id, v, b.order_id)}>
                              <SelectTrigger className="w-28 h-8">
                                <SelectValue placeholder="Status" />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="pending">Pending</SelectItem>
                                <SelectItem value="confirmed">Confirm</SelectItem>
                                <SelectItem value="completed">Complete</SelectItem>
                                <SelectItem value="cancelled">Cancel</SelectItem>
                              </SelectContent>
                            </Select>
                            <Button 
                              size="sm" 
                              variant="destructive" 
                              onClick={() => deleteBooking(b.id, b.guest_name || b.profiles?.full_name)}
                            >
                              <Trash2 className="w-3 h-3" />
                            </Button>
                          </div>
                            );
                          })()}
                        </TableCell>
                      </TableRow>
                      );
                    })}
                    {filteredBookingsById.length === 0 && (
                      <TableRow>
                        <TableCell colSpan={9} className="text-center text-muted-foreground py-8">
                          No bookings found
                        </TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
              </div>
            </Card>
          </TabsContent>

          {/* BOOKING CALCULATIONS TAB */}
          <TabsContent value="booking-calculations">
            <Card className="p-6">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 mb-4">
                <div>
                  <h2 className="text-lg font-semibold">Booking Calculations</h2>
                </div>
                <div className="flex items-center gap-2 w-full md:w-auto">
                  <Input
                    value={bookingIdSearch}
                    onChange={(e) => setBookingIdSearch(e.target.value)}
                    placeholder="Search Booking ID / Order ID"
                    className="w-full md:w-64"
                  />
                  <Select value={bookingStatus} onValueChange={setBookingStatus}>
                    <SelectTrigger className="w-44">
                      <SelectValue placeholder="All statuses" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All</SelectItem>
                      <SelectItem value="pending">Pending</SelectItem>
                      <SelectItem value="pending_payment">Pending payment</SelectItem>
                      <SelectItem value="failed_payment">Failed payment</SelectItem>
                      <SelectItem value="booked">Booked</SelectItem>
                      <SelectItem value="not_booked">Not booked</SelectItem>
                      <SelectItem value="confirmed">Confirmed</SelectItem>
                      <SelectItem value="completed">Completed</SelectItem>
                      <SelectItem value="cancelled">Cancelled</SelectItem>
                      <SelectItem value="refund_requested">Refund Requested</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="mb-4 rounded-md border p-3 bg-muted/20 space-y-2">
                <p className="text-sm font-medium">How this table is calculated</p>
                <p className="text-xs text-muted-foreground">`Base After Discount = Gross Bookings (Pre-Discount) - Discount`</p>
                <p className="text-xs text-muted-foreground">`Guest Fee = Base After Discount x Guest Fee %`</p>
                <p className="text-xs text-muted-foreground">`Guest Paid = Base After Discount + Guest Fee`</p>
                <p className="text-xs text-muted-foreground">`PawaPay Fee = Guest Paid x PawaPay %`</p>
                <p className="text-xs text-muted-foreground">`Net After PawaPay = Guest Paid - PawaPay Fee`</p>
                <p className="text-xs text-muted-foreground">`Host Fee = Base After Discount x Host Fee %`</p>
                <p className="text-xs text-muted-foreground">`Host Earnings (Only) = Base After Discount - Host Fee`</p>
                <p className="text-xs text-muted-foreground">`Platform Earnings = Guest Fee + Host Fee`</p>
              </div>

              <div className="mb-4 rounded-md border p-3 bg-muted/30">
                <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3 mb-3">
                  <p className="text-xs text-muted-foreground">Scenario fee controls</p>
                  <Button variant="outline" size="sm" onClick={resetBookingCalcOverrides}>
                    <RefreshCw className="w-3 h-3 mr-1" /> Reset Defaults
                  </Button>
                </div>
                <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-7 gap-2">
                  <Input
                    type="number"
                    min={0}
                    max={100}
                    step="0.1"
                    value={bookingCalcFeeOverrides.pawapayFeePercent}
                    onChange={(e) => updateBookingCalcOverride("pawapayFeePercent", e.target.value)}
                    placeholder="PawaPay %"
                    title="PawaPay fee %"
                  />
                  <Input
                    type="number"
                    min={0}
                    max={100}
                    step="0.1"
                    value={bookingCalcFeeOverrides.accommodationGuestFeePercent}
                    onChange={(e) => updateBookingCalcOverride("accommodationGuestFeePercent", e.target.value)}
                    placeholder="Acc Guest %"
                    title="Accommodation guest/platform fee %"
                  />
                  <Input
                    type="number"
                    min={0}
                    max={100}
                    step="0.1"
                    value={bookingCalcFeeOverrides.accommodationHostFeePercent}
                    onChange={(e) => updateBookingCalcOverride("accommodationHostFeePercent", e.target.value)}
                    placeholder="Acc Host %"
                    title="Accommodation host/provider fee %"
                  />
                  <Input
                    type="number"
                    min={0}
                    max={100}
                    step="0.1"
                    value={bookingCalcFeeOverrides.tourGuestFeePercent}
                    onChange={(e) => updateBookingCalcOverride("tourGuestFeePercent", e.target.value)}
                    placeholder="Tour Guest %"
                    title="Tour guest/platform fee %"
                  />
                  <Input
                    type="number"
                    min={0}
                    max={100}
                    step="0.1"
                    value={bookingCalcFeeOverrides.tourHostFeePercent}
                    onChange={(e) => updateBookingCalcOverride("tourHostFeePercent", e.target.value)}
                    placeholder="Tour Host %"
                    title="Tour host/provider fee %"
                  />
                  <Input
                    type="number"
                    min={0}
                    max={100}
                    step="0.1"
                    value={bookingCalcFeeOverrides.transportGuestFeePercent}
                    onChange={(e) => updateBookingCalcOverride("transportGuestFeePercent", e.target.value)}
                    placeholder="Transport Guest %"
                    title="Transport guest/platform fee %"
                  />
                  <Input
                    type="number"
                    min={0}
                    max={100}
                    step="0.1"
                    value={bookingCalcFeeOverrides.transportHostFeePercent}
                    onChange={(e) => updateBookingCalcOverride("transportHostFeePercent", e.target.value)}
                    placeholder="Transport Host %"
                    title="Transport host/provider fee %"
                  />
                </div>
              </div>

              <div className="overflow-x-auto">
                <Table className="min-w-[1700px] table-fixed">
                  <TableHeader className="sticky top-0 z-10 bg-background">
                    <TableRow>
                      <TableHead className="w-[170px]">Booking</TableHead>
                      <TableHead className="w-[160px]">Order</TableHead>
                      <TableHead className="w-[120px]">Type</TableHead>
                      <TableHead className="w-[140px]">Status</TableHead>
                      <TableHead className="w-[160px] text-right">Guest Paid</TableHead>
                      <TableHead className="w-[170px] text-right">Gross Bookings (Pre-Discount)</TableHead>
                      <TableHead className="w-[160px] text-right">Discount Applied</TableHead>
                      <TableHead className="w-[170px] text-right">Base After Discount</TableHead>
                      <TableHead className="w-[160px] text-right">Guest Fee</TableHead>
                      <TableHead className="w-[160px] text-right">Host Fee</TableHead>
                      <TableHead className="w-[190px] text-right">Host Earnings (Only)</TableHead>
                      <TableHead className="w-[180px] text-right">Platform Earnings</TableHead>
                      <TableHead className="w-[170px] text-right">PawaPay Fee 3.1%</TableHead>
                      <TableHead className="w-[180px] text-right">Net After PawaPay</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {bookingCalculationRows.map((row) => {
                      const b = row.booking;
                      return (
                        <TableRow key={`calc-${b.id}`}>
                          <TableCell className="font-mono text-xs break-all">{b.id}</TableCell>
                          <TableCell>
                            {b.order_id ? (
                              <Badge variant="secondary" className="font-mono text-[11px] break-all whitespace-normal leading-4">
                                {b.order_id}
                              </Badge>
                            ) : (
                              <span className="text-xs text-muted-foreground">Single booking</span>
                            )}
                          </TableCell>
                          <TableCell className="capitalize">{row.serviceType}</TableCell>
                          <TableCell>
                            <div className="flex flex-col gap-1">
                              <StatusBadge status={b.status} />
                              <PaymentStatusBadge status={b.checkout_requests?.payment_status || b.payment_status} />
                            </div>
                          </TableCell>
                          <TableCell className="text-right font-medium">{formatMoney(row.paidAmount, row.paidCurrency)}</TableCell>
                          <TableCell className="text-right">{formatMoney(row.baseBeforeDiscount, row.paidCurrency)}</TableCell>
                          <TableCell className="text-right text-amber-700">-{formatMoney(row.discountApplied, row.paidCurrency)}</TableCell>
                          <TableCell className="text-right">{formatMoney(row.baseAfterDiscount, row.paidCurrency)}</TableCell>
                          <TableCell className="text-right">{formatMoney(row.guestFee, row.paidCurrency)}</TableCell>
                          <TableCell className="text-right">{formatMoney(row.hostFee, row.paidCurrency)}</TableCell>
                          <TableCell className="text-right text-emerald-700 font-medium">{formatMoney(row.hostNet, row.paidCurrency)}</TableCell>
                          <TableCell className="text-right">{formatMoney(row.platformTotal, row.paidCurrency)}</TableCell>
                          <TableCell className="text-right text-destructive">{formatMoney(row.pawapayFee, row.paidCurrency)}</TableCell>
                          <TableCell className="text-right text-primary font-semibold">{formatMoney(row.afterPawapay, row.paidCurrency)}</TableCell>
                        </TableRow>
                      );
                    })}
                    {bookingCalculationRows.length === 0 && (
                      <TableRow>
                        <TableCell colSpan={14} className="text-center text-muted-foreground py-8">
                          No bookings found for the selected filters
                        </TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
              </div>
            </Card>
          </TabsContent>

          {/* CART CHECKOUTS TAB */}
          {/* PAYMENTS TAB */}
          <TabsContent value="payments">
            <div className="grid md:grid-cols-3 gap-4 mb-6">
              <Card className="p-4">
                <p className="text-sm text-muted-foreground">Total Revenue</p>
                <p className="text-2xl font-bold text-primary">{formatMoney(displayedRevenueGross, "RWF")}</p>
              </Card>
              <Card className="p-4">
                <p className="text-sm text-muted-foreground">Paid Bookings</p>
                <p className="text-2xl font-bold">{formatNumber(metrics?.bookings_paid ?? 0)}</p>
              </Card>
              <Card className="p-4">
                <p className="text-sm text-muted-foreground">PawaPay Fees ({PAWAPAY_PROCESSING_FEE_PERCENT}%)</p>
                <p className="text-2xl font-bold text-destructive">{formatMoney(adminPaidFinancialOverview.totalPawapayFees, "RWF")}</p>
              </Card>
            </div>

            <div className="grid md:grid-cols-2 gap-4 mb-6">
              <Card className="p-4">
                <p className="text-sm text-muted-foreground">Net After PawaPay</p>
                <p className="text-2xl font-bold text-primary">{formatMoney(adminPaidFinancialOverview.totalAmountAfterPawapay, "RWF")}</p>
              </Card>
              <Card className="p-4">
                <p className="text-sm text-muted-foreground">Total Refunds</p>
                <p className="text-2xl font-bold text-destructive">{formatMoney(metrics?.refunds_total ?? 0, "RWF")}</p>
              </Card>
            </div>

            <Card className="p-6">
              <h2 className="text-lg font-semibold mb-4">Revenue by Currency</h2>
              <div className="space-y-2">
                {(metrics?.revenue_by_currency ?? []).map((r) => (
                  <div key={r.currency} className="flex justify-between items-center p-3 border rounded">
                    <span className="font-medium">{r.currency}</span>
                    <span className="text-lg font-bold">{formatMoney(r.amount, r.currency)}</span>
                  </div>
                ))}
                {(metrics?.revenue_by_currency ?? []).length === 0 && (
                  <p className="text-muted-foreground">No revenue data yet</p>
                )}
              </div>
            </Card>
          </TabsContent>

          {/* PAYOUTS TAB */}
          <TabsContent value="payouts">
            <Card>
              <CardHeader>
                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                  <div>
                    <CardTitle className="flex items-center gap-2">
                      <Banknote className="h-5 w-5" />
                      Host Payout Requests
                    </CardTitle>
                    <CardDescription>Manage and process host payout requests</CardDescription>
                  </div>
                  <Select value={payoutFilter} onValueChange={(v: any) => setPayoutFilter(v)}>
                    <SelectTrigger className="w-[180px]">
                      <SelectValue placeholder="Filter by status" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Payouts</SelectItem>
                      <SelectItem value="pending">Pending</SelectItem>
                      <SelectItem value="processing">Processing</SelectItem>
                      <SelectItem value="completed">Completed</SelectItem>
                      <SelectItem value="rejected">Rejected</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </CardHeader>
              <CardContent>
                <Table>
                  <TableHeader className="sticky top-0 z-10 bg-background">
                    <TableRow>
                      <TableHead>Host</TableHead>
                      <TableHead>Amount</TableHead>
                      <TableHead>Method</TableHead>
                      <TableHead>Details</TableHead>
                      <TableHead>Status</TableHead>
                       <TableHead>Date</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {payouts.map((payout: any) => (
                      <TableRow key={payout.id}>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            <User className="h-4 w-4 text-muted-foreground" />
                            <div>
                              <p className="font-medium">{payout.profiles?.full_name || "Unknown"}</p>
                              <p className="text-xs text-muted-foreground">{payout.profiles?.email}</p>
                            </div>
                          </div>
                        </TableCell>
                        <TableCell>
                          <span className="font-semibold">
                            {formatMoney(Number(payout.amount ?? 0), String(payout.currency ?? "RWF"))}
                          </span>
                        </TableCell>
                        <TableCell>
                          {payout.host_payout_methods ? (
                            <div className="space-y-1">
                              <Badge variant="outline" className="capitalize">
                                {payout.host_payout_methods.method_type?.replace("_", " ")}
                              </Badge>
                              {payout.host_payout_methods.provider && (
                                <p className="text-xs font-medium text-primary">
                                  {payout.host_payout_methods.provider}
                                </p>
                              )}
                              {payout.host_payout_methods.is_primary && (
                                <Badge variant="secondary" className="text-[10px]">Primary</Badge>
                              )}
                            </div>
                          ) : (
                            <Badge variant="outline" className="capitalize">
                              {payout.payout_method?.replace("_", " ")}
                            </Badge>
                          )}
                        </TableCell>
                        <TableCell>
                          {payout.host_payout_methods ? (
                            payout.host_payout_methods.method_type === "mobile_money" ? (
                              <div className="text-sm">
                                <p className="font-medium">{payout.host_payout_methods.phone_number}</p>
                                {payout.host_payout_methods.nickname && (
                                  <p className="text-xs text-muted-foreground">{payout.host_payout_methods.nickname}</p>
                                )}
                              </div>
                            ) : (
                              <div className="text-sm">
                                <p className="font-medium">{payout.host_payout_methods.bank_name}</p>
                                <p className="text-muted-foreground">{payout.host_payout_methods.account_number}</p>
                              </div>
                            )
                          ) : payout.payout_method === "mobile_money" ? (
                            <span className="text-sm">{payout.payout_details?.phone}</span>
                          ) : (
                            <div className="text-sm">
                              <p>{payout.payout_details?.bank_name}</p>
                              <p className="text-muted-foreground">{payout.payout_details?.account_number}</p>
                            </div>
                          )}
                        </TableCell>
                        <TableCell>
                          <Badge
                            variant={
                              payout.status === "completed"
                                ? "default"
                                : payout.status === "pending"
                                ? "secondary"
                                : payout.status === "processing"
                                ? "outline"
                                : "destructive"
                            }
                            className="capitalize"
                          >
                            {payout.status === "pending" && <Clock className="h-3 w-3 mr-1" />}
                            {payout.status === "rejected" && <XCircle className="h-3 w-3 mr-1" />}
                            {payout.status}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <span className="text-sm text-muted-foreground">
                            {new Date(payout.created_at).toLocaleDateString()}
                          </span>
                        </TableCell>
                      </TableRow>
                    ))}
                    {payouts.length === 0 && (
                      <TableRow>
                        <TableCell colSpan={7} className="text-center text-muted-foreground py-8">
                          No payout requests found
                        </TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </TabsContent>

          {/* REVIEWS TAB */}
          <TabsContent value="reviews">
            <Card className="p-6">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-lg font-semibold">Reviews & Ratings Moderation</h2>
                <div className="text-sm text-muted-foreground">
                  {reviews.filter((r) => r.is_hidden).length} hidden / {reviews.length} total
                </div>
              </div>

              <div className="overflow-x-auto">
                <Table>
                  <TableHeader className="sticky top-0 z-10 bg-background">
                    <TableRow>
                      <TableHead>Property ID</TableHead>
                      <TableHead>User ID</TableHead>
                      <TableHead>Rating</TableHead>
                      <TableHead>Comment</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {reviews.map((r) => (
                      <TableRow key={r.id} className={r.is_hidden ? "opacity-50" : ""}>
                        <TableCell className="font-mono text-xs">{r.property_id?.slice(0, 8) || 'N/A'}...</TableCell>
                        <TableCell className="font-mono text-xs">{r.reviewer_id?.slice(0, 8) || 'N/A'}...</TableCell>
                        <TableCell>
                          <span className="flex items-center gap-1">
                            <Star className="w-3 h-3 fill-yellow-400 text-yellow-400" />
                            {r.rating}
                          </span>
                        </TableCell>
                        <TableCell className="max-w-xs truncate text-sm">{r.comment || "—"}</TableCell>
                        <TableCell>
                          {r.is_hidden ? (
                            <Badge variant="outline" className="text-red-600">Hidden</Badge>
                          ) : (
                            <Badge variant="outline" className="text-green-600">Visible</Badge>
                          )}
                        </TableCell>
                        <TableCell>
                          <div className="flex justify-end gap-1">
                            {r.is_hidden ? (
                              <Button size="sm" variant="outline" onClick={() => unhideReview(r.id)}>
                                <Eye className="w-3 h-3" />
                        </Button>
                    ) : (
                              <Button size="sm" variant="destructive" onClick={() => hideReview(r.id)}>
                                <EyeOff className="w-3 h-3" />
                      </Button>
                    )}
                            <Button size="sm" variant="destructive" onClick={() => deleteItem("property_reviews", r.id)}>
                              <Trash2 className="w-3 h-3" />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                    {reviews.length === 0 && (
                      <TableRow>
                        <TableCell colSpan={6} className="text-center text-muted-foreground py-8">
                          No reviews found
                        </TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
              </div>
            </Card>
          </TabsContent>

          {/* SUPPORT TAB */}
          <TabsContent value="support">
            <div className="grid gap-6">
              {/* Special Notification Generator */}
              <Card className="p-6">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 mb-4">
                  <div>
                    <h2 className="text-lg font-semibold flex items-center gap-2">
                      <Megaphone className="w-4 h-4" />
                      Special Notification Generator
                    </h2>
                    <p className="text-sm text-muted-foreground mt-1">
                      Send targeted in-app and mobile push announcements to users.
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    {pushTokenStats !== undefined && (
                      <Badge variant="outline" className="text-xs">
                        {pushTokenStats.active} active device{pushTokenStats.active !== 1 ? "s" : ""} registered
                      </Badge>
                    )}
                    <Badge variant="outline">Admin / Staff</Badge>
                  </div>
                </div>

                <div className="grid gap-3 md:grid-cols-2">
                  <div className="space-y-2">
                    <p className="text-sm font-medium">Audience</p>
                    <Select
                      value={specialNotificationAudience}
                      onValueChange={(value) => setSpecialNotificationAudience(value as SpecialNotificationAudience)}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Choose audience" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">All users</SelectItem>
                        <SelectItem value="customers">Customers only</SelectItem>
                        <SelectItem value="hosts">Hosts only</SelectItem>
                        <SelectItem value="staff">Staff only</SelectItem>
                        <SelectItem value="custom">Custom user IDs</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-2">
                    <p className="text-sm font-medium">Delivery</p>
                    <Select
                      value={specialNotificationDelivery}
                      onValueChange={(value) => setSpecialNotificationDelivery(value as SpecialNotificationDelivery)}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Choose delivery" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="both">Push + In-app</SelectItem>
                        <SelectItem value="push_only">Push only</SelectItem>
                        <SelectItem value="in_app_only">In-app only</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-2 md:col-span-2">
                    <p className="text-sm font-medium">Title</p>
                    <Input
                      value={specialNotificationTitle}
                      onChange={(event) => setSpecialNotificationTitle(event.target.value)}
                      maxLength={120}
                      placeholder="Example: Limited offer on weekend stays"
                    />
                  </div>

                  <div className="space-y-2 md:col-span-2">
                    <p className="text-sm font-medium">Message</p>
                    <Textarea
                      value={specialNotificationBody}
                      onChange={(event) => setSpecialNotificationBody(event.target.value)}
                      maxLength={500}
                      rows={4}
                      placeholder="Write the notification message that should be sent to users."
                    />
                  </div>

                  {specialNotificationAudience === "custom" && (
                    <div className="space-y-2 md:col-span-2">
                      <p className="text-sm font-medium">Custom user IDs</p>
                      <Input
                        value={specialNotificationCustomUserIds}
                        onChange={(event) => setSpecialNotificationCustomUserIds(event.target.value)}
                        placeholder="uuid-1, uuid-2, uuid-3"
                      />
                      <p className="text-xs text-muted-foreground">
                        Separate user IDs by comma, space, or new line.
                      </p>
                    </div>
                  )}

                  <div className="space-y-2">
                    <p className="text-sm font-medium">Notification type</p>
                    <Input
                      value={specialNotificationType}
                      onChange={(event) => setSpecialNotificationType(event.target.value)}
                      maxLength={64}
                      placeholder="special"
                    />
                  </div>

                  <div className="space-y-2">
                    <p className="text-sm font-medium">Deep link (optional)</p>
                    <Input
                      value={specialNotificationDeepLink}
                      onChange={(event) => setSpecialNotificationDeepLink(event.target.value)}
                      maxLength={250}
                      placeholder="/support or merry360x://offers"
                    />
                  </div>
                </div>

                <div className="flex justify-end mt-4">
                  <Button onClick={sendSpecialNotification} disabled={sendingSpecialNotification}>
                    {sendingSpecialNotification ? (
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    ) : (
                      <Send className="w-4 h-4 mr-2" />
                    )}
                    Send special notification
                  </Button>
                </div>
              </Card>

              {/* Ticket Activity Logs */}
              <TicketActivityLogs limit={100} filterStorageKey="ticket_activity_filter_admin_dashboard" />

              {/* Support Tickets */}
              <Card className="p-6">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 mb-4">
                  <h2 className="text-lg font-semibold">Support & Dispute Resolution</h2>
                  <Select value={ticketStatus} onValueChange={setTicketStatus}>
                    <SelectTrigger className="w-40">
                      <SelectValue placeholder="All tickets" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All</SelectItem>
                      <SelectItem value="open">Open</SelectItem>
                      <SelectItem value="in_progress">In Progress</SelectItem>
                      <SelectItem value="resolved">Resolved</SelectItem>
                      <SelectItem value="closed">Closed</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="rounded-lg border bg-muted/20 p-4 mb-4">
                  <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
                    <div>
                      <div className="flex items-center gap-2 mb-1">
                        <AlertTriangle className="w-4 h-4 text-amber-600" />
                        <h3 className="font-medium">Recent post-booking disputes</h3>
                        <Badge variant={openPostBookingDisputesCount > 0 ? "destructive" : "secondary"}>
                          {openPostBookingDisputesCount} open
                        </Badge>
                      </div>
                      <p className="text-sm text-muted-foreground">
                        Support can monitor new disputes here and jump into the post-booking console to intervene.
                      </p>
                    </div>
                    <Button size="sm" variant="outline" onClick={() => navigate("/admin/post-booking")}>
                      <Shield className="w-4 h-4 mr-2" />
                      Open Post-Booking Console
                    </Button>
                  </div>

                  <div className="space-y-3 mt-4">
                    {isPostBookingOverviewLoading && recentPostBookingDisputes.length === 0 && (
                      <p className="text-sm text-muted-foreground">Loading recent disputes...</p>
                    )}

                    {!isPostBookingOverviewLoading && recentPostBookingDisputes.length === 0 && (
                      <p className="text-sm text-muted-foreground">No post-booking disputes yet.</p>
                    )}

                    {recentPostBookingDisputes.map((dispute) => {
                      const detailPreview = dispute.details || dispute.admin_notes || dispute.resolution || "No additional notes yet.";

                      return (
                        <div key={dispute.id} className="rounded-lg border bg-background/80 p-3">
                          <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-2 mb-1">
                                <StatusBadge status={dispute.status} />
                                <span className="font-medium text-sm">
                                  {humanizeAdminLabel(dispute.reason) || "Post-booking dispute"}
                                </span>
                              </div>
                              <p className="text-sm text-muted-foreground line-clamp-2">{detailPreview}</p>
                              <p className="text-xs text-muted-foreground mt-2">
                                {new Date(dispute.created_at).toLocaleString()} · Booking: {dispute.booking_id.slice(0, 8)}... · Dispute: {dispute.id.slice(0, 8)}...
                              </p>
                            </div>
                            <Button size="sm" variant="outline" onClick={() => navigate("/admin/post-booking")}>
                              Review
                            </Button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

              <div className="space-y-3">
                {tickets.map((t) => {
                  const parsed = parseResponse(t.response);
                  return (
                  <div key={t.id} className="border rounded-lg p-4 hover:bg-muted/30 transition-colors cursor-pointer" onClick={() => openRespondDialog(t)}>
                    <div className="flex flex-col md:flex-row md:items-start justify-between gap-3">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1">
                          <h4 className="font-medium">{t.subject}</h4>
                          <StatusBadge status={t.status} />
                          {t.priority && (
                            <Badge variant="outline" className={t.priority === "high" ? "text-red-600" : ""}>
                              {t.priority}
                            </Badge>
                          )}
                        </div>
                        <p className="text-sm text-muted-foreground mb-2 line-clamp-2">{t.message}</p>
                        {t.response && (
                          <div className="bg-green-50 dark:bg-green-950/30 p-2 rounded text-sm border-l-2 border-green-500">
                            <span className="font-medium text-green-700 dark:text-green-400">
                              {parsed.name || "Support"}:
                            </span>{" "}
                            <span className="text-muted-foreground line-clamp-1">{parsed.message}</span>
                          </div>
                        )}
                        <p className="text-xs text-muted-foreground mt-2">
                          {new Date(t.created_at).toLocaleString()} · User: {t.user_id?.slice(0, 8) || 'Guest'}...
                        </p>
                      </div>
                      <div className="flex gap-2" onClick={(e) => e.stopPropagation()}>
                        <Button size="sm" variant="outline" onClick={() => openRespondDialog(t)}>
                          <Eye className="h-4 w-4 mr-1" />
                          View
                        </Button>
                        {t.status !== "resolved" && t.status !== "closed" && (
                          <Select onValueChange={(v) => updateTicketStatus(t.id, v)}>
                            <SelectTrigger className="w-32 h-8">
                              <SelectValue placeholder="Status" />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="in_progress">In Progress</SelectItem>
                              <SelectItem value="resolved">Resolved</SelectItem>
                              <SelectItem value="closed">Close</SelectItem>
                            </SelectContent>
                          </Select>
                        )}
                      </div>
                  </div>
                </div>
                  );
                })}
                {tickets.length === 0 && (
                  <p className="text-muted-foreground text-center py-8">No support tickets found</p>
                )}
              </div>
            </Card>
            </div>
          </TabsContent>

          {/* SAFETY TAB */}
          <TabsContent value="safety">
            <div className="grid md:grid-cols-2 gap-6">
              <Card className="p-6">
                <div className="flex items-center justify-between mb-4">
                  <h2 className="text-lg font-semibold">Incident Reports</h2>
                  <Badge variant="outline">{incidents.filter((i) => i.status === "open").length} open</Badge>
                </div>

                <div className="space-y-3 max-h-96 overflow-y-auto">
                  {incidents.map((i) => (
                    <div key={i.id} className="border rounded p-3">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-2 mb-1">
                            <span className="font-medium text-sm">{i.incident_type}</span>
                            <Badge
                              variant="outline"
                              className={
                                i.severity === "high"
                                  ? "text-red-600"
                                  : i.severity === "medium"
                                  ? "text-yellow-600"
                                  : ""
                              }
                            >
                              {i.severity}
                            </Badge>
                            <StatusBadge status={i.status} />
                          </div>
                          <p className="text-sm text-muted-foreground line-clamp-2">{i.description}</p>
                          {i.resolution && (
                            <p className="text-xs mt-1 text-green-600">Resolution: {i.resolution}</p>
                          )}
                        </div>
                        {i.status === "open" && (
                          <Button size="sm" onClick={() => resolveIncident(i)}>
                            Resolve
                          </Button>
                        )}
                      </div>
                    </div>
                  ))}
                  {incidents.length === 0 && <p className="text-muted-foreground">No incidents</p>}
                </div>
        </Card>

              <Card className="p-6">
                <div className="flex items-center justify-between mb-4">
                  <h2 className="text-lg font-semibold">Blacklisted Users</h2>
                  <Button size="sm" onClick={addToBlacklist}>
                    <Ban className="w-3 h-3 mr-1" /> Add
                  </Button>
      </div>

                <div className="space-y-2 max-h-96 overflow-y-auto">
                  {blacklist.map((b) => (
                    <div key={b.id} className="flex items-center justify-between p-3 border rounded">
                      <div>
                        <p className="text-sm font-mono">{b.user_id?.slice(0, 12) || 'Unknown'}...</p>
                        <p className="text-xs text-muted-foreground">{b.reason}</p>
                      </div>
                      <Button size="sm" variant="outline" onClick={() => removeFromBlacklist(b.id)}>
                        Remove
                      </Button>
                    </div>
                  ))}
                  {blacklist.length === 0 && <p className="text-muted-foreground">No blacklisted users</p>}
                </div>
              </Card>
            </div>
          </TabsContent>

          {/* REPORTS TAB */}
          <TabsContent value="reports">
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4 mb-6">
              <Card className="p-4">
                <h4 className="text-sm text-muted-foreground mb-2">Booking Statistics</h4>
                <div className="space-y-1 text-sm">
                  <div className="flex justify-between">
                    <span>Total</span>
                    <span className="font-medium">{metrics?.bookings_total ?? 0}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Pending</span>
                    <span className="font-medium text-yellow-600">{metrics?.bookings_pending ?? 0}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Confirmed</span>
                    <span className="font-medium text-green-600">{metrics?.bookings_confirmed ?? 0}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Completed</span>
                    <span className="font-medium text-blue-600">{metrics?.bookings_completed ?? 0}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Cancelled</span>
                    <span className="font-medium text-red-600">{metrics?.bookings_cancelled ?? 0}</span>
                  </div>
                </div>
              </Card>

              <Card className="p-4">
                <h4 className="text-sm text-muted-foreground mb-2">Listings Overview</h4>
                <div className="space-y-1 text-sm">
                  <div className="flex justify-between">
                    <span>Properties</span>
                    <span className="font-medium">
                      {metrics?.properties_published ?? 0} / {metrics?.properties_total ?? 0}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span>Featured</span>
                    <span className="font-medium text-primary">{metrics?.properties_featured ?? 0}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Tours</span>
                    <span className="font-medium">
                      {metrics?.tours_published ?? 0} / {metrics?.tours_total ?? 0}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span>Vehicles</span>
                    <span className="font-medium">
                      {metrics?.transport_vehicles_published ?? 0} / {metrics?.transport_vehicles_total ?? 0}
                    </span>
                  </div>
                </div>
              </Card>

              <Card className="p-4">
                <h4 className="text-sm text-muted-foreground mb-2">Support Metrics</h4>
                <div className="space-y-1 text-sm">
                  <div className="flex justify-between">
                    <span>Total Tickets</span>
                    <span className="font-medium">{metrics?.tickets_total ?? 0}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Open</span>
                    <span className="font-medium text-yellow-600">{metrics?.tickets_open ?? 0}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>In Progress</span>
                    <span className="font-medium text-blue-600">{metrics?.tickets_in_progress ?? 0}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Resolved</span>
                    <span className="font-medium text-green-600">{metrics?.tickets_resolved ?? 0}</span>
                  </div>
                </div>
              </Card>

              <Card className="p-4">
                <h4 className="text-sm text-muted-foreground mb-2">User Breakdown</h4>
                <div className="space-y-1 text-sm">
                  <div className="flex justify-between">
                    <span>Total Users</span>
                    <span className="font-medium">{metrics?.users_total ?? 0}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Hosts</span>
                    <span className="font-medium">{metrics?.hosts_total ?? 0}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Suspended</span>
                    <span className="font-medium text-red-600">{metrics?.users_suspended ?? 0}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Blacklisted</span>
                    <span className="font-medium text-red-600">{metrics?.blacklist_count ?? 0}</span>
                  </div>
                </div>
              </Card>

              <Card className="p-4">
                <h4 className="text-sm text-muted-foreground mb-2">Content Stats</h4>
                <div className="space-y-1 text-sm">
                  <div className="flex justify-between">
                    <span>Reviews</span>
                    <span className="font-medium">{metrics?.reviews_total ?? 0}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Hidden Reviews</span>
                    <span className="font-medium text-red-600">{reviews.filter((r) => r.is_hidden).length}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Cart Items</span>
                    <span className="font-medium">{metrics?.orders_total ?? 0}</span>
                  </div>
                </div>
              </Card>

              <Card className="p-4">
                <h4 className="text-sm text-muted-foreground mb-2">Safety Metrics</h4>
                <div className="space-y-1 text-sm">
                  <div className="flex justify-between">
                    <span>Total Incidents</span>
                    <span className="font-medium">{metrics?.incidents_total ?? 0}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Open Incidents</span>
                    <span className="font-medium text-yellow-600">{metrics?.incidents_open ?? 0}</span>
                  </div>
                </div>
              </Card>
            </div>

            <Card className="p-6">
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-semibold">Export Reports</h3>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button variant="outline" onClick={exportOverviewBookingsCsv}>
                  <Download className="w-4 h-4 mr-2" /> Bookings CSV
                </Button>
                <Button variant="outline" onClick={exportOverviewRevenueReport}>
                  <Download className="w-4 h-4 mr-2" /> Revenue Report
                </Button>
                <Button variant="outline" onClick={exportOverviewUserReport}>
                  <Download className="w-4 h-4 mr-2" /> User Report
                </Button>
                <Button variant="outline" onClick={exportOverviewHostPerformance}>
                  <Download className="w-4 h-4 mr-2" /> Host Performance
                </Button>
              </div>
              <p className="text-xs text-muted-foreground mt-2">Exports download immediately as CSV or text reports.</p>
            </Card>
          </TabsContent>

          {/* LEGAL CONTENT TAB */}
          <TabsContent value="legal-content">
            <Card className="p-6">
              <div className="flex items-center justify-between mb-6">
                <h3 className="text-lg font-semibold">Manage Legal Content</h3>
                <Select
                  value={legalContentType}
                  onValueChange={(v: 'privacy_policy' | 'terms_and_conditions' | 'safety_guidelines' | 'refund_policy' | 'eula') => setLegalContentType(v)}
                >
                  <SelectTrigger className="w-[200px]">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="privacy_policy">Privacy Policy</SelectItem>
                    <SelectItem value="terms_and_conditions">Terms & Conditions</SelectItem>
                    <SelectItem value="safety_guidelines">Safety Guidelines</SelectItem>
                    <SelectItem value="refund_policy">Refund & Cancellation</SelectItem>
                    <SelectItem value="eula">EULA</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <Alert className="mb-4">
                <AlertCircle className="w-4 h-4" />
                <AlertDescription>
                  Write your content with double line breaks to separate sections. Each paragraph will become a section in the formatted output.
                </AlertDescription>
              </Alert>

              <div className="space-y-4">
                <div>
                  <label className="text-sm font-medium mb-2 block">
                    {legalContentType === 'privacy_policy' ? 'Privacy Policy' : 
                     legalContentType === 'terms_and_conditions' ? 'Terms and Conditions' :
                     legalContentType === 'safety_guidelines' ? 'Safety Guidelines' :
                     legalContentType === 'refund_policy' ? 'Refund & Cancellation Policy' : 'End User License Agreement'} Content
                  </label>
                  <textarea
                    className="w-full min-h-[400px] p-4 rounded-md border border-input bg-background text-sm font-mono"
                    value={legalContent}
                    onChange={(e) => setLegalContent(e.target.value)}
                    placeholder={`Enter content here...\n\nEach paragraph separated by double line breaks will become a section.`}
                  />
                </div>

                <div className="flex gap-2 justify-end">
                  <Button
                    variant="outline"
                    onClick={() => {
                      localStorage.removeItem(legalDraftStorageKey);
                      if (legalContentData?.content) {
                        const sections = legalContentData.content.sections || [];
                        setLegalContent(sections.map((s: any) => s.text).join('\n\n'));
                      } else {
                        setLegalContent("");
                      }
                    }}
                  >
                    <RefreshCw className="w-4 h-4 mr-2" />
                    Reset
                  </Button>
                  <Button
                    onClick={saveLegalContent}
                    disabled={savingLegal}
                  >
                    {savingLegal ? "Saving..." : "Save Changes"}
                  </Button>
                </div>
              </div>

              {legalContentData && (
                <div className="mt-6 pt-6 border-t">
                  <p className="text-xs text-muted-foreground">
                    Last updated: {legalContentData.updated_at ? new Date(legalContentData.updated_at).toLocaleString() : 'Never'}
                  </p>
                </div>
              )}
            </Card>
          </TabsContent>

          {/* REFERRALS TAB */}
          <TabsContent value="affiliates">
            <Card>
              <CardHeader>
                <CardTitle>Referral Program</CardTitle>
                <CardDescription>
                  Manage referrer applications and monitor performance
                </CardDescription>
              </CardHeader>
              <CardContent>
                <AffiliatesManagement />
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>

        {/* Support Chat Dialog */}
        <Dialog open={!!respondingTicket} onOpenChange={(open) => !open && setRespondingTicket(null)}>
          <DialogContent className="max-w-lg max-h-[85vh] p-0 overflow-hidden">
            {respondingTicket && (
              <SupportChat
                ticket={{
                  id: respondingTicket.id,
                  user_id: respondingTicket.user_id,
                  subject: respondingTicket.subject,
                  message: respondingTicket.message,
                  category: respondingTicket.category,
                  status: respondingTicket.status,
                  priority: respondingTicket.priority,
                  created_at: respondingTicket.created_at,
                }}
                userType="staff"
                onClose={() => setRespondingTicket(null)}
                onStatusChange={(status) => {
                  setRespondingTicket((prev) => prev ? { ...prev, status } : null);
                  refetchTickets();
                }}
              />
            )}
          </DialogContent>
        </Dialog>

        {/* Document Viewer Modal */}
        <Dialog open={!!viewingDocument} onOpenChange={(open) => !open && setViewingDocument(null)}>
          <DialogContent className="max-w-4xl max-h-[90vh] overflow-hidden flex flex-col">
            <DialogHeader>
              <DialogTitle>{viewingDocument?.title || 'Document Viewer'}</DialogTitle>
              <DialogDescription>View uploaded document or image</DialogDescription>
            </DialogHeader>
            <div className="flex-1 overflow-auto">
              {viewingDocument && (
                <div className="relative">
                  <img 
                    src={viewingDocument.url} 
                    alt={viewingDocument.title}
                    className="w-full h-auto rounded-lg"
                  />
                </div>
              )}
            </div>
            <div className="flex gap-2 pt-4 border-t">
              <Button
                variant="outline"
                className="flex-1"
                onClick={() => viewingDocument && window.open(viewingDocument.url, '_blank')}
              >
                <Download className="w-4 h-4 mr-2" />
                Download / Open in New Tab
              </Button>
              <Button
                variant="outline"
                onClick={() => setViewingDocument(null)}
              >
                Close
              </Button>
            </div>
          </DialogContent>
        </Dialog>

        {/* Suspend Host Confirmation Dialog */}
        <Dialog open={!!suspendingHost} onOpenChange={(open) => !open && setSuspendingHost(null)}>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2 text-destructive">
                <UserX className="w-5 h-5" />
                Suspend & Reject Host Application
              </DialogTitle>
              <DialogDescription>This action will suspend the user and reject their application</DialogDescription>
            </DialogHeader>
            <div className="space-y-4 py-4">
              <div className="bg-destructive/10 border border-destructive/20 rounded-lg p-3">
                <p className="text-sm font-medium text-destructive">⚠️ Warning: This action will:</p>
                <ul className="text-sm text-destructive/90 mt-2 ml-4 space-y-1 list-disc">
                  <li>Suspend the user's account</li>
                  <li>Reject their host application</li>
                  <li>Remove any host privileges</li>
                  <li>Prevent them from accessing the platform</li>
                </ul>
              </div>
              <p className="text-sm text-muted-foreground">
                <strong>Reason:</strong> ID photo and selfie photo do not match the same person (identity verification failed).
              </p>
              <p className="text-sm">
                Make sure you have contacted the applicant to confirm before proceeding with suspension.
              </p>
            </div>
            <div className="flex gap-2 justify-end">
              <Button
                variant="outline"
                onClick={() => setSuspendingHost(null)}
              >
                Cancel
              </Button>
              <Button
                variant="destructive"
                onClick={async () => {
                  if (!suspendingHost) return;
                  const app = applications.find((a: any) => a.id === suspendingHost);
                  if (app) {
                    await suspendUser(
                      app.user_id, 
                      app.id, 
                      'Identity verification failed: National ID and selfie photos do not match the same person. Account suspended for security reasons.'
                    );
                    setSuspendingHost(null);
                    setContactedHosts(prev => {
                      const newSet = new Set(prev);
                      newSet.delete(suspendingHost);
                      return newSet;
                    });
                  }
                }}
              >
                <Ban className="w-4 h-4 mr-2" />
                Confirm Suspension
              </Button>
            </div>
          </DialogContent>
        </Dialog>

        {/* BOOKING DETAILS DIALOG */}
        <Dialog open={bookingDetailsOpen} onOpenChange={setBookingDetailsOpen}>
          <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <span>Booking Details</span>
                {selectedBooking && (
                  <Badge variant="outline" className="font-mono text-xs">{selectedBooking.id.slice(0, 8).toUpperCase()}</Badge>
                )}
              </DialogTitle>
              <DialogDescription>Complete booking information and guest details</DialogDescription>
            </DialogHeader>
            {selectedBooking && (
              <div className="space-y-4">
                {/* Show bulk order info if this is part of a cart order */}
                {selectedBooking.order_id && orderBookings.length > 1 && (
                  <div className="border rounded-lg overflow-hidden">
                    <div className="flex items-center justify-between px-4 py-3 bg-muted/30 border-b">
                      <div className="flex items-center gap-2">
                        <span className="text-lg">🛒</span>
                        <div>
                          <p className="text-sm font-semibold">Cart Order ({orderBookings.length} items)</p>
                          <p className="text-xs text-muted-foreground font-mono">{selectedBooking.order_id.slice(0, 16)}...</p>
                        </div>
                      </div>
                      <p className="text-base font-bold text-green-600">
                        {formatMoney(
                          toRwfAmount(
                            Number(
                              selectedBooking.checkout_requests?.total_amount ||
                                orderBookings.reduce((sum, b) => sum + Number(b.total_price || 0), 0)
                            ),
                            String(selectedBooking.checkout_requests?.currency || selectedBooking.currency || "RWF")
                          ),
                          "RWF"
                        )}
                      </p>
                    </div>
                    
                    {/* List all items in the order */}
                    <div className="divide-y">
                      {orderBookings.map((item) => {
                        let itemName = "Unknown Item";
                        let hostName = "N/A";
                        let itemIcon = "📦";
                        
                        if (item.booking_type === "property" && item.properties) {
                          itemName = item.properties.title;
                          itemIcon = "🏠";
                        } else if (item.booking_type === "tour" && item.tour_packages) {
                          itemName = item.tour_packages.title;
                          itemIcon = "🗺️";
                        } else if (item.booking_type === "transport" && item.transport_vehicles) {
                          itemName = `${item.transport_vehicles.title} (${item.transport_vehicles.vehicle_type})`;
                          itemIcon = "🚗";
                        }
                        
                        // Get host name from profiles relation
                        if (item.profiles?.full_name) {
                          hostName = item.profiles.full_name;
                        }
                        
                        const isCurrentItem = item.id === selectedBooking.id;
                        
                        return (
                          <div 
                            key={item.id} 
                            className={`p-3 ${isCurrentItem ? 'bg-primary/5' : 'hover:bg-muted/30'}`}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="flex items-start gap-2 flex-1 min-w-0">
                                <div className={`w-8 h-8 rounded flex items-center justify-center text-base ${
                                  item.booking_type === 'property' ? 'bg-blue-100 dark:bg-blue-900/30' :
                                  item.booking_type === 'tour' ? 'bg-green-100 dark:bg-green-900/30' :
                                  'bg-orange-100 dark:bg-orange-900/30'
                                }`}>
                                  {itemIcon}
                                </div>
                                <div className="flex-1 min-w-0">
                                  <p className="font-medium text-sm truncate">{itemName}</p>
                                  <div className="flex items-center gap-2 text-xs text-muted-foreground mt-0.5">
                                    <span>Host: {hostName}</span>
                                    <span>•</span>
                                    <Badge variant={item.status === 'confirmed' ? 'default' : 'secondary'} className="text-xs h-4 px-1.5">
                                      {item.status}
                                    </Badge>
                                  </div>
                                </div>
                              </div>
                              <div className="flex items-center gap-1.5 shrink-0">
                                <span className="font-semibold text-sm whitespace-nowrap">
                                  {formatMoney(
                                    toRwfAmount(
                                      Number(item.total_price || 0),
                                      String(
                                        item.booking_type === "property" && item.properties?.currency
                                          ? item.properties.currency
                                          : item.booking_type === "tour" && item.tour_packages?.currency
                                            ? item.tour_packages.currency
                                            : item.booking_type === "transport" && item.transport_vehicles?.currency
                                              ? item.transport_vehicles.currency
                                              : item.currency || "RWF"
                                      )
                                    ),
                                    "RWF"
                                  )}
                                </span>
                                {isCurrentItem && (
                                  <Badge variant="outline" className="text-xs h-4 px-1.5 bg-primary/10">Current</Badge>
                                )}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
                
                {/* Show item details based on booking type */}
                {selectedBooking.booking_type === "property" && selectedBooking.properties && (
                  <div className="border rounded-lg overflow-hidden">
                    <div className="px-4 py-2 bg-blue-50 dark:bg-blue-900/20 border-b">
                      <h3 className="font-semibold text-sm flex items-center gap-2">🏠 Property Booking</h3>
                    </div>
                    <div className="p-4 flex items-start gap-4">
                      {selectedBooking.properties.images?.[0] && (
                        <img
                          src={selectedBooking.properties.images[0]}
                          alt={selectedBooking.properties.title}
                          className="w-20 h-20 rounded-lg object-cover"
                        />
                      )}
                      <div>
                        <p className="font-medium">{selectedBooking.properties.title}</p>
                        <p className="text-xs text-muted-foreground font-mono mt-1">{selectedBooking.property_id?.slice(0, 16)}...</p>
                      </div>
                    </div>
                  </div>
                )}
                {selectedBooking.booking_type === "tour" && selectedBooking.tour_packages && (
                  <div className="border rounded-lg overflow-hidden">
                    <div className="px-4 py-2 bg-green-50 dark:bg-green-900/20 border-b">
                      <h3 className="font-semibold text-sm flex items-center gap-2">🗺️ Tour Booking</h3>
                    </div>
                    <div className="p-4">
                      <p className="font-medium">{selectedBooking.tour_packages.title}</p>
                      <p className="text-sm text-muted-foreground">{selectedBooking.tour_packages.city}, {selectedBooking.tour_packages.country}</p>
                      <p className="text-xs text-muted-foreground font-mono mt-1">{selectedBooking.tour_id?.slice(0, 16)}...</p>
                    </div>
                  </div>
                )}
                {selectedBooking.booking_type === "transport" && selectedBooking.transport_vehicles && (
                  <div className="border rounded-lg overflow-hidden">
                    <div className="px-4 py-2 bg-orange-50 dark:bg-orange-900/20 border-b">
                      <h3 className="font-semibold text-sm flex items-center gap-2">🚗 Transport Booking</h3>
                    </div>
                    <div className="p-4">
                      <p className="font-medium">{selectedBooking.transport_vehicles.title}</p>
                      <p className="text-sm text-muted-foreground">{selectedBooking.transport_vehicles.vehicle_type}</p>
                      <p className="text-xs text-muted-foreground font-mono mt-1">{selectedBooking.transport_id?.slice(0, 16)}...</p>
                    </div>
                  </div>
                )}
                {/* Fallback for old bookings without booking_type */}
                {!selectedBooking.booking_type && selectedBooking.properties && (
                  <div className="border rounded-lg overflow-hidden">
                    <div className="px-4 py-2 bg-blue-50 dark:bg-blue-900/20 border-b">
                      <h3 className="font-semibold text-sm">🏠 Property Booking</h3>
                    </div>
                    <div className="p-4 flex items-start gap-4">
                      {selectedBooking.properties.images?.[0] && (
                        <img
                          src={selectedBooking.properties.images[0]}
                          alt={selectedBooking.properties.title}
                          className="w-20 h-20 rounded-lg object-cover"
                        />
                      )}
                      <div>
                        <p className="font-medium">{selectedBooking.properties.title}</p>
                        <p className="text-xs text-muted-foreground font-mono mt-1">{selectedBooking.property_id?.slice(0, 16)}...</p>
                      </div>
                    </div>
                  </div>
                )}
                
                {/* Booking Status & IDs */}
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                  <div className="p-3 bg-muted/30 rounded-lg">
                    <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Booking Status</p>
                    <div className="mt-1"><StatusBadge status={selectedBooking.status} /></div>
                  </div>
                  <div className="p-3 bg-muted/30 rounded-lg">
                    <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Payment</p>
                    <div className="mt-1"><PaymentStatusBadge status={selectedBooking.payment_status} /></div>
                  </div>
                  <div className="p-3 bg-muted/30 rounded-lg">
                    <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Booking Channel</p>
                    <div className="mt-1">
                      {selectedBooking.booking_source === "external" ? (
                        <Badge className="bg-purple-100 text-purple-800 dark:bg-purple-950 dark:text-purple-300 border-purple-300 text-xs font-semibold">
                          EXTERNAL BOOKING
                        </Badge>
                      ) : (
                        <Badge variant="outline" className="text-xs font-medium">
                          ONLINE (WEBSITE)
                        </Badge>
                      )}
                    </div>
                  </div>
                  <div className="p-3 bg-muted/30 rounded-lg">
                    <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Payment Source</p>
                    <div className="mt-1">
                      {selectedBooking.payment_source === "external" ? (
                        <Badge variant="secondary" className="text-xs font-medium text-purple-700 dark:text-purple-300">
                          External / Offline
                        </Badge>
                      ) : (
                        <Badge variant="secondary" className="text-xs font-medium">
                          Online Gateway
                        </Badge>
                      )}
                    </div>
                  </div>
                  {selectedBooking.order_id && (
                    <div className="p-3 bg-muted/30 rounded-lg col-span-2">
                      <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Order ID</p>
                      <p className="font-mono text-xs mt-1">{selectedBooking.order_id}</p>
                    </div>
                  )}
                  {selectedBooking.external_reference && (
                    <div className="p-3 bg-purple-50/50 dark:bg-purple-950/20 border border-purple-200 dark:border-purple-900 rounded-lg col-span-2">
                      <p className="text-xs font-medium text-purple-700 dark:text-purple-300 uppercase tracking-wide">External Reference / Slip</p>
                      <p className="font-mono text-xs font-semibold text-purple-900 dark:text-purple-200 mt-1">{selectedBooking.external_reference}</p>
                    </div>
                  )}
                </div>

                {/* External Booking Audit Details (if recorded by admin) */}
                {selectedBooking.booking_source === "external" && (
                  <div className="border border-purple-200 dark:border-purple-900 bg-purple-50/20 dark:bg-purple-950/10 rounded-lg p-3.5 space-y-2">
                    <p className="text-xs font-semibold text-purple-800 dark:text-purple-300 flex items-center gap-1.5">
                      <Shield className="w-3.5 h-3.5" />
                      External Booking Audit Record
                    </p>
                    <div className="grid grid-cols-2 md:grid-cols-3 gap-3 text-xs">
                      <div>
                        <span className="text-muted-foreground">Payment Date: </span>
                        <span className="font-medium">
                          {selectedBooking.payment_date
                            ? new Date(selectedBooking.payment_date).toLocaleDateString()
                            : selectedBooking.created_at
                            ? new Date(selectedBooking.created_at).toLocaleDateString()
                            : "—"}
                        </span>
                      </div>
                      <div>
                        <span className="text-muted-foreground">Recorded By: </span>
                        <span className="font-medium font-mono">
                          {selectedBooking.recorded_by?.slice(0, 8) || "Admin"}
                        </span>
                      </div>
                      <div>
                        <span className="text-muted-foreground">Recorded At: </span>
                        <span className="font-medium">
                          {selectedBooking.created_at ? new Date(selectedBooking.created_at).toLocaleString() : "—"}
                        </span>
                      </div>
                    </div>
                    {selectedBooking.internal_notes && (
                      <div className="pt-1.5 border-t border-purple-100 dark:border-purple-900/50">
                        <span className="text-muted-foreground text-xs font-medium">Internal Notes: </span>
                        <p className="text-xs mt-0.5 text-foreground">{selectedBooking.internal_notes}</p>
                      </div>
                    )}
                  </div>
                )}

                {/* Guest Information */}
                <div className="border rounded-lg overflow-hidden">
                  <div className="px-4 py-2 bg-muted/30 border-b">
                    <h3 className="font-semibold text-sm flex items-center gap-2">
                      <User className="w-4 h-4" /> Guest Information
                    </h3>
                  </div>
                  <div className="p-4">
                    <div className="grid grid-cols-2 gap-4">
                      <div className="flex items-center gap-2">
                        <User className="w-4 h-4 text-muted-foreground" />
                        <div>
                          <p className="text-xs text-muted-foreground">Name</p>
                          <p className="font-medium">
                            {selectedBooking.is_guest_booking 
                              ? selectedBooking.guest_name || "Guest"
                              : (selectedBooking.profiles?.nickname || selectedBooking.profiles?.full_name || selectedBooking.guest_name || "User")}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <Mail className="w-4 h-4 text-muted-foreground" />
                        <div>
                          <p className="text-xs text-muted-foreground">Email</p>
                          <p className="text-sm truncate">
                            {selectedBooking.is_guest_booking
                              ? selectedBooking.guest_email || "N/A"
                              : selectedBooking.profiles?.email || selectedBooking.guest_email || "N/A"}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <Phone className="w-4 h-4 text-muted-foreground" />
                        <div>
                          <p className="text-xs text-muted-foreground">Phone</p>
                          <p className="text-sm">
                            {selectedBooking.is_guest_booking
                              ? selectedBooking.guest_phone || "N/A"
                              : selectedBooking.profiles?.phone || selectedBooking.guest_phone || "N/A"}
                          </p>
                        </div>
                      </div>
                      <div>
                        <p className="text-xs text-muted-foreground">Guest Type</p>
                        <Badge variant="outline" className="mt-1">
                          {selectedBooking.is_guest_booking ? "Guest Booking" : "Registered User"}
                        </Badge>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Stay Details */}
                <div className="border rounded-lg overflow-hidden">
                  <div className="px-4 py-2 bg-muted/30 border-b">
                    <h3 className="font-semibold text-sm flex items-center gap-2">
                      <Calendar className="w-4 h-4" /> Stay Details
                    </h3>
                  </div>
                  <div className="p-4">
                    <div className="grid grid-cols-3 gap-4">
                      <div>
                        <p className="text-xs text-muted-foreground">Check-in</p>
                        <p className="font-medium">{selectedBooking.check_in}</p>
                      </div>
                      <div>
                        <p className="text-xs text-muted-foreground">Check-out</p>
                        <p className="font-medium">{selectedBooking.check_out}</p>
                      </div>
                      <div>
                        <p className="text-xs text-muted-foreground">Guests</p>
                        <p className="font-medium">{selectedBooking.guests}</p>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Payment Information */}
                <div className="border rounded-lg overflow-hidden">
                  <div className="px-4 py-2 bg-muted/30 border-b">
                    <h3 className="font-semibold text-sm flex items-center gap-2">
                      <Wallet className="w-4 h-4" /> Payment Information
                    </h3>
                  </div>
                  <div className="p-4">
                    {(() => {
                      const listingSourceCurrency =
                        selectedBooking.booking_type === "property" && selectedBooking.properties?.currency
                          ? selectedBooking.properties.currency
                          : selectedBooking.booking_type === "tour" && selectedBooking.tour_packages?.currency
                            ? selectedBooking.tour_packages.currency
                            : selectedBooking.booking_type === "transport" && selectedBooking.transport_vehicles?.currency
                              ? selectedBooking.transport_vehicles.currency
                              : selectedBooking.currency || "RWF";

                      const serviceType: "accommodation" | "tour" | "transport" =
                        selectedBooking.booking_type === "property"
                          ? "accommodation"
                          : selectedBooking.booking_type === "tour"
                            ? "tour"
                            : "transport";

                      const displayCurrency = "RWF";

                      const checkoutItems = selectedBooking.checkout_requests?.metadata?.items;
                      const bookingTypeForItem = String(selectedBooking.booking_type || "").toLowerCase();
                      const targetReferenceId = bookingTypeForItem === "property"
                        ? selectedBooking.property_id
                        : bookingTypeForItem === "tour"
                          ? selectedBooking.tour_id
                          : ((selectedBooking as any).airport_transfer_pricing_id || selectedBooking.transport_id);
                      const allowedItemTypes = bookingTypeForItem === "property"
                        ? ["property"]
                        : bookingTypeForItem === "tour"
                          ? ["tour", "tour_package"]
                          : ["transport_vehicle", "transport", "airport_transfer_pricing", "transport_route", "transport_service"];

                      const matchedItem = Array.isArray(checkoutItems) && targetReferenceId
                        ? checkoutItems.find((item: any) => {
                            const itemType = String(item?.item_type || "").toLowerCase();
                            const itemReferenceId = String(item?.reference_id || "");
                            if (!allowedItemTypes.includes(itemType)) return false;
                            if (itemReferenceId === String(targetReferenceId)) return true;
                            if ((selectedBooking as any).airport_transfer_pricing_id && itemReferenceId === String((selectedBooking as any).airport_transfer_pricing_id)) return true;
                            if ((selectedBooking as any).external_reference && String((selectedBooking as any).external_reference).includes(itemReferenceId)) return true;
                            if (selectedBooking.transport_id && itemReferenceId === String(selectedBooking.transport_id)) return true;
                            return false;
                          })
                        : null;

                      const bookingPrice = Number(selectedBooking.total_price || 0);
                      const checkoutAmount = Math.max(
                        0,
                        bookingPrice > 0 ? bookingPrice : Number(selectedBooking.checkout_requests?.total_amount || 0)
                      );
                      const paidCurrency = String(
                        matchedItem?.calculated_price_currency || selectedBooking.currency || selectedBooking.checkout_requests?.currency || listingSourceCurrency || "RWF"
                      );

                      const matchedItemQuantity = Math.max(1, Number(matchedItem?.quantity || 1));
                      const matchedItemPrice = Number(matchedItem?.price || 0);
                      const matchedItemDiscount = Math.max(0, Number(matchedItem?.discount_applied || 0));
                      const discountRaw = matchedItem
                        ? matchedItemDiscount
                        : Math.max(0, Number(selectedBooking.checkout_requests?.metadata?.discount_amount || 0));

                      const listingAfterDiscountRaw = matchedItem
                        ? Math.max(0, (matchedItemPrice * matchedItemQuantity) - matchedItemDiscount)
                        : bookingPrice > 0
                          ? Math.max(0, bookingPrice / (1 + getGuestFeePercent(serviceType) / 100))
                          : checkoutAmount > 0
                            ? Math.max(0, checkoutAmount / (1 + getGuestFeePercent(serviceType) / 100))
                            : 0;

                      const listingBeforeDiscountRaw = listingAfterDiscountRaw + discountRaw;
                      const beforeDiscountBreakdown = calculateBookingFinancialsFromDiscountedListing(
                        listingBeforeDiscountRaw,
                        serviceType
                      );
                      const afterDiscountBreakdown = calculateBookingFinancialsFromDiscountedListing(
                        listingAfterDiscountRaw,
                        serviceType
                      );

                      const actualListingPrice = convertAdminCurrency(
                        Number(listingBeforeDiscountRaw || 0),
                        paidCurrency,
                        displayCurrency
                      );
                      const afterPlatformFees = convertAdminCurrency(
                        Number(beforeDiscountBreakdown.guestTotal || 0),
                        paidCurrency,
                        displayCurrency
                      );
                      const afterDiscount = convertAdminCurrency(
                        Number(afterDiscountBreakdown.guestTotal || 0),
                        paidCurrency,
                        displayCurrency
                      );
                      const discountValue = convertAdminCurrency(
                        Number(discountRaw || 0),
                        paidCurrency,
                        displayCurrency
                      );
                      const hostFeeValue = convertAdminCurrency(
                        Number(afterDiscountBreakdown.hostFee || 0),
                        paidCurrency,
                        displayCurrency
                      );
                      const hostEarned = convertAdminCurrency(
                        Number(afterDiscountBreakdown.hostNetEarnings || 0),
                        paidCurrency,
                        displayCurrency
                      );

                      const paymentMethodRaw = String(
                        selectedBooking.checkout_requests?.payment_method || selectedBooking.payment_method || "not_specified"
                      );
                      const paymentMethodLabel = paymentMethodRaw
                        .replace(/_/g, " ")
                        .replace(/\bmomo\b/gi, "MoMo")
                        .replace(/\bmtn\b/gi, "MTN")
                        .replace(/\bairtel\b/gi, "Airtel")
                        .replace(/\bvisa\b/gi, "Visa")
                        .replace(/\bmastercard\b/gi, "Mastercard")
                        .replace(/\bbank transfer\b/gi, "Bank Transfer")
                        .replace(/\b\w/g, (char) => char.toUpperCase());

                      return (
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <p className="text-xs text-muted-foreground">Actual Listing Price ({String(displayCurrency).toUpperCase()})</p>
                        <p className="text-xl font-bold text-primary">
                          {formatMoney(Number(actualListingPrice || 0), displayCurrency)}
                        </p>
                      </div>
                      <div>
                        <p className="text-xs text-muted-foreground">After Platform Fees ({String(displayCurrency).toUpperCase()})</p>
                        <p className="text-xl font-bold text-foreground">
                          {formatMoney(Number(afterPlatformFees || 0), displayCurrency)}
                        </p>
                      </div>
                      <div>
                        <p className="text-xs text-muted-foreground">After Discount ({String(displayCurrency).toUpperCase()})</p>
                        <p className="text-xl font-bold text-green-600">
                          {formatMoney(Number(afterDiscount || 0), displayCurrency)}
                        </p>
                        {discountValue > 0 ? (
                          <p className="text-xs text-muted-foreground mt-1">
                            Discount applied: {formatMoney(Number(discountValue || 0), displayCurrency)}
                          </p>
                        ) : null}
                      </div>
                      <div>
                        <p className="text-xs text-muted-foreground">After Host Fees ({String(displayCurrency).toUpperCase()})</p>
                        <p className="text-xl font-bold text-emerald-600">
                          {formatMoney(Number(hostEarned || 0), displayCurrency)}
                        </p>
                        <p className="text-xs text-muted-foreground mt-1">
                          Host fee deducted: {formatMoney(Number(hostFeeValue || 0), displayCurrency)}
                        </p>
                      </div>
                      <div>
                        <p className="text-xs text-muted-foreground">Payment Method</p>
                        <p className="text-sm font-medium">{paymentMethodLabel || "Not specified"}</p>
                      </div>
                    </div>
                      );
                    })()}
                  </div>
                </div>

                {/* Show refund information for cancelled paid bookings */}
                {refundInfo && selectedBooking.status === 'cancelled' && selectedBooking.payment_status === 'paid' && (
                  <div className="border rounded-lg overflow-hidden border-yellow-300">
                    <div className="px-4 py-2 bg-yellow-50 dark:bg-yellow-900/20 border-b border-yellow-200">
                      <h3 className="font-semibold text-sm flex items-center gap-2 text-yellow-700">
                        <DollarSign className="w-4 h-4" />
                        Refund Information
                      </h3>
                    </div>
                    <div className="p-4 bg-yellow-50/50">
                      <div className="grid grid-cols-3 gap-4 mb-3">
                        <div>
                          <p className="text-xs text-muted-foreground">Refund Amount</p>
                          <p className="text-lg font-bold text-yellow-700">
                            {formatMoney(refundInfo.refundAmount, refundInfo.currency)}
                          </p>
                        </div>
                        <div>
                          <p className="text-xs text-muted-foreground">Percentage</p>
                          <p className="text-lg font-bold">{refundInfo.refundPercentage}%</p>
                        </div>
                        <div>
                          <p className="text-xs text-muted-foreground">Policy</p>
                          <Badge variant="outline" className="mt-1">{refundInfo.policyType}</Badge>
                        </div>
                      </div>
                      <p className="text-xs text-muted-foreground">{refundInfo.description}</p>
                    </div>
                  </div>
                )}

                {selectedBooking.special_requests && (
                  <div className="border rounded-lg overflow-hidden">
                    <div className="px-4 py-2 bg-muted/30 border-b">
                      <h3 className="font-semibold text-sm">Special Requests</h3>
                    </div>
                    <div className="p-4">
                      <p className="text-sm text-muted-foreground">{selectedBooking.special_requests}</p>
                    </div>
                  </div>
                )}

                {/* Meta Information */}
                <div className="grid grid-cols-2 gap-3">
                  <div className="p-3 bg-muted/30 rounded-lg">
                    <p className="text-xs text-muted-foreground">Created</p>
                    <p className="text-sm font-medium">{new Date(selectedBooking.created_at).toLocaleString()}</p>
                  </div>
                  {selectedBooking.host_id && (
                    <div className="p-3 bg-muted/30 rounded-lg">
                      <p className="text-xs text-muted-foreground">Host</p>
                      <p className="text-sm font-medium">{selectedBooking.host_profile?.full_name || "N/A"}</p>
                      <p className="font-mono text-xs text-muted-foreground">{selectedBooking.host_id.slice(0, 12)}...</p>
                    </div>
                  )}
                </div>

                {/* Action Buttons */}
                <div className="flex gap-2 pt-2 border-t">
                  <Button 
                    variant="outline" 
                    className="flex-1"
                    onClick={() => exportBooking(selectedBooking)}
                  >
                    <Download className="w-4 h-4 mr-2" />
                    Export Booking
                  </Button>
                  {(selectedBooking.status === "completed" || selectedBooking.status === "confirmed") && (
                    <Button 
                      variant="outline" 
                      className="flex-1"
                      onClick={() => exportReceipt(selectedBooking)}
                    >
                      <FileText className="w-4 h-4 mr-2" />
                      Export Receipt
                    </Button>
                  )}
                </div>
              </div>
            )}
          </DialogContent>
        </Dialog>

        {/* Application Details Dialog */}
        <Dialog open={applicationDetailsOpen} onOpenChange={setApplicationDetailsOpen}>
          <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Application Details</DialogTitle>
              <DialogDescription>
                Complete application information for host registration
              </DialogDescription>
            </DialogHeader>
            {selectedApplication && (
              <div className="space-y-6">
                {/* Applicant Information */}
                <div className="border-t pt-4">
                  <h3 className="font-semibold mb-3">Applicant Information</h3>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <p className="text-sm text-muted-foreground">Full Name</p>
                      <p className="text-sm font-medium">{selectedApplication.full_name || selectedApplication.profiles?.full_name || 'N/A'}</p>
                    </div>
                    <div>
                      <p className="text-sm text-muted-foreground">Email</p>
                      <p className="text-sm">{selectedApplication.profiles?.email || 'N/A'}</p>
                    </div>
                    <div>
                      <p className="text-sm text-muted-foreground">Phone</p>
                      <p className="text-sm">{selectedApplication.phone || 'N/A'}</p>
                    </div>
                    <div>
                      <p className="text-sm text-muted-foreground">Type</p>
                      <Badge variant="outline">{selectedApplication.applicant_type || 'individual'}</Badge>
                    </div>
                    <div>
                      <p className="text-sm text-muted-foreground">Status</p>
                      {selectedApplication.status === 'approved' && !selectedApplication.profile_complete ? (
                        <Badge variant="secondary">pending (profile incomplete)</Badge>
                      ) : (
                        <Badge>{selectedApplication.status}</Badge>
                      )}
                    </div>
                    <div>
                      <p className="text-sm text-muted-foreground">Profile Completion</p>
                      <Badge variant={selectedApplication.profile_complete ? "default" : "secondary"}>
                        {selectedApplication.profile_complete ? 'Complete' : 'Incomplete'}
                      </Badge>
                    </div>
                    <div className="col-span-2">
                      <p className="text-sm text-muted-foreground mb-2">Services Offered</p>
                      <div className="flex gap-2 flex-wrap">
                        {selectedApplication.service_types && selectedApplication.service_types.length > 0 ? (
                          selectedApplication.service_types.map((service, idx) => (
                            <Badge key={idx} variant="secondary" className="capitalize">{service}</Badge>
                          ))
                        ) : (
                          <span className="text-sm text-muted-foreground">Not specified yet</span>
                        )}
                      </div>
                    </div>
                    <div className="col-span-2">
                      <p className="text-sm text-muted-foreground">National ID Number</p>
                      <p className="text-sm font-mono">{selectedApplication.national_id_number || 'N/A'}</p>
                    </div>
                    <div className="col-span-2">
                      <p className="text-sm text-muted-foreground">About</p>
                      <p className="text-sm">{selectedApplication.about || 'No description provided'}</p>
                    </div>
                  </div>
                </div>

                {/* Business Information (if business) */}
                {selectedApplication.applicant_type === 'business' && (
                  <div className="border-t pt-4">
                    <h3 className="font-semibold mb-3">Business Information</h3>
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <p className="text-sm text-muted-foreground">Business Name</p>
                        <p className="text-sm font-medium">{selectedApplication.business_name || 'N/A'}</p>
                      </div>
                      <div>
                        <p className="text-sm text-muted-foreground">Business TIN</p>
                        <p className="text-sm font-mono">{selectedApplication.business_tin || 'N/A'}</p>
                      </div>
                    </div>
                  </div>
                )}

                {/* Hosting Location */}
                <div className="border-t pt-4">
                  <h3 className="font-semibold mb-3">Hosting Information</h3>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="col-span-2">
                      <p className="text-sm text-muted-foreground">Hosting Location</p>
                      <p className="text-sm">{selectedApplication.hosting_location || 'N/A'}</p>
                    </div>
                    <div className="col-span-2">
                      <p className="text-sm text-muted-foreground">Service Types</p>
                      <div className="flex gap-2 flex-wrap mt-1">
                        {selectedApplication.service_types && selectedApplication.service_types.length > 0 ? (
                          selectedApplication.service_types.map((service, idx) => (
                            <Badge key={idx} variant="secondary">{service}</Badge>
                          ))
                        ) : (
                          <p className="text-sm">No services specified</p>
                        )}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Listing Preview */}
                {selectedApplication.listing_title && (
                  <div className="border-t pt-4">
                    <h3 className="font-semibold mb-3">Listing Preview</h3>
                    <div className="grid grid-cols-2 gap-4">
                      <div className="col-span-2">
                        <p className="text-sm text-muted-foreground">Title</p>
                        <p className="text-sm font-medium">{selectedApplication.listing_title}</p>
                      </div>
                      <div className="col-span-2">
                        <p className="text-sm text-muted-foreground">Location</p>
                        <p className="text-sm">{selectedApplication.listing_location || 'N/A'}</p>
                      </div>
                      {selectedApplication.listing_property_type && (
                        <>
                          <div>
                            <p className="text-sm text-muted-foreground">Property Type</p>
                            <p className="text-sm">{selectedApplication.listing_property_type}</p>
                          </div>
                          <div>
                            <p className="text-sm text-muted-foreground">Price per Night</p>
                            <p className="text-sm font-medium">
                              {formatMoney(selectedApplication.listing_price_per_night || 0, selectedApplication.listing_currency || 'RWF')}
                            </p>
                          </div>
                          <div>
                            <p className="text-sm text-muted-foreground">Max Guests</p>
                            <p className="text-sm">{selectedApplication.listing_max_guests || 'N/A'}</p>
                          </div>
                          <div>
                            <p className="text-sm text-muted-foreground">Bedrooms</p>
                            <p className="text-sm">{selectedApplication.listing_bedrooms || 'N/A'}</p>
                          </div>
                        </>
                      )}
                      {selectedApplication.listing_description && (
                        <div className="col-span-2">
                          <p className="text-sm text-muted-foreground">Description</p>
                          <p className="text-sm">{selectedApplication.listing_description}</p>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* Amenities */}
                {selectedApplication.listing_amenities && selectedApplication.listing_amenities.length > 0 && (
                  <div className="border-t pt-4">
                    <h3 className="font-semibold mb-3">Amenities</h3>
                    <div className="flex gap-2 flex-wrap">
                      {selectedApplication.listing_amenities.map((amenity, idx) => (
                        <Badge key={idx} variant="outline">{amenity}</Badge>
                      ))}
                    </div>
                  </div>
                )}

                {/* Images */}
                {selectedApplication.listing_images && selectedApplication.listing_images.length > 0 && (
                  <div className="border-t pt-4">
                    <h3 className="font-semibold mb-3">Listing Images</h3>
                    <div className="grid grid-cols-3 gap-2">
                      {selectedApplication.listing_images.map((imageUrl, idx) => (
                        <img
                          key={idx}
                          src={imageUrl}
                          alt={`Listing image ${idx + 1}`}
                          className="w-full h-32 object-cover rounded-md border"
                          onClick={() => setViewingDocument({ url: imageUrl, title: `Image ${idx + 1}` })}
                          style={{ cursor: 'pointer' }}
                        />
                      ))}
                    </div>
                  </div>
                )}

                {/* Documents */}
                <div className="border-t pt-4">
                  <h3 className="font-semibold mb-3">Documents</h3>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    {selectedApplication.national_id_photo_url ? (
                      <div className="space-y-2">
                        <p className="text-sm text-muted-foreground">National ID / Passport</p>
                        <img
                          src={selectedApplication.national_id_photo_url}
                          alt="National ID"
                          className="w-full h-32 object-cover rounded-md border cursor-pointer hover:opacity-80 transition"
                          onClick={() => setViewingDocument({ 
                            url: selectedApplication.national_id_photo_url!, 
                            title: 'National ID' 
                          })}
                        />
                      </div>
                    ) : (
                      <div className="space-y-2">
                        <p className="text-sm text-muted-foreground">National ID / Passport</p>
                        <p className="text-sm text-muted-foreground italic">Not uploaded</p>
                      </div>
                    )}
                    {selectedApplication.selfie_photo_url && (
                      <div className="space-y-2">
                        <p className="text-sm text-muted-foreground">Selfie Photo</p>
                        <img
                          src={selectedApplication.selfie_photo_url}
                          alt="Selfie"
                          className="w-full h-32 object-cover rounded-md border cursor-pointer hover:opacity-80 transition"
                          onClick={() => setViewingDocument({ 
                            url: selectedApplication.selfie_photo_url!, 
                            title: 'Selfie Photo' 
                          })}
                        />
                      </div>
                    )}
                    {selectedApplication.tour_license_url && (
                      <div className="space-y-2">
                        <p className="text-sm text-muted-foreground">Tour Guide License</p>
                        <img
                          src={selectedApplication.tour_license_url}
                          alt="Tour License"
                          className="w-full h-32 object-cover rounded-md border cursor-pointer hover:opacity-80 transition"
                          onClick={() => setViewingDocument({ 
                            url: selectedApplication.tour_license_url!, 
                            title: 'Tour Guide License' 
                          })}
                        />
                      </div>
                    )}
                    {selectedApplication.rdb_certificate_url && (
                      <div className="space-y-2">
                        <p className="text-sm text-muted-foreground">RDB Certificate</p>
                        <img
                          src={selectedApplication.rdb_certificate_url}
                          alt="RDB Certificate"
                          className="w-full h-32 object-cover rounded-md border cursor-pointer hover:opacity-80 transition"
                          onClick={() => setViewingDocument({ 
                            url: selectedApplication.rdb_certificate_url!, 
                            title: 'RDB Certificate' 
                          })}
                        />
                      </div>
                    )}
                  </div>
                </div>

                {/* Timestamps */}
                <div className="border-t pt-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <p className="text-sm text-muted-foreground">Applied On</p>
                      <p className="text-sm">{new Date(selectedApplication.created_at).toLocaleString()}</p>
                    </div>
                    {selectedApplication.updated_at && (
                      <div>
                        <p className="text-sm text-muted-foreground">Last Updated</p>
                        <p className="text-sm">{new Date(selectedApplication.updated_at).toLocaleString()}</p>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}
          </DialogContent>
        </Dialog>

        {/* User Details Dialog */}
        <Dialog open={userDetailsOpen} onOpenChange={setUserDetailsOpen}>
          <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>User Details</DialogTitle>
              <DialogDescription>
                Complete user account information
              </DialogDescription>
            </DialogHeader>
            {selectedUser && (
              <div className="space-y-6">
                {/* Status Badges */}
                <div className="flex gap-2 flex-wrap">
                  {selectedUser.is_suspended ? (
                    <Badge variant="destructive">Suspended</Badge>
                  ) : selectedUser.is_verified ? (
                    <Badge variant="outline" className="text-green-600 border-green-600">Verified</Badge>
                  ) : (
                    <Badge variant="outline">Active</Badge>
                  )}
                  {(rolesByUserId.get(selectedUser.user_id) ?? []).map((r) => (
                    <Badge key={r} variant={r === "admin" ? "default" : "secondary"}>{r}</Badge>
                  ))}
                </div>

                <div className="border-t pt-4">
                  <h3 className="font-semibold mb-3 flex items-center gap-2">
                    <User className="w-4 h-4" /> Account Information
                  </h3>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="col-span-2">
                      <p className="text-sm text-muted-foreground">User ID</p>
                      <p className="font-mono text-xs break-all">{selectedUser.user_id}</p>
                    </div>
                    <div>
                      <p className="text-sm text-muted-foreground">Full Name</p>
                      <p className="text-sm font-medium">{selectedUser.full_name || 'N/A'}</p>
                    </div>
                    <div>
                      <p className="text-sm text-muted-foreground">Email</p>
                      <p className="text-sm">{selectedUser.email || 'N/A'}</p>
                    </div>
                    <div>
                      <p className="text-sm text-muted-foreground">Phone</p>
                      <p className="text-sm">{selectedUser.phone || 'N/A'}</p>
                    </div>
                    <div>
                      <p className="text-sm text-muted-foreground">Account Status</p>
                      <p className="text-sm">{selectedUser.is_suspended ? 'Suspended' : selectedUser.is_verified ? 'Verified' : 'Active'}</p>
                    </div>
                    <div>
                      <p className="text-sm text-muted-foreground">Account Created</p>
                      <p className="text-sm">{new Date(selectedUser.created_at).toLocaleString()}</p>
                    </div>
                    {selectedUser.last_sign_in_at && (
                      <div>
                        <p className="text-sm text-muted-foreground">Last Sign In</p>
                        <p className="text-sm">{new Date(selectedUser.last_sign_in_at).toLocaleString()}</p>
                      </div>
                    )}
                  </div>
                </div>

                {/* User Bookings Summary */}
                <div className="border-t pt-4">
                  <h3 className="font-semibold mb-3 flex items-center gap-2">
                    <Calendar className="w-4 h-4" /> Booking History
                  </h3>
                  {(() => {
                    const userBookings = bookings.filter(b => b.guest_id === selectedUser.user_id);
                    const totalSpent = userBookings.reduce((sum, b) => sum + (b.total_price || 0), 0);
                    const confirmedBookings = userBookings.filter(b => b.status === 'confirmed').length;
                    return (
                      <div className="grid grid-cols-3 gap-4">
                        <div className="text-center p-3 bg-muted/50 rounded-lg">
                          <p className="text-2xl font-bold">{userBookings.length}</p>
                          <p className="text-xs text-muted-foreground">Total Bookings</p>
                        </div>
                        <div className="text-center p-3 bg-muted/50 rounded-lg">
                          <p className="text-2xl font-bold">{confirmedBookings}</p>
                          <p className="text-xs text-muted-foreground">Confirmed</p>
                        </div>
                        <div className="text-center p-3 bg-muted/50 rounded-lg">
                          <p className="text-lg font-bold">{formatMoney(totalSpent, 'RWF')}</p>
                          <p className="text-xs text-muted-foreground">Total Spent</p>
                        </div>
                      </div>
                    );
                  })()}
                </div>

                {/* Quick Actions */}
                <div className="border-t pt-4">
                  <h3 className="font-semibold mb-3">Quick Actions</h3>
                  <div className="flex gap-2">
                    {selectedUser.is_suspended ? (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          unsuspendUser(selectedUser.user_id);
                          setUserDetailsOpen(false);
                        }}
                      >
                        <CheckCircle className="w-4 h-4 mr-2" /> Activate User
                      </Button>
                    ) : (
                      <Button
                        variant="destructive"
                        size="sm"
                        onClick={() => {
                          suspendUser(selectedUser.user_id);
                          setUserDetailsOpen(false);
                        }}
                      >
                        <Ban className="w-4 h-4 mr-2" /> Suspend User
                      </Button>
                    )}
                    {selectedUser.email && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => window.open(`mailto:${selectedUser.email}`, '_blank')}
                      >
                        <Mail className="w-4 h-4 mr-2" /> Send Email
                      </Button>
                    )}
                  </div>
                </div>
              </div>
            )}
          </DialogContent>
        </Dialog>

        {/* ADD EXTERNAL BOOKING DIALOG */}
        <AdminAddExternalBookingDialog
          open={addExternalBookingOpen}
          onOpenChange={setAddExternalBookingOpen}
          onBookingCreated={async () => {
            await Promise.all([refetchBookings(), refetchMetrics()]);
          }}
        />
      </main>

      <Footer />
    </div>
  );
}
