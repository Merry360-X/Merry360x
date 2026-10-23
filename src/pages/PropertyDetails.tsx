import { startTransition, useCallback, useEffect, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { useTranslation } from "react-i18next";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/hooks/use-toast";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useFavorites } from "@/hooks/useFavorites";
import { ArrowLeft, BadgeCheck, Ban, BedDouble, CalendarIcon, Car, ChevronLeft, ChevronRight, DoorOpen, Heart, MapPin, Plane, Star, User, Users } from "lucide-react";
import { amenityByValue } from "@/lib/amenities";
import PropertyCard from "@/components/PropertyCard";
import { formatMoney } from "@/lib/money";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { isVideoUrl } from "@/lib/media";
import { optimizeCloudinaryImage } from "@/lib/cloudinary";
import { logError, uiErrorMessage } from "@/lib/ui-errors";
import { extractNeighborhood } from "@/lib/location";
import { useTripCart } from "@/hooks/useTripCart";
import { usePreferences } from "@/hooks/usePreferences";
import { useFxRates } from "@/hooks/useFxRates";
import { convertAmount } from "@/lib/fx";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { format } from "date-fns";
import HostSocialActions from "@/components/HostSocialActions";
import PropertyMap from "@/components/PropertyMap";

type PropertyRow = {
  id: string;
  title: string;
  location: string;
  address?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  lat?: number | null;
  lng?: number | null;
  price_per_night: number;
  price_per_month?: number | null;
  available_for_monthly_rental?: boolean | null;
  monthly_only_listing?: boolean | null;
  property_type: string | null;
  rating: number | null;
  review_count: number | null;
  images: string[] | null;
  main_image?: string | null;
  description: string | null;
  is_published: boolean | null;
  host_id: string;
  max_guests: number;
  currency: string | null;
  amenities: string[] | null;
  bedrooms: number | null;
  bathrooms: number | null;
  beds: number | null;
  cancellation_policy: string | null;
  weekly_discount?: number | null;
  monthly_discount?: number | null;
  check_in_time?: string | null;
  check_out_time?: string | null;
  smoking_allowed?: boolean | null;
  events_allowed?: boolean | null;
  pets_allowed?: boolean | null;
  conference_room_price?: number | null;
  conference_room_capacity?: number | null;
  conference_room_duration_hours?: number | null;
  conference_room_equipment?: string[] | null;
  breakfast_available?: boolean | null;
  breakfast_price_per_night?: number | null;
  hotel_id?: string | null;
};

type LinkedRoomRow = {
  id: string;
  title: string;
  location: string;
  price_per_night: number;
  price_per_month?: number | null;
  monthly_only_listing?: boolean | null;
  currency: string | null;
  property_type: string | null;
  images: string[] | null;
  bedrooms?: number | null;
  beds?: number | null;
  max_guests?: number | null;
};

const fetchProperty = async (id: string) => {
  const { data, error } = await supabase
    .from("properties")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (error) throw error;
  return data as PropertyRow | null;
};

const DATE_ONLY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

const formatDateOnlyLocal = (date: Date) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

const parseDateParamLocal = (value?: string | null) => {
  if (!value) return null;

  if (DATE_ONLY_PATTERN.test(value)) {
    const [yearText, monthText, dayText] = value.split("-");
    const year = Number(yearText);
    const month = Number(monthText);
    const day = Number(dayText);
    const parsed = new Date(year, month - 1, day);
    parsed.setHours(0, 0, 0, 0);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  }

  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return null;
  return parsed;
};

const isoToday = () => formatDateOnlyLocal(new Date());
const isoTomorrow = () => {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  return formatDateOnlyLocal(d);
};

const TOUR_RECOMMENDATION_PHRASES = [
  "Don't just stay — explore.",
  "Your adventure starts here.",
  "Turn your stay into unforgettable memories.",
  "Step out and discover the best local experiences.",
  "More than a room — an experience.",
  "Explore top tours just minutes away.",
  "Guests who stay here love these experiences.",
  "Make every day of your stay an adventure.",
  "Stay here. Experience more.",
  "Discover what's beyond your door.",
];

const TRANSPORT_RECOMMENDATION_PHRASES = [
  "Arrive stress-free. Your ride is ready.",
  "From airport to comfort — smoothly.",
  "No waiting. No stress. Just ride.",
  "Secure your transport in one click.",
  "Travel smart. Move with confidence.",
  "Your journey, handled.",
  "Book your stay. We'll handle the ride.",
  "Comfortable, reliable transport at your service.",
  "Skip the hassle — add transport now.",
  "Move easily during your stay.",
];

const BUNDLE_RECOMMENDATION_PHRASES = [
  "Complete your trip in one place.",
  "One stay. One ride. One adventure.",
  "Most guests book transport and tours together.",
  "Everything your trip needs — right here.",
  "Plan once. Enjoy everything.",
  "Travel made simple.",
];

const phraseSeed = (value: string) => {
  let seed = 0;
  for (let i = 0; i < value.length; i += 1) {
    seed = (seed * 31 + value.charCodeAt(i)) >>> 0;
  }
  return seed;
};

const parseReviewedByPrefix = (comment: string | null | undefined) => {
  const rawComment = String(comment || "").trim();
  const reviewedByMatch = rawComment.match(/reviewed\s+by\s+([^.!?:\n]+)[.!?:\-\s]*/i);
  const inferredName = reviewedByMatch ? String(reviewedByMatch[1] || "").trim() : "";
  const cleanedComment = reviewedByMatch
    ? (rawComment.replace(reviewedByMatch[0], "").trim() || null)
    : (rawComment || null);
  return { inferredName, cleanedComment };
};

export default function PropertyDetails() {
  const { t } = useTranslation();
  const params = useParams();
  const propertyId = params.id;
  const [searchParams] = useSearchParams();
  const checkInParam = searchParams.get("start") || searchParams.get("checkIn");
  const checkOutParam = searchParams.get("end") || searchParams.get("checkOut");
  const hasExplicitStayDates = Boolean(checkInParam || checkOutParam);
  const navigate = useNavigate();
  const { user } = useAuth();
  const { toast } = useToast();
  const qc = useQueryClient();
  const { toggleFavorite, checkFavorite } = useFavorites();
  const { addToCart, guestCart, isGuest } = useTripCart();
  const { currency: preferredCurrency } = usePreferences();
  const { usdRates } = useFxRates();

  const [checkIn, setCheckIn] = useState<Date | undefined>(() => {
    if (!checkInParam) return new Date();
    const parsed = parseDateParamLocal(checkInParam);
    return parsed ?? new Date();
  });
  const [checkOut, setCheckOut] = useState<Date | undefined>(() => {
    const start = parseDateParamLocal(checkInParam) ?? new Date();
    const end = parseDateParamLocal(checkOutParam);

    if (end && !Number.isNaN(end.getTime()) && end > start) return end;

    const fallback = new Date(start);
    fallback.setDate(fallback.getDate() + 1);
    return fallback;
  });
  const [usePoints, setUsePoints] = useState(false);
  const [viewerOpen, setViewerOpen] = useState(false);
  const [viewerIdx, setViewerIdx] = useState(0);
  const [addedAddOn, setAddedAddOn] = useState(false);
  const [isFavorited, setIsFavorited] = useState(false);
  const [guests, setGuests] = useState(() => {
    const direct = Number(searchParams.get("guests") || 0);
    const adults = Number(searchParams.get("adults") || 0);
    const children = Number(searchParams.get("children") || 0);
    const inferred = direct > 0 ? direct : adults + children;
    return inferred > 0 ? inferred : 1;
  });
  const [booking, setBooking] = useState(false);
  const [checkInCalendarOpen, setCheckInCalendarOpen] = useState(false);
  const [checkOutCalendarOpen, setCheckOutCalendarOpen] = useState(false);
  const [breakfastPlan, setBreakfastPlan] = useState<"no_breakfast" | "with_breakfast">(() => {
    const withBreakfastParam = searchParams.get("withBreakfast") === "1";
    return withBreakfastParam ? "with_breakfast" : "no_breakfast";
  });

  const { data: myPoints = 0 } = useQuery({
    queryKey: ["loyalty_points", user?.id],
    enabled: Boolean(user?.id),
    queryFn: async () => {
      const { data, error } = await supabase
        .from("profiles")
        .select("loyalty_points")
        .eq("user_id", user!.id)
        .maybeSingle();
      if (error) return 0;
      return Number((data as { loyalty_points?: number | null } | null)?.loyalty_points ?? 0);
    },
  });

  const { data, isLoading, isError } = useQuery({
    queryKey: ["property", propertyId],
    queryFn: () => fetchProperty(propertyId as string),
    enabled: Boolean(propertyId),
    staleTime: 1000 * 60 * 3, // 3 minutes for property details
    gcTime: 1000 * 60 * 15, // 15 minutes cache
    refetchOnWindowFocus: true,
  });

  const [isResolvingFallback, setIsResolvingFallback] = useState(false);

  useEffect(() => {
    let active = true;
    if (!isLoading && !isError && !data && propertyId) {
      setIsResolvingFallback(true);
      (async () => {
        try {
          // 1. Check if ID exists in 'tours' table
          const { data: tourData } = await (supabase.from("tours") as any)
            .select("id")
            .eq("id", propertyId)
            .maybeSingle();

          if (!active) return;
          if (tourData?.id) {
            navigate(`/tours/${propertyId}`, { replace: true });
            return;
          }

          // 2. Check if ID exists in 'tour_packages' table
          const { data: pkgData } = await (supabase.from("tour_packages") as any)
            .select("id")
            .eq("id", propertyId)
            .maybeSingle();

          if (!active) return;
          if (pkgData?.id) {
            navigate(`/tours/${propertyId}`, { replace: true });
            return;
          }

          // 3. Check if ID exists in 'transport_vehicles' table
          const { data: vehicleData } = await (supabase.from("transport_vehicles") as any)
            .select("id")
            .eq("id", propertyId)
            .maybeSingle();

          if (!active) return;
          if (vehicleData?.id) {
            navigate(`/transport`, { replace: true });
            return;
          }
        } catch (e) {
          console.error("Universal listing fallback check error:", e);
        } finally {
          if (active) setIsResolvingFallback(false);
        }
      })();
    } else {
      setIsResolvingFallback(false);
    }
    return () => {
      active = false;
    };
  }, [isLoading, isError, data, propertyId, navigate]);

  const isHotelListing = useMemo(
    () => String(data?.property_type || "").trim().toLowerCase() === "hotel",
    [data?.property_type]
  );

  const { data: linkedRooms = [], isLoading: isLoadingLinkedRooms } = useQuery({
    queryKey: ["property-linked-rooms", data?.id, data?.host_id, data?.location],
    enabled: Boolean(data?.id && data?.host_id && isHotelListing),
    staleTime: 1000 * 60 * 2,
    gcTime: 1000 * 60 * 10,
    queryFn: async () => {
      const property = data as PropertyRow;
      const baseSelect =
        "id, title, location, price_per_night, price_per_month, monthly_only_listing, currency, property_type, images, bedrooms, beds, max_guests, is_published, host_id, created_at";

      const fallbackToHostRooms = async () => {
        const { data: fallbackRows, error: fallbackError } = await supabase
          .from("properties")
          .select(baseSelect)
          .eq("is_published", true)
          .eq("host_id", property.host_id)
          .eq("location", property.location)
          .neq("id", property.id)
          .order("created_at", { ascending: false })
          .limit(24);

        if (fallbackError) throw fallbackError;

        const roomHints = ["room", "suite", "studio"];
        return ((fallbackRows ?? []) as any[])
          .filter((row) => {
            const propertyType = String(row?.property_type || "").toLowerCase();
            const title = String(row?.title || "").toLowerCase();
            return (
              propertyType.includes("room") ||
              propertyType.includes("suite") ||
              roomHints.some((hint) => title.includes(hint))
            );
          })
          .slice(0, 12) as LinkedRoomRow[];
      };

      const { data: byHotelIdRows, error: byHotelIdError } = await supabase
        .from("properties")
        .select(`${baseSelect}, hotel_id`)
        .eq("is_published", true)
        .eq("hotel_id", property.id)
        .neq("id", property.id)
        .order("created_at", { ascending: false })
        .limit(24);

      if (!byHotelIdError) {
        return ((byHotelIdRows ?? []) as LinkedRoomRow[]).slice(0, 12);
      }

      const msg = String(byHotelIdError?.message || "").toLowerCase();
      const details = String(byHotelIdError?.details || "").toLowerCase();
      const missingHotelIdColumn =
        msg.includes("hotel_id") || details.includes("hotel_id") || String(byHotelIdError?.code || "") === "42703";

      if (!missingHotelIdColumn) throw byHotelIdError;

      return fallbackToHostRooms();
    },
  });

  const { data: hostProfile } = useQuery({
    queryKey: ["host-profile", data?.host_id],
    enabled: Boolean(data?.host_id),
    staleTime: 1000 * 60 * 5, // 5 minutes - host info changes rarely
    gcTime: 1000 * 60 * 20,
    queryFn: async () => {
      const hostId = String(data?.host_id ?? "");
      if (!hostId) return null;

      const { data: prof, error } = await supabase
        .from("profiles")
        .select("user_id, full_name, nickname, avatar_url, bio, created_at")
        .eq("user_id", hostId)
        .maybeSingle();

      if (error) throw error;

      return prof as
        | {
          user_id: string;
          full_name: string | null;
          nickname?: string | null;
          avatar_url: string | null;
          bio: string | null;
          created_at: string;
        }
        | null;
    },
  });

  const { data: hostVerified } = useQuery({
    queryKey: ["host-verified", data?.host_id],
    enabled: Boolean(data?.host_id),
    staleTime: 1000 * 60 * 10, // 10 minutes
    gcTime: 1000 * 60 * 30,
    queryFn: async () => {
      const hostId = String(data?.host_id ?? "");
      if (!hostId) return false;

      const { data: app, error } = await supabase
        .from("host_applications")
        .select("profile_complete")
        .eq("user_id", hostId)
        .order("profile_complete", { ascending: false })
        .limit(1)
        .maybeSingle();

      if (error) return false;
      return app?.profile_complete === true;
    },
  });

  const { data: hostStats } = useQuery({
    queryKey: ["host-stats", data?.host_id],
    enabled: Boolean(data?.host_id),
    staleTime: 1000 * 60 * 5, // 5 minutes - stats change rarely
    gcTime: 1000 * 60 * 20,
    queryFn: async () => {
      const hostId = String(data?.host_id ?? "");
      const { data: hostProps, error: propsErr } = await supabase
        .from("properties")
        .select("id, created_at, is_published, review_count, rating")
        .eq("host_id", hostId)
        .eq("is_published", true);
      if (propsErr) throw propsErr;
      const propIds = (hostProps ?? []).map((p) => String((p as { id: string }).id));
      const hostingSince = (hostProps ?? [])
        .map((p) => new Date(String((p as { created_at: string }).created_at)).getTime())
        .filter((n) => Number.isFinite(n))
        .sort((a, b) => a - b)[0];

      if (propIds.length === 0) {
        return { listings: 0, hostingSince: null as string | null, reviewCount: 0, rating: null as number | null };
      }

      const propertyAggregates = (hostProps ?? []).map((property) => {
        const reviewCount = Number((property as { review_count?: number | null }).review_count ?? 0);
        const rating = Number((property as { rating?: number | null }).rating ?? 0);
        return {
          reviewCount: Number.isFinite(reviewCount) && reviewCount > 0 ? reviewCount : 0,
          rating: Number.isFinite(rating) && rating > 0 ? rating : 0,
        };
      });

      const reviewCountFromProperties = propertyAggregates.reduce((sum, property) => sum + property.reviewCount, 0);
      const weightedRatingNumerator = propertyAggregates.reduce(
        (sum, property) => sum + property.rating * property.reviewCount,
        0
      );
      const avgFromProperties =
        reviewCountFromProperties > 0 ? weightedRatingNumerator / reviewCountFromProperties : null;

      let reviewCount = reviewCountFromProperties;
      let avg = avgFromProperties;

      if (!reviewCount || !avg) {
        const { data: reviews, error: reviewsErr } = await supabase
          .from("property_reviews")
          .select("rating, property_id")
          .in("property_id", propIds)
          .or("is_hidden.eq.false,is_hidden.is.null");
        if (reviewsErr) throw reviewsErr;
        const ratings = (reviews ?? [])
          .map((r) => Number((r as { rating: number }).rating))
          .filter((n) => Number.isFinite(n) && n > 0);
        const reviewsCountFromRows = ratings.length;
        const avgFromRows = reviewsCountFromRows > 0 ? ratings.reduce((a, b) => a + b, 0) / reviewsCountFromRows : null;

        reviewCount = reviewCount || reviewsCountFromRows;
        avg = avg || avgFromRows;
      }

      return {
        listings: propIds.length,
        hostingSince: hostingSince ? new Date(hostingSince).toISOString() : null,
        reviewCount,
        rating: avg ? Math.round(avg * 100) / 100 : null,
      };
    },
  });

  const { data: topReviews } = useQuery({
    queryKey: ["property-reviews", data?.id],
    enabled: Boolean(data?.id),
    queryFn: async () => {
      const property = String(data?.id ?? "");
      const { data: reviews, error } = await supabase
        .from("property_reviews")
        .select("id, reviewer_id, rating, comment, created_at")
        .eq("property_id", property)
        .or("is_hidden.eq.false,is_hidden.is.null")
        .order("created_at", { ascending: false })
        .limit(3);
      if (error) throw error;

      const base = (reviews ?? []) as Array<{
        id: string;
        reviewer_id: string | null;
        rating: number;
        comment: string | null;
        created_at: string;
      }>;

      const reviewerIds = Array.from(
        new Set(base.map((r) => String(r.reviewer_id || "")).filter(Boolean))
      );

      const profilesByKey = new Map<string, { full_name: string | null; nickname?: string | null }>();

      if (reviewerIds.length > 0) {
        const { data: profilesByUserId } = await supabase
          .from("profiles")
          .select("user_id, full_name, nickname")
          .in("user_id", reviewerIds);

        (profilesByUserId ?? []).forEach((p: any) => {
          const key = String(p?.user_id || "");
          if (!key) return;
          profilesByKey.set(key, { full_name: p?.full_name ?? null, nickname: p?.nickname ?? null });
        });

        const missing = reviewerIds.filter((id) => !profilesByKey.has(id));
        if (missing.length > 0) {
          const { data: profilesById } = await supabase
            .from("profiles")
            .select("id, user_id, full_name, nickname")
            .in("id", missing);

          (profilesById ?? []).forEach((p: any) => {
            const idKey = String(p?.id || "");
            const userKey = String(p?.user_id || "");
            const payload = { full_name: p?.full_name ?? null, nickname: p?.nickname ?? null };
            if (idKey && !profilesByKey.has(idKey)) profilesByKey.set(idKey, payload);
            if (userKey && !profilesByKey.has(userKey)) profilesByKey.set(userKey, payload);
          });
        }
      }

      return base.map((r) => {
        const profile = r.reviewer_id ? profilesByKey.get(String(r.reviewer_id)) : undefined;
        const firstName = (profile?.full_name || "").trim().split(/\s+/).filter(Boolean)[0] || "";
        const nickname = (profile?.nickname || "").trim();
        const usableNickname = /^(guest|anonymous)$/i.test(nickname) ? "" : nickname;
        const { inferredName, cleanedComment } = parseReviewedByPrefix(r.comment);
        const reviewerName = firstName || usableNickname || inferredName || "Guest";
        return {
          ...r,
          comment: cleanedComment,
          reviewer_name: reviewerName,
        };
      }) as Array<{ id: string; reviewer_id: string | null; rating: number; comment: string | null; created_at: string; reviewer_name: string }>;
    },
  });

  // Fetch blocked dates for this property (includes manual blocks + booked dates via view)
  const { data: blockedDates = [] } = useQuery({
    queryKey: ["property-blocked-dates", propertyId],
    enabled: Boolean(propertyId),
    queryFn: async () => {
      const normalizeAndDeduplicate = (
        rows: Array<{ start_date: string; end_date: string; reason: string | null; source?: string }>
      ) => {
        const normalized = rows
          .map((row) => ({
            start_date: String(row.start_date || "").slice(0, 10),
            end_date: String(row.end_date || "").slice(0, 10),
            reason: row.reason,
            source: row.source,
          }))
          .filter((row) => row.start_date && row.end_date)
          .sort((a, b) => {
            if (a.start_date !== b.start_date) return a.start_date.localeCompare(b.start_date);
            return a.end_date.localeCompare(b.end_date);
          });

        const addOneDay = (dateText: string) => {
          const date = parseDateParamLocal(dateText);
          if (!date) return dateText;
          date.setDate(date.getDate() + 1);
          return formatDateOnlyLocal(date);
        };

        const merged: Array<{ start_date: string; end_date: string; reason: string | null; source?: string }> = [];
        for (const row of normalized) {
          const last = merged[merged.length - 1];
          if (!last) {
            merged.push(row);
            continue;
          }

          if (row.start_date <= addOneDay(last.end_date)) {
            if (row.end_date > last.end_date) {
              last.end_date = row.end_date;
            }
            if (last.reason !== "booked" && row.reason === "booked") {
              last.reason = "booked";
            } else if (!last.reason && row.reason) {
              last.reason = row.reason;
            }
            last.source = last.source || row.source;
            continue;
          }

          merged.push(row);
        }

        return merged;
      };

      const toLastNightDate = (checkIn: string, checkOut: string) => {
        const start = parseDateParamLocal(checkIn);
        const end = parseDateParamLocal(checkOut);
        if (!start || !end) return checkIn;
        end.setDate(end.getDate() - 1);
        if (end < start) return checkIn;
        return formatDateOnlyLocal(end);
      };

      // Find all property IDs that should share blocked dates:
      // 1. Current propertyId
      // 2. data.hotel_id (if linked to a hotel)
      const propertyIdsToQuery = new Set<string>([propertyId!]);
      if (data?.hotel_id) {
        propertyIdsToQuery.add(data.hotel_id);
      }

      const queryIds = Array.from(propertyIdsToQuery);

      // Fetch from property_blocked_dates table + bookings + view
      const [blockedResult, bookingsResult, viewResult] = await Promise.all([
        supabase
          .from("property_blocked_dates")
          .select("start_date, end_date, reason, property_id")
          .in("property_id", queryIds)
          .order("start_date", { ascending: true }),
        supabase
          .from("bookings")
          .select("check_in, check_out, status, payment_status, property_id")
          .in("property_id", queryIds)
          .in("status", ["pending", "confirmed", "completed"])
          .in("payment_status", ["pending", "paid"]),
        supabase
          .from("property_unavailable_dates")
          .select("start_date, end_date, reason, source, property_id")
          .in("property_id", queryIds)
          .order("start_date", { ascending: true })
      ]);

      const blocked = (blockedResult.data || []).map(d => ({
        start_date: d.start_date,
        end_date: d.end_date,
        reason: d.reason || "Blocked by host",
        source: "blocked"
      }));

      const booked = (bookingsResult.data || []).map(d => ({
        start_date: d.check_in,
        end_date: toLastNightDate(d.check_in, d.check_out),
        reason: "Booked",
        source: "booking"
      }));

      const fromView = (viewResult.data || []).map(v => ({
        start_date: v.start_date,
        end_date: v.end_date,
        reason: v.reason,
        source: v.source || "blocked"
      }));

      return normalizeAndDeduplicate(
        [...blocked, ...booked, ...fromView] as Array<{ start_date: string; end_date: string; reason: string | null; source?: string }>
      );
    },
    staleTime: 1000 * 15, // 15 seconds fresh cache
  });

  // Fetch custom prices for this property
  type CustomPriceRow = { start_date: string; end_date: string; custom_price_per_night: number };
  const { data: customPrices = [] } = useQuery({
    queryKey: ["property-custom-prices", propertyId],
    enabled: Boolean(propertyId),
    staleTime: 1000 * 60 * 5,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("property_custom_prices")
        .select("start_date, end_date, custom_price_per_night")
        .eq("property_id", propertyId!)
        .gte("end_date", isoToday())
        .order("start_date", { ascending: true });
      if (error) return [];
      return (data ?? []) as CustomPriceRow[];
    },
  });

  // Helper to get the custom price for a specific date
  const getCustomPriceForDate = useCallback((date: Date): number | null => {
    if (!customPrices.length) return null;
    const dateStr = formatDateOnlyLocal(date);

    for (const cp of customPrices) {
      const startStr = String(cp.start_date).slice(0, 10);
      const endStr = String(cp.end_date).slice(0, 10);
      if (dateStr >= startStr && dateStr <= endStr) {
        return cp.custom_price_per_night;
      }
    }
    return null;
  }, [customPrices]);

  const doesStayOverlapBlockedRange = useCallback(
    (selectedStart: Date, selectedCheckoutExclusive: Date, blockedStartStr: string, blockedEndInclusiveStr: string) => {
      const selStartStr = formatDateOnlyLocal(selectedStart);
      const selEndStr = formatDateOnlyLocal(selectedCheckoutExclusive);
      const bStartStr = String(blockedStartStr).slice(0, 10);
      const bEndStr = String(blockedEndInclusiveStr).slice(0, 10);

      // Selected stay is [selStartStr, selEndStr) where selEndStr is checkout day (guest leaves in morning)
      // Blocked stay is [bStartStr, bEndStr] (inclusive)
      return selStartStr <= bEndStr && selEndStr > bStartStr;
    },
    []
  );

  // Helper to check if a date falls within any blocked range
  const isDateBlocked = useCallback((date: Date) => {
    if (!date || blockedDates.length === 0) return false;
    const dateStr = formatDateOnlyLocal(date);

    for (const blocked of blockedDates) {
      const startStr = String(blocked.start_date).slice(0, 10);
      const endStr = String(blocked.end_date).slice(0, 10);
      if (dateStr >= startStr && dateStr <= endStr) {
        return true;
      }
    }
    return false;
  }, [blockedDates]);

  const getBlockedReasonForDate = useCallback((date: Date) => {
    if (!date || blockedDates.length === 0) return null;
    const dateStr = formatDateOnlyLocal(date);

    for (const blocked of blockedDates) {
      const startStr = String(blocked.start_date).slice(0, 10);
      const endStr = String(blocked.end_date).slice(0, 10);

      if (dateStr >= startStr && dateStr <= endStr) {
        if (blocked.reason === "booked") return "Already booked";
        if (blocked.reason === "maintenance") return "Maintenance";
        if (blocked.reason === "personal use") return "Host unavailable";
        return blocked.reason || "Unavailable";
      }
    }

    return null;
  }, [blockedDates]);

  // Create disabled dates matcher for Calendar component
  const disabledDates = useMemo(() => {
    const todayStr = isoToday();

    return [
      (date: Date) => {
        if (!date) return false;
        const dateStr = formatDateOnlyLocal(date);
        if (dateStr < todayStr) return true;
        return isDateBlocked(date);
      }
    ];
  }, [isDateBlocked]);

  const blockedDateRanges = useMemo(
    () => blockedDates.map((blocked) => {
      const from = parseDateParamLocal(blocked.start_date) || new Date(blocked.start_date);
      const to = parseDateParamLocal(blocked.end_date) || new Date(blocked.end_date);
      return { from, to };
    }),
    [blockedDates]
  );

  // Present & future unavailable dates only
  const upcomingBlockedDates = useMemo(() => {
    const todayStr = isoToday();
    return (blockedDates || [])
      .filter((blocked) => {
        const endStr = String(blocked.end_date || "").slice(0, 10);
        return endStr >= todayStr;
      })
      .sort((a, b) => {
        const aStart = String(a.start_date || "").slice(0, 10);
        const bStart = String(b.start_date || "").slice(0, 10);
        return aStart.localeCompare(bStart);
      });
  }, [blockedDates]);

  const isCheckoutDateDisabled = useCallback((date: Date) => {
    if (!date) return false;

    const dateStr = formatDateOnlyLocal(date);
    const todayStr = isoToday();
    if (dateStr < todayStr) return true;

    if (!checkIn) return false;
    const checkInStr = formatDateOnlyLocal(checkIn);
    if (dateStr <= checkInStr) return true;

    for (const blocked of blockedDates) {
      if (doesStayOverlapBlockedRange(checkIn, date, blocked.start_date, blocked.end_date)) {
        return true;
      }
    }

    return false;
  }, [checkIn, blockedDates, doesStayOverlapBlockedRange]);

  const isMonthlyOnlyListing = useMemo(
    () => Boolean(data?.monthly_only_listing) || (Boolean(data?.available_for_monthly_rental) && Number(data?.price_per_month || 0) > 0 && Number(data?.price_per_night || 0) <= 0),
    [data?.monthly_only_listing, data?.available_for_monthly_rental, data?.price_per_month, data?.price_per_night]
  );

  const isStayBlocked = useMemo(() => {
    if (!checkIn || !checkOut || blockedDates.length === 0) return false;
    for (const blocked of blockedDates) {
      if (doesStayOverlapBlockedRange(checkIn, checkOut, blocked.start_date, blocked.end_date)) {
        return true;
      }
    }
    return false;
  }, [checkIn, checkOut, blockedDates, doesStayOverlapBlockedRange]);

  // Auto-adjust default check-in date if it happens to be in a blocked range
  useEffect(() => {
    if (blockedDates.length === 0 || !checkIn || !checkOut) return;

    if (isDateBlocked(checkIn) || isStayBlocked) {
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      for (let i = 1; i <= 180; i++) {
        const candidateStart = new Date(today);
        candidateStart.setDate(candidateStart.getDate() + i);
        if (!isDateBlocked(candidateStart)) {
          const candidateEnd = new Date(candidateStart);
          candidateEnd.setDate(candidateEnd.getDate() + (isMonthlyOnlyListing ? 30 : 1));
          let hasOverlap = false;
          for (const blocked of blockedDates) {
            if (doesStayOverlapBlockedRange(candidateStart, candidateEnd, blocked.start_date, blocked.end_date)) {
              hasOverlap = true;
              break;
            }
          }
          if (!hasOverlap) {
            setCheckIn(candidateStart);
            setCheckOut(candidateEnd);
            break;
          }
        }
      }
    }
  }, [blockedDates, isDateBlocked, isStayBlocked, isMonthlyOnlyListing, doesStayOverlapBlockedRange]);

  // Check if selected dates overlap with blocked dates
  useEffect(() => {
    if (!checkIn || !checkOut || blockedDates.length === 0) return;

    const selectedStart = new Date(checkIn);
    const selectedEnd = new Date(checkOut);

    for (const blocked of blockedDates) {
      const blockedStart = new Date(blocked.start_date);
      const blockedEnd = new Date(blocked.end_date);

      if (doesStayOverlapBlockedRange(selectedStart, selectedEnd, blockedStart, blockedEnd)) {
        const startDate = blockedStart.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
        const endDate = blockedEnd.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });

        let message = `This property is not available from ${startDate} to ${endDate}`;

        if (blocked.reason) {
          if (blocked.reason === 'booked') {
            message += '. Already booked for these dates';
          } else if (blocked.reason === 'maintenance') {
            message += ' due to scheduled maintenance';
          } else if (blocked.reason === 'personal use') {
            message += '. Host will be using the property';
          } else {
            message += `. ${blocked.reason}`;
          }
        }

        toast({
          variant: "destructive",
          title: "Dates Unavailable",
          description: message,
        });
        break; // Only show one toast
      }
    }
  }, [checkIn, checkOut, blockedDates, toast, doesStayOverlapBlockedRange]);

  useEffect(() => {
    if (!propertyId) return;
    let alive = true;
    (async () => {
      const fav = await checkFavorite(String(propertyId));
      if (alive) setIsFavorited(fav);
    })();
    return () => {
      alive = false;
    };
  }, [checkFavorite, propertyId, user?.id]);

  const nights = useMemo(() => {
    const start = new Date(checkIn);
    const end = new Date(checkOut);
    const ms = end.getTime() - start.getTime();
    const n = Math.ceil(ms / (1000 * 60 * 60 * 24));
    return Number.isFinite(n) && n > 0 ? n : 0;
  }, [checkIn, checkOut]);

  const stayUnits = useMemo(() => {
    const months = Math.max(1, Math.ceil(nights / 30));
    return { months };
  }, [nights]);

  const suggestedCustomStay = useMemo(() => {
    if (isMonthlyOnlyListing || customPrices.length === 0) return null;

    const today = parseDateParamLocal(isoToday());
    if (!today) return null;

    for (const customPrice of customPrices) {
      const rangeStart = parseDateParamLocal(customPrice.start_date);
      const rangeEnd = parseDateParamLocal(customPrice.end_date);
      if (!rangeStart || !rangeEnd) continue;

      const suggestedCheckIn = rangeStart < today ? new Date(today) : new Date(rangeStart);
      if (suggestedCheckIn > rangeEnd) continue;

      const suggestedCheckOut = new Date(suggestedCheckIn);
      suggestedCheckOut.setDate(suggestedCheckOut.getDate() + 1);

      return {
        checkIn: suggestedCheckIn,
        checkOut: suggestedCheckOut,
      };
    }

    return null;
  }, [customPrices, isMonthlyOnlyListing]);

  const isDefaultGuestStay = useMemo(() => {
    if (hasExplicitStayDates || !checkIn || !checkOut) return false;

    return formatDateOnlyLocal(checkIn) === isoToday() && formatDateOnlyLocal(checkOut) === isoTomorrow();
  }, [hasExplicitStayDates, checkIn, checkOut]);

  const effectiveDisplayPrice = useMemo(() => {
    if (!data) return 0;

    if (isMonthlyOnlyListing) {
      return Number(data.price_per_month ?? 0);
    }

    const displayDate = isDefaultGuestStay && suggestedCustomStay
      ? suggestedCustomStay.checkIn
      : (checkIn ?? new Date());
    const customPrice = getCustomPriceForDate(displayDate);
    return customPrice ?? Number(data.price_per_night ?? 0);
  }, [data, isMonthlyOnlyListing, checkIn, getCustomPriceForDate, isDefaultGuestStay, suggestedCustomStay]);

  useEffect(() => {
    if (!isDefaultGuestStay || !suggestedCustomStay) return;

    setCheckIn(suggestedCustomStay.checkIn);
    setCheckOut(suggestedCustomStay.checkOut);
  }, [isDefaultGuestStay, suggestedCustomStay]);

  useEffect(() => {
    if (!isMonthlyOnlyListing || !checkIn) return;
    const start = new Date(checkIn);
    const minCheckout = new Date(start);
    minCheckout.setDate(minCheckout.getDate() + 30);

    if (!checkOut || checkOut <= start || checkOut < minCheckout) {
      setCheckOut(minCheckout);
    }
  }, [isMonthlyOnlyListing, checkIn, checkOut]);

  const getMinimumCheckoutDate = useCallback((startDate: Date) => {
    const minimumCheckout = new Date(startDate);
    minimumCheckout.setHours(0, 0, 0, 0);
    minimumCheckout.setDate(minimumCheckout.getDate() + (isMonthlyOnlyListing ? 30 : 1));
    return minimumCheckout;
  }, [isMonthlyOnlyListing]);

  const handleCheckInSelect = useCallback((selected?: Date) => {
    if (!selected) return;

    if (isDateBlocked(selected)) {
      toast({
        variant: "destructive",
        title: "Date Unavailable",
        description: "This date has been blocked by the host or is already booked.",
      });
      return;
    }

    setCheckInCalendarOpen(false);

    startTransition(() => {
      const normalizedCheckIn = new Date(selected);
      normalizedCheckIn.setHours(0, 0, 0, 0);

      setCheckIn(normalizedCheckIn);
      setCheckOut((currentCheckOut) => {
        const minimumCheckout = getMinimumCheckoutDate(normalizedCheckIn);

        if (!currentCheckOut) return minimumCheckout;

        const normalizedCheckOut = new Date(currentCheckOut);
        normalizedCheckOut.setHours(0, 0, 0, 0);

        return normalizedCheckOut < minimumCheckout ? minimumCheckout : normalizedCheckOut;
      });
    });
  }, [getMinimumCheckoutDate, isDateBlocked, toast]);

  const handleCheckOutSelect = useCallback((selected?: Date) => {
    if (!selected) return;

    if (isCheckoutDateDisabled(selected)) {
      toast({
        variant: "destructive",
        title: "Date Unavailable",
        description: "This checkout date is not available or overlaps with blocked dates.",
      });
      return;
    }

    setCheckOutCalendarOpen(false);

    startTransition(() => {
      const normalizedCheckOut = new Date(selected);
      normalizedCheckOut.setHours(0, 0, 0, 0);
      setCheckOut(normalizedCheckOut);
    });
  }, [isCheckoutDateDisabled, toast]);

  const media = useMemo(() => {
    const currentImages = (data?.images ?? []).filter(Boolean) as string[];
    const values = currentImages.length > 0
      ? currentImages
      : ([data?.main_image].filter(Boolean) as string[]);
    return Array.from(new Set(values));
  }, [data?.main_image, data?.images]);
  const optimizedImageUrl = useCallback(
    (src: string, width: number, height?: number) =>
      optimizeCloudinaryImage(src, {
        width,
        height,
        quality: "auto",
        format: "auto",
        crop: height ? "fill" : "fit",
      }),
    []
  );
  const hasConferenceRoom = useMemo(
    () =>
      Boolean(
        (data?.amenities || []).includes("conference_room")
      ),
    [data?.amenities]
  );
  const conferenceEquipmentLabels = useMemo(
    () => (data?.conference_room_equipment || []).map((item) => item.replace(/_/g, " ")),
    [data?.conference_room_equipment]
  );

  const displayMoney = useCallback(
    (amount: number, fromCurrency: string | null) => {
      const code = String(fromCurrency ?? "RWF");
      const converted = convertAmount(Number(amount ?? 0), code, preferredCurrency, usdRates);
      return formatMoney(converted ?? Number(amount ?? 0), converted !== null ? preferredCurrency : code);
    },
    [preferredCurrency, usdRates]
  );

  const openViewer = (idx: number) => {
    setViewerIdx(Math.max(0, Math.min(idx, Math.max(0, media.length - 1))));
    setViewerOpen(true);
  };

  const baseTotal = useMemo(() => {
    if (!data || !checkIn || !checkOut || nights <= 0) return 0;

    if (isMonthlyOnlyListing) {
      const monthlyPrice = Number(data.price_per_month ?? 0);
      if (monthlyPrice > 0) {
        return monthlyPrice * stayUnits.months;
      }
    }

    // Calculate total considering custom prices for each night
    let total = 0;
    const defaultPrice = Number(data.price_per_night ?? 0);

    for (let i = 0; i < nights; i++) {
      const currentDate = new Date(checkIn);
      currentDate.setDate(currentDate.getDate() + i);
      const customPrice = getCustomPriceForDate(currentDate);
      total += customPrice !== null ? customPrice : defaultPrice;
    }

    return total;
  }, [data, nights, checkIn, checkOut, getCustomPriceForDate, isMonthlyOnlyListing, stayUnits.months]);

  // Stay discounts (weekly/monthly) based on selected nights
  const stayDiscount = useMemo(() => {
    if (!data || nights <= 0) return { percent: 0, amount: 0, label: null as string | null };
    const weekly = Number(data.weekly_discount ?? 0);
    const monthly = Number(data.monthly_discount ?? 0);
    const percent = nights >= 30 && monthly > 0 ? monthly : nights >= 7 && weekly > 0 ? weekly : 0;
    const amount = percent > 0 ? Math.round((baseTotal * percent) / 100) : 0;
    const label = percent > 0 ? (nights >= 30 ? t("propertyDetails.discounts.monthly") : t("propertyDetails.discounts.weekly")) : null;
    return { percent, amount, label };
  }, [data, nights, baseTotal, t]);

  const subtotalAfterStayDiscount = useMemo(
    () => Math.max(0, baseTotal - stayDiscount.amount),
    [baseTotal, stayDiscount.amount]
  );

  const pointsToUse = useMemo(() => (usePoints && myPoints >= 5 ? 5 : 0), [usePoints, myPoints]);
  const loyaltyDiscountAmount = useMemo(() => {
    if (!subtotalAfterStayDiscount || !pointsToUse) return 0;
    return Math.round((subtotalAfterStayDiscount * (pointsToUse / 100)) * 100) / 100;
  }, [subtotalAfterStayDiscount, pointsToUse]);

  const finalTotal = useMemo(
    () => Math.max(0, subtotalAfterStayDiscount - loyaltyDiscountAmount),
    [subtotalAfterStayDiscount, loyaltyDiscountAmount]
  );

  const breakfastAddon = useMemo(() => {
    const breakfastPricePerNight = Number(data?.breakfast_price_per_night || 0);
    const breakfastEnabled = Boolean(data?.breakfast_available) && breakfastPricePerNight > 0;
    const includeBreakfast = breakfastEnabled && breakfastPlan === "with_breakfast";
    const total = includeBreakfast ? breakfastPricePerNight * Math.max(0, nights) : 0;
    return {
      breakfastEnabled,
      includeBreakfast,
      breakfastPricePerNight,
      total,
    };
  }, [data?.breakfast_available, data?.breakfast_price_per_night, breakfastPlan, nights]);

  const totalWithBreakfast = useMemo(
    () => Math.max(0, finalTotal + breakfastAddon.total),
    [finalTotal, breakfastAddon.total]
  );

  const submitBooking = async (includeBreakfastOverride?: boolean) => {
    if (!data || !propertyId) return;

    // If user added a tour/transport add-on, enforce Trip Cart → Checkout flow.
    if (addedAddOn && !isInTripCart) {
      toast({
        variant: "destructive",
        title: t("propertyDetails.toast.addStayFirstTitle"),
        description: t("propertyDetails.toast.addStayFirstDesc"),
      });
      return;
    }

    // Validation
    if (!checkIn || !checkOut) {
      toast({ variant: "destructive", title: t("propertyDetails.toast.invalidDatesTitle"), description: t("propertyDetails.toast.invalidDatesSelect"), });
      return;
    }
    if (nights <= 0) {
      toast({ variant: "destructive", title: t("propertyDetails.toast.invalidDatesTitle"), description: t("propertyDetails.toast.invalidDatesOrder"), });
      return;
    }
    if (isMonthlyOnlyListing && nights < 30) {
      toast({
        variant: "destructive",
        title: "Minimum stay not met",
        description: "Monthly-only listings require at least 30 nights.",
      });
      return;
    }
    if (guests < 1) {
      toast({ variant: "destructive", title: t("propertyDetails.toast.invalidGuestsTitle"), description: t("propertyDetails.toast.invalidGuestsMin"), });
      return;
    }
    if (data.max_guests && guests > data.max_guests) {
      toast({
        variant: "destructive",
        title: t("propertyDetails.toast.tooManyGuestsTitle"),
        description: t("propertyDetails.toast.tooManyGuestsDesc", { count: data.max_guests }),
      });
      return;
    }

    // Check date availability
    if (isStayBlocked) {
      toast({
        variant: "destructive",
        title: "Dates Not Available",
        description: "The selected dates overlap with dates blocked by the host. Please select different dates.",
      });
      return;
    }

    const selectedStart = new Date(checkIn);
    const selectedEnd = new Date(checkOut);
    selectedStart.setHours(0, 0, 0, 0);
    selectedEnd.setHours(0, 0, 0, 0);

    for (const blocked of blockedDates) {
      const blockedStart = new Date(blocked.start_date);
      const blockedEnd = new Date(blocked.end_date);
      blockedStart.setHours(0, 0, 0, 0);
      blockedEnd.setHours(0, 0, 0, 0);

      if (doesStayOverlapBlockedRange(selectedStart, selectedEnd, blockedStart, blockedEnd)) {
        const startDate = blockedStart.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
        const endDate = blockedEnd.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });

        toast({
          variant: "destructive",
          title: "Dates Not Available",
          description: `This property is already booked from ${startDate} to ${endDate}. Please select different dates.`,
        });
        return;
      }
    }

    // Collect contact info at checkout (works for signed-in + signed-out users).
    const qs = new URLSearchParams();
    qs.set("mode", "booking");
    qs.set("propertyId", String(data.id));
    qs.set("checkIn", formatDateOnlyLocal(checkIn));
    qs.set("checkOut", formatDateOnlyLocal(checkOut));
    qs.set("guests", String(guests));
    const includeBreakfast = breakfastAddon.breakfastEnabled
      ? (typeof includeBreakfastOverride === "boolean" ? includeBreakfastOverride : breakfastAddon.includeBreakfast)
      : false;
    qs.set("withBreakfast", includeBreakfast ? "1" : "0");
    if (breakfastAddon.breakfastEnabled) {
      qs.set("breakfastPricePerNight", String(breakfastAddon.breakfastPricePerNight));
    }
    if (addedAddOn) qs.set("requireTripCart", "1");
    navigate(`/checkout?${qs.toString()}`);
  };

  const addPropertyToTripCart = async () => {
    if (!data || !propertyId) return;

    if (isStayBlocked) {
      toast({
        variant: "destructive",
        title: "Dates Not Available",
        description: "The selected stay overlaps with blocked dates. Please pick available dates.",
      });
      return;
    }
    // Include booking metadata (dates, guests, nights)
    const metadata = {
      check_in: checkIn ? formatDateOnlyLocal(checkIn) : undefined,
      check_out: checkOut ? formatDateOnlyLocal(checkOut) : undefined,
      guests: guests,
      nights: nights,
      breakfast_included: breakfastAddon.includeBreakfast,
      breakfast_price_per_night: breakfastAddon.includeBreakfast ? breakfastAddon.breakfastPricePerNight : 0,
      breakfast_total: breakfastAddon.total,
      stay_base_total: baseTotal,
    };
    await addToCart("property", data.id, 1, metadata);
  };

  const { data: inCartRow } = useQuery({
    queryKey: ["tripCart.hasProperty", user?.id, propertyId],
    enabled: Boolean(user?.id && propertyId),
    queryFn: async () => {
      const { data: rows, error } = await supabase
        .from("trip_cart_items")
        .select("id")
        .eq("user_id", user!.id)
        .eq("item_type", "property")
        .eq("reference_id", String(propertyId))
        .limit(1);
      if (error) return null;
      return (rows ?? [])[0] ?? null;
    },
  });

  const isInTripCart = useMemo(() => {
    if (!propertyId) return false;
    if (!isGuest) return Boolean(inCartRow?.id);
    return (guestCart ?? []).some(
      (i) => i.item_type === "property" && String(i.reference_id) === String(propertyId)
    );
  }, [guestCart, inCartRow?.id, isGuest, propertyId]);

  const recommendationSeed = useMemo(
    () => phraseSeed(`${propertyId ?? ""}:${data?.id ?? ""}`),
    [data?.id, propertyId]
  );

  const locationHints = useMemo(() => {
    const propertyLocation = String(data?.location ?? "").trim();
    const fromSearch = String(searchParams.get("location") || searchParams.get("q") || "").trim();
    const primary = propertyLocation || fromSearch;
    if (!primary) return [] as string[];

    return primary
      .split(/[,-]/)
      .map((part) => part.trim())
      .filter(Boolean)
      .slice(0, 2);
  }, [data?.location, searchParams]);

  const tourRecommendationPhrase = "Experiences that fit your stay.";

  const transportRecommendationPhrase = "Transport ready for your stay.";

  const bundleRecommendationPhrase = useMemo(
    () => BUNDLE_RECOMMENDATION_PHRASES[recommendationSeed % BUNDLE_RECOMMENDATION_PHRASES.length],
    [recommendationSeed]
  );

  const { data: relatedTours = [], isLoading: isLoadingRelatedTours } = useQuery({
    queryKey: ["related-tours", propertyId, guests, locationHints.join("|")],
    enabled: Boolean(propertyId && data?.id),
    queryFn: async () => {
      const locationHint = locationHints[0] || "";

      // Get tours from tours table (schema-safe with fallback if optional columns are missing)
      let toursData: Array<Record<string, unknown>> = [];
      const toursPrimary = await supabase
        .from("tours")
        .select("id, title, location, duration_days, max_group_size, price_per_person, currency, images")
        .eq("is_published", true)
        .order("created_at", { ascending: false })
        .limit(24);

      if (toursPrimary.error) {
        const toursFallback = await supabase
          .from("tours")
          .select("id, title, location, price_per_person, currency, images")
          .eq("is_published", true)
          .order("created_at", { ascending: false })
          .limit(24);

        if (toursFallback.error) {
          throw toursFallback.error;
        }

        toursData = (toursFallback.data ?? []) as Array<Record<string, unknown>>;
      } else {
        toursData = (toursPrimary.data ?? []) as Array<Record<string, unknown>>;
      }

      // Also get tour_packages - schema-safe with fallback
      const packagesPrimary = await supabase
        .from("tour_packages")
        .select("id, title, city, max_guests, duration, price_per_adult, currency, cover_image")
        .eq("status", "approved")
        .order("created_at", { ascending: false })
        .limit(24);

      let packagesData: Array<Record<string, unknown>> = [];
      if (packagesPrimary.error) {
        const packagesFallback = await supabase
          .from("tour_packages")
          .select("id, title, city, price_per_adult, currency, cover_image")
          .eq("status", "approved")
          .order("created_at", { ascending: false })
          .limit(24);

        if (packagesFallback.error) {
          throw packagesFallback.error;
        }

        packagesData = (packagesFallback.data ?? []) as Array<Record<string, unknown>>;
      } else {
        packagesData = (packagesPrimary.data ?? []) as Array<Record<string, unknown>>;
      }

      // Combine and normalize both
      const tours = (toursData ?? []).map((t) => ({
        id: t.id,
        title: t.title,
        location: t.location,
        duration_days: Number((t as { duration_days?: number | null }).duration_days || 0) || null,
        max_guests: Number((t as { max_group_size?: number | null }).max_group_size || 0) || null,
        price_per_person: t.price_per_person,
        currency: t.currency,
        images: t.images,
        source: "tours" as const
      }));

      const packages = (packagesData ?? []).map(p => ({
        id: p.id,
        title: p.title,
        location: p.city,
        duration_days: Number.parseInt(String((p as { duration?: string | null }).duration || ""), 10) || null,
        max_guests: Number((p as { max_guests?: number | null }).max_guests || 0) || null,
        price_per_person: p.price_per_adult,
        currency: p.currency,
        images: p.cover_image ? [p.cover_image] : [],
        source: "tour_packages" as const
      }));

      const filteredByStay = [...packages, ...tours].filter((tour) => {
        if (tour.max_guests && guests > 0 && tour.max_guests < guests) return false;
        return true;
      });

      // Return combined list, prioritize packages
      return filteredByStay.slice(0, 6) as Array<{
        id: string;
        title: string;
        location: string | null;
        duration_days?: number | null;
        max_guests?: number | null;
        price_per_person: number;
        currency: string | null;
        images: string[] | null;
        source: "tours" | "tour_packages";
      }>;
    },
  });

  const { data: relatedTransportVehicles = [], isLoading: isLoadingRelatedTransportVehicles } = useQuery({
    queryKey: ["related-transport-vehicles", propertyId, guests, locationHints.join("|")],
    enabled: Boolean(propertyId && data?.id),
    queryFn: async () => {
      const locationHint = locationHints[0] || "";

      let transportQuery = supabase
        .from("transport_vehicles")
        .select("id, title, provider_name, vehicle_type, seats, price_per_day, currency, image_url, service_type")
        .eq("is_published", true)
        .order("created_at", { ascending: false })
        .limit(40);

      if (locationHint) {
        transportQuery = transportQuery.or(`title.ilike.%${locationHint}%,provider_name.ilike.%${locationHint}%`);
      }

      const { data: rows, error } = await transportQuery;
      if (error) throw error;
      let vehicles = (rows ?? []) as Array<{
        id: string;
        title: string;
        provider_name: string | null;
        vehicle_type: string | null;
        seats: number | null;
        price_per_day: number;
        currency: string | null;
        image_url: string | null;
        service_type: string | null;
      }>;

      if (vehicles.length === 0) {
        const { data: fallbackRows, error: fallbackError } = await supabase
          .from("transport_vehicles")
          .select("id, title, provider_name, vehicle_type, seats, price_per_day, currency, image_url, service_type")
          .eq("is_published", true)
          .order("created_at", { ascending: false })
          .limit(40);

        if (!fallbackError) {
          vehicles = (fallbackRows ?? []) as Array<{
            id: string;
            title: string;
            provider_name: string | null;
            vehicle_type: string | null;
            seats: number | null;
            price_per_day: number;
            currency: string | null;
            image_url: string | null;
            service_type: string | null;
          }>;
        }
      }

      const guestsFiltered = vehicles.filter((vehicle) => {
        if (!guests || guests <= 0) return true;
        return Number(vehicle.seats || 0) >= guests;
      });

      const fallbackPopular = guestsFiltered.slice(0, 6);

      if (!checkIn || !checkOut) {
        return fallbackPopular;
      }

      const { data: bookedRows, error: bookedError } = await supabase
        .from("bookings")
        .select("transport_id, check_in, check_out, status, payment_status")
        .in("status", ["pending", "confirmed", "completed"])
        .in("payment_status", ["pending", "paid"])
        .not("transport_id", "is", null);

      if (bookedError || !bookedRows) {
        return fallbackPopular;
      }

      const selectedStart = new Date(checkIn);
      const selectedEnd = new Date(checkOut);
      selectedStart.setHours(0, 0, 0, 0);
      selectedEnd.setHours(0, 0, 0, 0);

      const conflictingIds = new Set(
        bookedRows
          .filter((booking) => {
            const bookingStart = new Date(String((booking as { check_in?: string | null }).check_in || ""));
            const bookingEnd = new Date(String((booking as { check_out?: string | null }).check_out || ""));
            if (Number.isNaN(bookingStart.getTime()) || Number.isNaN(bookingEnd.getTime())) return false;
            bookingStart.setHours(0, 0, 0, 0);
            bookingEnd.setHours(0, 0, 0, 0);
            return selectedStart < bookingEnd && selectedEnd > bookingStart;
          })
          .map((booking) => String((booking as { transport_id?: string | null }).transport_id || ""))
          .filter(Boolean)
      );

      const available = guestsFiltered.filter((vehicle) => !conflictingIds.has(String(vehicle.id))).slice(0, 6);
      return available.length > 0 ? available : fallbackPopular;
    },
  });

  const isLoadingRelatedAddOns = isLoadingRelatedTours || isLoadingRelatedTransportVehicles;
  const hasRelatedRecommendations = relatedTours.length > 0 || relatedTransportVehicles.length > 0;
  const isPageLoading = isLoading || isLoadingRelatedAddOns;

  return (
    <div className="min-h-screen bg-background">
      <Navbar />

      <div className="container mx-auto px-4 lg:px-8 py-10 pb-28">
        <div className="flex items-center justify-between gap-4 mb-6">
          <button
            type="button"
            onClick={() => navigate(-1)}
            className="inline-flex items-center gap-2 text-primary font-medium hover:underline"
          >
            <ArrowLeft className="w-4 h-4" />
            {t("common.back")}
          </button>
          <button
            type="button"
            onClick={async () => {
              if (!data) return;
              const changed = await toggleFavorite(data.id, isFavorited);
              if (changed) setIsFavorited(!isFavorited);
            }}
            className="inline-flex items-center gap-2 text-muted-foreground hover:text-primary"
            aria-label={t("actions.favorites")}
          >
            <Heart className={`w-4 h-4 ${isFavorited ? "fill-primary text-primary" : ""}`} />
            {t("actions.favorites")}
          </button>
        </div>

        {isError ? (
          <div className="py-20 text-center">
            <p className="text-muted-foreground">{t("common.couldNotLoadProperties")}</p>
          </div>
        ) : (isPageLoading || isResolvingFallback) ? (
          <div className="py-20 flex justify-center items-center">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
          </div>
        ) : !data ? (
          <div className="py-20 text-center">
            <p className="text-muted-foreground">{t("common.noPublishedProperties")}</p>
            <div className="mt-6">
              <Link to="/accommodations">
                <Button>{t("nav.accommodations")}</Button>
              </Link>
            </div>
          </div>
        ) : data ? (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            {/* Gallery + content */}
            <div className="lg:col-span-7 space-y-6">
              <div className="bg-card rounded-xl shadow-card overflow-hidden">
                {media[0] ? (
                  <button
                    type="button"
                    className="w-full"
                    onClick={() => openViewer(0)}
                    aria-label={t("propertyDetails.openPhoto")}
                  >
                    {isVideoUrl(media[0]) ? (
                      <video
                        src={media[0]}
                        className="w-full h-[320px] object-cover"
                        muted
                        playsInline
                        preload="metadata"
                      />
                    ) : (
                      <img
                        src={optimizedImageUrl(media[0], 1400, 900)}
                        alt={t("propertyDetails.photoAlt")}
                        className="w-full h-[320px] object-cover"
                        loading="lazy"
                        decoding="async"
                      />
                    )}
                  </button>
                ) : (
                  <div className="w-full h-[320px] bg-gradient-to-br from-muted via-muted/70 to-muted/40" />
                )}

                {media.length > 1 ? (
                  <div className="p-4 grid grid-cols-3 sm:grid-cols-4 gap-3">
                    {media.map((src, idx) => (
                      <button
                        key={`${src}-${idx}`}
                        type="button"
                        className="rounded-lg overflow-hidden"
                        onClick={() => openViewer(idx)}
                        aria-label={t("propertyDetails.openPhoto")}
                      >
                        {isVideoUrl(src) ? (
                          <video src={src} className="h-28 w-full object-cover" muted playsInline preload="metadata" />
                        ) : (
                          <img
                            src={optimizedImageUrl(src, 520, 360)}
                            alt={t("propertyDetails.photoAlt")}
                            className="h-28 w-full object-cover"
                            loading="lazy"
                            decoding="async"
                          />
                        )}
                      </button>
                    ))}
                  </div>
                ) : null}
              </div>

              <Dialog open={viewerOpen} onOpenChange={setViewerOpen}>
                <DialogContent className="p-0 w-[92vw] max-w-6xl overflow-hidden">
                  <div className="bg-black relative">
                    {media.length ? (
                      isVideoUrl(media[viewerIdx] ?? "") ? (
                        <video
                          src={media[viewerIdx]}
                          className="w-full h-[80vh] object-contain"
                          controls
                          playsInline
                        />
                      ) : (
                        <img
                          src={optimizedImageUrl(media[viewerIdx], 1800)}
                          alt={data?.title ?? "Image"}
                          className="w-full h-[80vh] object-contain"
                          decoding="async"
                        />
                      )
                    ) : null}

                    {media.length > 1 ? (
                      <>
                        <button
                          type="button"
                          className="absolute left-3 top-1/2 -translate-y-1/2 h-11 w-11 rounded-full bg-black/50 text-white flex items-center justify-center"
                          onClick={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            setViewerIdx((v) => (v - 1 + media.length) % media.length);
                          }}
                          aria-label="Previous"
                        >
                          <ChevronLeft className="w-6 h-6" />
                        </button>
                        <button
                          type="button"
                          className="absolute right-3 top-1/2 -translate-y-1/2 h-11 w-11 rounded-full bg-black/50 text-white flex items-center justify-center"
                          onClick={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            setViewerIdx((v) => (v + 1) % media.length);
                          }}
                          aria-label="Next"
                        >
                          <ChevronRight className="w-6 h-6" />
                        </button>

                        <div className="absolute bottom-0 left-0 right-0 bg-black/40 backdrop-blur px-3 py-2 overflow-x-auto">
                          <div className="flex items-center gap-2">
                            {media.map((src, idx) => (
                              <button
                                key={`${src}-thumb-${idx}`}
                                type="button"
                                onClick={() => setViewerIdx(idx)}
                                className={`h-14 w-20 rounded-md overflow-hidden border ${idx === viewerIdx ? "border-white" : "border-white/20"
                                  }`}
                              >
                                {isVideoUrl(src) ? (
                                  <video src={src} className="h-full w-full object-cover" muted playsInline preload="metadata" />
                                ) : (
                                  <img src={optimizedImageUrl(src, 160, 120)} className="h-full w-full object-cover" alt="thumb" loading="lazy" decoding="async" />
                                )}
                              </button>
                            ))}
                          </div>
                        </div>
                      </>
                    ) : null}
                  </div>
                </DialogContent>
              </Dialog>

              {media.length > 1 || data.description ? (
                <div className="bg-card rounded-xl shadow-card p-5">
                  {media.length > 1 ? (
                    <>
                      <div className="text-sm font-semibold text-foreground mb-3">{t("propertyDetails.morePhotos")}</div>
                      <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                        {media.slice(1, 9).map((src, i) => {
                          const idx = i + 1;
                          return (
                            <button
                              key={`${src}-mini-${idx}`}
                              type="button"
                              onClick={() => openViewer(idx)}
                              className="rounded-lg overflow-hidden aspect-[4/3] bg-muted"
                              aria-label={t("propertyDetails.openPhoto")}
                            >
                              {isVideoUrl(src) ? (
                                <video src={src} className="h-full w-full object-cover" muted playsInline preload="metadata" />
                              ) : (
                                <img src={optimizedImageUrl(src, 500, 375)} alt={t("propertyDetails.photoAlt")} className="h-full w-full object-cover" loading="lazy" decoding="async" />
                              )}
                            </button>
                          );
                        })}
                      </div>
                    </>
                  ) : null}
                  {data.description ? (
                    <div className={media.length > 1 ? "mt-4" : ""}>
                      <div className="text-sm font-semibold text-foreground mb-2">{t("propertyDetails.description")}</div>
                      <div className="rounded-lg border border-border bg-card p-4 shadow-sm">
                        <p className="text-sm text-foreground/90 leading-relaxed whitespace-pre-line">
                          {data.description}
                        </p>
                      </div>
                    </div>
                  ) : null}
                </div>
              ) : null}

              {/* Related Tours + Transport - Hidden on mobile, shown on lg screens */}
              <div className="hidden lg:block bg-card rounded-xl shadow-card p-5">
                <div className="flex items-center justify-between gap-4 mb-3">
                  <div className="text-sm font-semibold text-foreground">{bundleRecommendationPhrase}</div>
                  <div className="flex items-center gap-2">
                    <Link to="/tours" className="text-sm text-primary hover:underline">
                      {t("propertyDetails.viewTours")}
                    </Link>
                    <Link to="/transport" className="text-sm text-primary hover:underline">
                      {t("propertyDetails.viewTransport")}
                    </Link>
                  </div>
                </div>
                <div className="space-y-6">
                  {isLoadingRelatedAddOns ? (
                    <div className="text-sm text-muted-foreground">Finding tours and transport for this stay...</div>
                  ) : hasRelatedRecommendations ? (
                    <>
                      {relatedTours.length > 0 ? (
                        <div>
                          <div className="text-sm font-semibold text-foreground mb-3">{tourRecommendationPhrase}</div>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            {relatedTours.slice(0, 4).map((tour) => (
                              <Link key={tour.id} to={tour.source === "tour_packages" ? `/tours/${tour.id}` : "/tours"} className="block">
                                <div className="rounded-xl border border-border overflow-hidden hover:shadow-md transition">
                                  {tour.images?.[0] ? (
                                    <img
                                      src={tour.images[0]}
                                      alt={tour.title}
                                      className="h-36 w-full object-cover"
                                      loading="lazy"
                                    />
                                  ) : (
                                    <div className="h-36 w-full bg-muted" />
                                  )}
                                  <div className="p-3">
                                    <div className="font-medium text-foreground line-clamp-1">{tour.title}</div>
                                    <div className="text-xs text-muted-foreground line-clamp-1">{tour.location ?? ""}</div>
                                    <div className="mt-2 text-sm font-semibold text-primary">
                                      {displayMoney(Number(tour.price_per_person ?? 0), String(tour.currency ?? "RWF"))}
                                      <span className="text-xs text-muted-foreground"> {t("common.perPerson")}</span>
                                    </div>
                                    <div className="mt-3">
                                      <Button
                                        variant="outline"
                                        className="w-full"
                                        onClick={(e) => {
                                          e.preventDefault();
                                          e.stopPropagation();
                                          setAddedAddOn(true);
                                          void addToCart(tour.source === "tour_packages" ? "tour_package" : "tour", tour.id, 1);
                                        }}
                                      >
                                        {t("common.addToTripCart")}
                                      </Button>
                                    </div>
                                  </div>
                                </div>
                              </Link>
                            ))}
                          </div>
                        </div>
                      ) : null}

                      {/* Airport Pickup & Transfer */}
                      {/* Airport Pickup & Transfer */}
                      {relatedTransportVehicles.filter(v => v.service_type === "airport_transfer").length > 0 ? (
                        <div>
                          <div className="text-sm font-semibold text-foreground mb-3 flex items-center gap-1.5">
                            <Plane className="w-4 h-4 text-primary" /> Airport Pickup &amp; Transfer
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            {relatedTransportVehicles.filter(v => v.service_type === "airport_transfer").slice(0, 4).map((v) => (
                              <Link key={v.id} to="/transport" className="group block">
                                <div className="rounded-2xl border border-border bg-card overflow-hidden hover:shadow-lg transition-all duration-200 hover:-translate-y-0.5">
                                  <div className="relative h-40 overflow-hidden">
                                    {v.image_url ? (
                                      <img src={v.image_url} alt={v.title} className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105" loading="lazy" />
                                    ) : (
                                      <div className="h-full w-full bg-muted flex items-center justify-center">
                                        <Plane className="w-10 h-10 text-muted-foreground/40" />
                                      </div>
                                    )}
                                    <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent" />
                                    <div className="absolute bottom-2 left-2 flex gap-1.5 flex-wrap">
                                      {v.vehicle_type && (
                                        <span className="text-[10px] font-semibold bg-white/20 backdrop-blur-sm text-white px-2 py-0.5 rounded-full border border-white/30">{v.vehicle_type}</span>
                                      )}
                                      {v.seats && (
                                        <span className="text-[10px] font-semibold bg-white/20 backdrop-blur-sm text-white px-2 py-0.5 rounded-full border border-white/30 flex items-center gap-1"><Users className="w-2.5 h-2.5" />{v.seats}</span>
                                      )}
                                    </div>
                                  </div>
                                  <div className="p-3">
                                    <div className="font-semibold text-foreground text-sm line-clamp-1">{v.title}</div>
                                    {v.provider_name && (
                                      <div className="text-xs text-muted-foreground mt-0.5 line-clamp-1">{v.provider_name}</div>
                                    )}
                                    <div className="mt-2 flex items-center gap-1 text-xs text-primary font-medium">
                                      <MapPin className="w-3 h-3" /> Route-based pricing
                                    </div>
                                    <Button size="sm" className="mt-2.5 w-full h-8 text-xs rounded-lg">
                                      View Routes
                                    </Button>
                                  </div>
                                </div>
                              </Link>
                            ))}
                          </div>
                        </div>
                      ) : null}

                      {/* Car Rental */}
                      {relatedTransportVehicles.filter(v => v.service_type !== "airport_transfer").length > 0 ? (
                        <div>
                          <div className="text-sm font-semibold text-foreground mb-3 flex items-center gap-1.5">
                            <Car className="w-4 h-4 text-primary" /> {transportRecommendationPhrase}
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            {relatedTransportVehicles.filter(v => v.service_type !== "airport_transfer").slice(0, 4).map((v) => (
                              <Link key={v.id} to="/transport" className="group block">
                                <div className="rounded-2xl border border-border bg-card overflow-hidden hover:shadow-lg transition-all duration-200 hover:-translate-y-0.5">
                                  <div className="relative h-40 overflow-hidden">
                                    {v.image_url ? (
                                      <img src={v.image_url} alt={v.title} className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105" loading="lazy" />
                                    ) : (
                                      <div className="h-full w-full bg-muted flex items-center justify-center">
                                        <Car className="w-10 h-10 text-muted-foreground/40" />
                                      </div>
                                    )}
                                    <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent" />
                                    <div className="absolute bottom-2 left-2 flex gap-1.5 flex-wrap">
                                      {v.vehicle_type && (
                                        <span className="text-[10px] font-semibold bg-white/20 backdrop-blur-sm text-white px-2 py-0.5 rounded-full border border-white/30">{v.vehicle_type}</span>
                                      )}
                                      {v.seats && (
                                        <span className="text-[10px] font-semibold bg-white/20 backdrop-blur-sm text-white px-2 py-0.5 rounded-full border border-white/30 flex items-center gap-1"><Users className="w-2.5 h-2.5" />{v.seats}</span>
                                      )}
                                    </div>
                                    <div className="absolute top-2 right-2">
                                      <span className="text-xs font-bold bg-primary text-primary-foreground px-2 py-0.5 rounded-full shadow">
                                        {displayMoney(Number(v.price_per_day ?? 0), String(v.currency ?? "RWF"))}
                                        <span className="font-normal opacity-80">/day</span>
                                      </span>
                                    </div>
                                  </div>
                                  <div className="p-3">
                                    <div className="font-semibold text-foreground text-sm line-clamp-1">{v.title}</div>
                                    {v.provider_name && (
                                      <div className="text-xs text-muted-foreground mt-0.5 line-clamp-1">{v.provider_name}</div>
                                    )}
                                    <Button
                                      size="sm"
                                      className="mt-2.5 w-full h-8 text-xs rounded-lg"
                                      onClick={(e) => {
                                        e.preventDefault();
                                        e.stopPropagation();
                                        setAddedAddOn(true);
                                        void addToCart("transport_vehicle", v.id, 1);
                                      }}
                                    >
                                      {t("common.addToTripCart")}
                                    </Button>
                                  </div>
                                </div>
                              </Link>
                            ))}
                          </div>
                        </div>
                      ) : null}
                    </>
                  ) : (
                    <div className="text-sm text-muted-foreground">No add-ons are available yet for this stay. Use the links above to browse all tours and transport.</div>
                  )}
                </div>
              </div>
            </div>

            {/* Right column */}
            <div className="lg:col-span-5 lg:self-start">
              <div className="flex items-start justify-between gap-6">
                <div>
                  <h1 className="text-2xl lg:text-3xl font-bold text-foreground mb-2">{data.title}</h1>
                  {extractNeighborhood(data.location) && extractNeighborhood(data.location) !== data.title && extractNeighborhood(data.location) !== (data.address || data.location) ? (
                    <p className="text-muted-foreground">{extractNeighborhood(data.location)}</p>
                  ) : null}
                  {/* <button
                    type="button"
                    onClick={() => document.getElementById("property-map-section")?.scrollIntoView({ behavior: "smooth" })}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-primary hover:underline mt-1.5 transition"
                  >
                    <MapPin className="w-3.5 h-3.5" />
                    <span>{data.address || data.location} • View on map</span>
                  </button> */}
                </div>
                <div className="text-right">
                  <div className="text-lg font-bold text-primary">
                    {isMonthlyOnlyListing
                      ? displayMoney(Number(data.price_per_month ?? 0), String(data.currency ?? "RWF"))
                      : displayMoney(effectiveDisplayPrice, String(data.currency ?? "RWF"))}
                    <span className="text-sm text-muted-foreground">
                      {isMonthlyOnlyListing ? ` ${t("common.perMonth", "per month")}` : ` ${t("common.perNight")}`}
                    </span>
                  </div>
                  {!isMonthlyOnlyListing ? (
                    <div className="text-xs text-muted-foreground mt-1">
                      {breakfastAddon.breakfastEnabled
                        ? `No breakfast by default • Optional breakfast +${displayMoney(Number(breakfastAddon.breakfastPricePerNight), String(data.currency ?? "RWF"))} / night`
                        : "No breakfast included"}
                    </div>
                  ) : null}
                </div>
              </div>

              {/* Details */}
              <div className="mt-6 bg-card rounded-xl shadow-card p-5">
                <div className="text-sm font-semibold text-foreground mb-2">{t("propertyDetails.aboutThisPlace")}</div>
                {(data.bedrooms || data.bathrooms || data.beds || data.max_guests) ? (
                  <div className="flex flex-wrap gap-2 text-sm text-muted-foreground">
                    {data.max_guests ? (
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-border px-3 py-1">
                        {t("tourDetails.upToGuests", { count: data.max_guests })}
                      </span>
                    ) : null}
                    {data.bedrooms ? (
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-border px-3 py-1">
                        <DoorOpen className="h-3.5 w-3.5" />
                        {t("propertyDetails.bedrooms", { count: data.bedrooms })}
                      </span>
                    ) : null}
                    {data.beds ? (
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-border px-3 py-1">
                        <BedDouble className="h-3.5 w-3.5" />
                        {t("propertyDetails.beds", { count: data.beds })}
                      </span>
                    ) : null}
                    {data.bathrooms ? (
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-border px-3 py-1">
                        {t("propertyDetails.bathrooms", { count: data.bathrooms })}
                      </span>
                    ) : null}
                  </div>
                ) : null}

                {data.amenities && data.amenities.length > 0 ? (
                  <div className="mt-4">
                    <div className="text-sm font-semibold text-foreground mb-2">{t("propertyDetails.amenities")}</div>
                    <div className="flex flex-wrap gap-2">
                      {data.amenities.map((a) => (
                        <span
                          key={a}
                          className="text-xs px-3 py-1 rounded-full border border-border text-muted-foreground inline-flex items-center gap-2"
                        >
                          {(() => {
                            const m = amenityByValue.get(a);
                            if (!m) return null;
                            const Icon = m.icon;
                            return <Icon className="w-3.5 h-3.5" />;
                          })()}
                          {amenityByValue.get(a)?.label ?? a}
                        </span>
                      ))}
                    </div>
                  </div>
                ) : null}

                {hasConferenceRoom ? (
                  <div className="mt-4 rounded-lg border border-border p-3">
                    <div className="text-sm font-semibold text-foreground">Conference room available</div>
                    <div className="mt-1 text-xs text-muted-foreground space-y-1">
                      {data.conference_room_price ? (
                        <p>Price: {displayMoney(Number(data.conference_room_price), String(data.currency ?? "RWF"))}</p>
                      ) : null}
                      {data.conference_room_capacity ? (
                        <p>Capacity: {data.conference_room_capacity} people</p>
                      ) : null}
                      {data.conference_room_duration_hours ? (
                        <p>Duration: {Math.max(1, Number(data.conference_room_duration_hours || 1))} hour(s)</p>
                      ) : null}
                      {conferenceEquipmentLabels.length > 0 ? (
                        <p>Equipment: {conferenceEquipmentLabels.join(", ")}</p>
                      ) : null}
                    </div>
                  </div>
                ) : null}

                {isHotelListing ? (
                  <div className="mt-4 rounded-lg border border-border p-3">
                    <div className="text-sm font-semibold text-foreground">Rooms in this hotel</div>
                    {isLoadingLinkedRooms ? (
                      <p className="mt-2 text-xs text-muted-foreground">Loading hotel rooms...</p>
                    ) : linkedRooms.length > 0 ? (
                      <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {linkedRooms.map((room) => {
                          const monthlyOnly = Boolean(room.monthly_only_listing);
                          const roomImage = (room.images || []).find(Boolean) || null;
                          const roomBeds = room.beds ?? room.bedrooms ?? null;
                          const roomMeta = [
                            roomBeds ? `Each unit has: ${roomBeds} ${roomBeds > 1 ? "beds" : "bed"}` : null,
                            room.max_guests ? `Up to ${room.max_guests} guests` : null,
                          ]
                            .filter(Boolean)
                            .join(" • ");
                          const roomPriceLabel = monthlyOnly
                            ? `${displayMoney(Number(room.price_per_month ?? 0), String(room.currency ?? "RWF"))} / month`
                            : `${displayMoney(Number(room.price_per_night ?? 0), String(room.currency ?? "RWF"))} / night`;

                          return (
                            <Link
                              key={room.id}
                              to={`/properties/${room.id}`}
                              className="group overflow-hidden rounded-xl border border-border bg-background hover:border-primary/30 hover:shadow-sm transition-all"
                            >
                              <div className="relative aspect-[16/10] w-full bg-muted/50 overflow-hidden">
                                {roomImage ? (
                                  <img
                                    src={optimizedImageUrl(roomImage, 720, 450)}
                                    alt={room.title}
                                    className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                                    loading="lazy"
                                  />
                                ) : (
                                  <div className="h-full w-full flex items-center justify-center text-xs text-muted-foreground">
                                    No image available
                                  </div>
                                )}
                                <div className="absolute top-2 left-2 rounded-full border border-border/60 bg-background/90 backdrop-blur px-2 py-0.5 text-[10px] font-medium text-foreground">
                                  {room.property_type || "Room"}
                                </div>
                              </div>

                              <div className="p-3">
                                <p className="text-sm font-semibold text-foreground truncate">{room.title}</p>
                                <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                                  {roomBeds ? (
                                    <span className="inline-flex items-center gap-1">
                                      <BedDouble className="w-3.5 h-3.5" />
                                      {roomBeds} {roomBeds > 1 ? "beds" : "bed"}
                                    </span>
                                  ) : null}
                                  {room.max_guests ? (
                                    <span className="inline-flex items-center gap-1">
                                      <User className="w-3.5 h-3.5" />
                                      Up to {room.max_guests} guests
                                    </span>
                                  ) : null}
                                </div>
                                <p className="mt-2 text-[11px] text-muted-foreground truncate">{roomMeta || room.location}</p>
                                <p className="mt-2 text-sm font-semibold text-primary">{roomPriceLabel}</p>
                              </div>
                            </Link>
                          );
                        })}
                      </div>
                    ) : (
                      <p className="mt-2 text-xs text-muted-foreground">No room listings have been added to this hotel yet.</p>
                    )}
                  </div>
                ) : null}

                <div className="mt-5 flex flex-col sm:flex-row gap-3">
                  <Button variant="outline" onClick={addPropertyToTripCart}>
                    {isInTripCart ? t("common.addedToCart") : t("common.addToTripCart")}
                  </Button>
                </div>
              </div>

              {/* Host */}
              <div className="mt-8">
                <h2 className="text-base font-semibold text-foreground">Meet your host</h2>
                <Link
                  to={`/hosts/${encodeURIComponent(String(data.host_id))}`}
                  className="block mt-4"
                  aria-label={t("propertyDetails.viewHostProfile")}
                >
                  <div className="bg-card rounded-xl border border-border/60 p-4 md:p-5">
                    <div className="flex flex-col gap-4">
                      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                        <div className="flex flex-col items-center sm:items-start gap-2 min-w-[110px]">
                          <div className="relative shrink-0">
                            {hostProfile?.avatar_url ? (
                              <img
                                src={hostProfile.avatar_url}
                                alt={hostProfile.full_name ?? t("propertyDetails.hostAlt")}
                                className="w-16 h-16 md:w-20 md:h-20 rounded-full object-cover border border-border"
                                loading="lazy"
                                onError={(e) => {
                                  e.currentTarget.style.display = 'none';
                                  const fallback = e.currentTarget.nextElementSibling as HTMLElement;
                                  if (fallback) fallback.style.display = 'flex';
                                }}
                              />
                            ) : null}
                            <div
                              className={`w-16 h-16 md:w-20 md:h-20 rounded-full border border-border items-center justify-center ${hostProfile?.avatar_url ? 'hidden' : 'flex'
                                } ${hostProfile?.full_name ? 'bg-primary/10' : 'bg-muted'}`}
                            >
                              {hostProfile?.full_name ? (
                                <span className="text-primary font-semibold text-lg">
                                  {hostProfile.full_name
                                    .split(' ')
                                    .map((name) => name[0])
                                    .join('')
                                    .toUpperCase()
                                    .slice(0, 2)}
                                </span>
                              ) : (
                                <User className="w-8 h-8 text-muted-foreground" />
                              )}
                            </div>
                            {hostVerified ? (
                              <span className="absolute -bottom-1 -right-1 w-6 h-6 rounded-full bg-primary text-primary-foreground flex items-center justify-center border-2 border-background">
                                <BadgeCheck className="w-3.5 h-3.5" />
                              </span>
                            ) : null}
                          </div>

                          <div className="min-w-0 text-center sm:text-left">
                            <div className="text-base md:text-lg font-medium text-foreground leading-tight">
                              {(hostProfile?.nickname || hostProfile?.full_name)?.trim() || "Host Profile Unavailable"}
                            </div>
                            <div className="mt-1 text-xs text-muted-foreground">Host</div>
                          </div>
                        </div>

                        <div className="grid grid-cols-3 gap-2 sm:gap-3 w-full sm:w-auto sm:min-w-[330px]">
                          <div className="rounded-lg border border-border/70 px-2 py-2 text-center">
                            <div className="text-lg md:text-xl font-semibold text-foreground leading-none">{hostStats?.reviewCount ?? 0}</div>
                            <div className="mt-1 text-[11px] md:text-xs font-medium text-muted-foreground whitespace-nowrap">Reviews</div>
                          </div>

                          <div className="rounded-lg border border-border/70 px-2 py-2 text-center">
                            <div className="text-lg md:text-xl font-semibold text-foreground leading-none inline-flex items-center gap-1">
                              {hostStats?.rating ? hostStats.rating.toFixed(1) : "0.0"}
                              <Star className="w-4 h-4 fill-yellow-400 text-yellow-400" />
                            </div>
                            <div className="mt-1 text-[11px] md:text-xs font-medium text-muted-foreground whitespace-nowrap">Rating</div>
                          </div>

                          <div className="rounded-lg border border-border/70 px-2 py-2 text-center">
                            <div className="text-lg md:text-xl font-semibold text-foreground leading-none">
                              {(() => {
                                const since = hostStats?.hostingSince || hostProfile?.created_at;
                                if (!since) return "0";
                                const startedAt = new Date(since).getTime();
                                if (!Number.isFinite(startedAt)) return "0";
                                const elapsedMs = Date.now() - startedAt;
                                const months = Math.floor(elapsedMs / (1000 * 60 * 60 * 24 * 30));
                                return String(Math.max(0, months));
                              })()}
                            </div>
                            <div className="mt-1 text-[11px] md:text-xs font-medium text-muted-foreground whitespace-nowrap">Hosting</div>
                          </div>
                        </div>
                      </div>

                      {hostProfile?.bio ? (
                        <p className="text-sm text-foreground/90 leading-relaxed whitespace-pre-line">{hostProfile.bio}</p>
                      ) : null}

                    </div>
                  </div>
                </Link>
                <div className="mt-3">
                  <HostSocialActions
                    hostId={String(data.host_id)}
                    hostName={(hostProfile?.nickname || hostProfile?.full_name || "").trim()}
                  />
                </div>
              </div>

              {/* Reviews preview */}
              {topReviews && topReviews.length > 0 ? (
                <div className="mt-8 bg-card rounded-xl shadow-card p-5">
                  <div className="flex items-center justify-between gap-3 mb-4">
                    <h2 className="text-lg font-semibold text-foreground">Reviews</h2>
                    <Link to={`/hosts/${encodeURIComponent(String(data.host_id))}/reviews`}>
                      <Button variant="ghost" size="sm">
                        View all
                      </Button>
                    </Link>
                  </div>
                  <div className="space-y-4">
                    {topReviews.map((r) => {
                      const { inferredName, cleanedComment } = parseReviewedByPrefix(r.comment);
                      const displayName = /^(guest|anonymous)$/i.test(String(r.reviewer_name || "").trim())
                        ? inferredName || "Guest"
                        : r.reviewer_name;
                      const displayComment = cleanedComment || r.comment;

                      return (
                        <div key={r.id} className="border border-border rounded-lg p-4">
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                              <div className="flex items-center gap-1">
                                {[1, 2, 3, 4, 5].map((star) => (
                                  <Star
                                    key={star}
                                    className={`w-4 h-4 ${star <= r.rating
                                        ? "fill-yellow-400 text-yellow-400"
                                        : "fill-gray-200 text-gray-200 dark:fill-gray-700 dark:text-gray-700"
                                      }`}
                                  />
                                ))}
                              </div>
                              <span className="text-sm font-medium text-foreground">{displayName}</span>
                            </div>
                            <div className="text-xs text-muted-foreground">
                              {new Date(r.created_at).toLocaleDateString()}
                            </div>
                          </div>
                          {displayComment ? (
                            <p className="mt-2 text-sm text-foreground/90 leading-relaxed">{displayComment}</p>
                          ) : null}
                        </div>
                      );
                    })}
                  </div>
                </div>
              ) : null}

              {/* House Rules */}
              <div className="mt-8 bg-card rounded-xl shadow-card p-5">
                <h2 className="text-lg font-semibold text-foreground mb-4">{t("propertyDetails.houseRules")}</h2>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6 text-sm">
                  <div className="space-y-5">
                    {data.check_in_time ? (
                      <div className="flex items-center gap-3">
                        <span className="text-muted-foreground">{t("propertyDetails.checkInLabel")}:</span>
                        <span className="font-semibold text-foreground">{data.check_in_time?.slice(0, 5)}</span>
                      </div>
                    ) : null}
                    <div className="flex items-center gap-3">
                      <span className="text-muted-foreground">{t("propertyDetails.smokingLabel")}:</span>
                      <span className={`font-semibold ${data.smoking_allowed ? "text-green-600" : "text-red-600"}`}>
                        {data.smoking_allowed ? "Yes" : "No"}
                      </span>
                    </div>
                  </div>

                  <div className="space-y-5">
                    {data.check_out_time ? (
                      <div className="flex items-center gap-3">
                        <span className="text-muted-foreground">{t("propertyDetails.checkOutLabel")}:</span>
                        <span className="font-semibold text-foreground">{data.check_out_time?.slice(0, 5)}</span>
                      </div>
                    ) : null}
                    <div className="flex items-center gap-3">
                      <span className="text-muted-foreground">{t("propertyDetails.eventsLabel")}:</span>
                      <span className={`font-semibold ${data.events_allowed ? "text-green-600" : "text-red-600"}`}>
                        {data.events_allowed ? "Yes" : "No"}
                      </span>
                    </div>
                  </div>

                  <div className="space-y-5">
                    <div className="flex items-center gap-3">
                      <span className="text-muted-foreground">{t("propertyDetails.maxGuestsLabel")}:</span>
                      <span className="font-semibold text-foreground">{data.max_guests}</span>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="text-muted-foreground">{t("propertyDetails.petsLabel")}:</span>
                      <span className={`font-semibold ${data.pets_allowed ? "text-green-600" : "text-red-600"}`}>
                        {data.pets_allowed ? "Yes" : "No"}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Cancellation policy */}
              <div className="mt-8 bg-card rounded-xl shadow-card p-5">
                <h2 className="text-lg font-semibold text-foreground mb-2">{t("propertyDetails.cancellationTitle")}</h2>
                <p className="text-sm text-muted-foreground mb-4">
                  Policy: <span className="font-medium text-foreground">{(data.cancellation_policy ?? "fair")}{nights >= 30 ? " (Monthly)" : ""}</span>
                </p>
                <div className="text-sm text-muted-foreground space-y-3">
                  {nights >= 30 ? (
                    // Monthly stay policies (30+ days)
                    ((data.cancellation_policy ?? "fair") === "strict") ? (
                      <ul className="list-disc pl-5 space-y-1">
                        <li>15-30 days before check-in: 75% refund (minus applicable service or processing fees)</li>
                        <li>7-15 days before check-in: 50% refund (minus applicable service or processing fees)</li>
                        <li>0-7 days before check-in: 25% refund (minus applicable service or processing fees)</li>
                        <li>No-shows: Non-refundable</li>
                      </ul>
                    ) : (
                      // Fair monthly policy (default for monthly stays)
                      <ul className="list-disc pl-5 space-y-1">
                        <li>7-15 days before check-in: 75% refund (minus applicable service or processing fees)</li>
                        <li>3-7 days before check-in: 50% refund (minus applicable service or processing fees)</li>
                        <li>0-3 days before check-in: 25% refund (minus applicable service or processing fees)</li>
                        <li>No-shows: Non-refundable</li>
                      </ul>
                    )
                  ) : (
                    // Standard short-stay policies
                    ((data.cancellation_policy ?? "fair") === "strict") ? (
                      <ul className="list-disc pl-5 space-y-1">
                        <li>15-30 days before check-in: Full refund (minus fees)</li>
                        <li>7-15 days before check-in: 75% refund (minus fees)</li>
                        <li>3-7 days before check-in: 50% refund (minus fees)</li>
                        <li>1-3 days before check-in: 25% refund (minus fees)</li>
                        <li>0-1 day before check-in: No refund</li>
                        <li>No-shows: Non-refundable</li>
                      </ul>
                    ) : (data.cancellation_policy ?? "fair") === "lenient" ? (
                      <ul className="list-disc pl-5 space-y-1">
                        <li>3-7 days before check-in: Full refund (minus fees)</li>
                        <li>1-3 days before check-in: 75% refund (minus fees)</li>
                        <li>0-1 day before check-in: 50% refund</li>
                        <li>No-shows: Non-refundable</li>
                      </ul>
                    ) : (
                      <ul className="list-disc pl-5 space-y-1">
                        <li>7-15 days before check-in: Full refund (minus fees)</li>
                        <li>3-7 days before check-in: 75% refund (minus fees)</li>
                        <li>1-3 days before check-in: 50% refund (minus fees)</li>
                        <li>0-1 day before check-in: 25% refund</li>
                        <li>No-shows: Non-refundable</li>
                      </ul>
                    )
                  )}
                </div>
              </div>

              {/* Location & Interactive Map Section */}
              <div id="property-map-section" className="mt-8 bg-card rounded-xl shadow-card p-5 border border-border/60">
                <PropertyMap
                  title={data.title}
                  location={data.location}
                  address={data.address}
                  latitude={data.latitude}
                  longitude={data.longitude}
                  lat={data.lat}
                  lng={data.lng}
                  imageUrl={data.main_image || data.images?.[0]}
                  pricePerNight={data.price_per_night}
                  currency={data.currency}
                  showBoundary={true}
                  boundaryRadiusMeters={450}
                />
              </div>

              {/* Booking */}
              <div id="property-booking-card" className="booking-sticky-card mt-8 bg-card rounded-xl shadow-card p-5 lg:sticky lg:top-24 lg:z-20 border border-border/60 transition-all duration-300 hover:shadow-xl">
                <h2 className="text-lg font-semibold text-foreground mb-4">
                  {isMonthlyOnlyListing ? "Book this monthly stay" : t("propertyDetails.bookThisStay")}
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <Label>{t("propertyDetails.checkIn")}</Label>
                    <Popover open={checkInCalendarOpen} onOpenChange={(open) => {
                      setCheckInCalendarOpen(open);
                      if (open) setCheckOutCalendarOpen(false);
                    }}>
                      <PopoverTrigger asChild>
                        <Button
                          type="button"
                          variant="outline"
                          className="w-full justify-start text-left font-normal"
                        >
                          <CalendarIcon className="mr-2 h-4 w-4" />
                          {checkIn ? format(checkIn, "MMM dd, yyyy") : <span>Pick a date</span>}
                        </Button>
                      </PopoverTrigger>
                      <PopoverContent
                        className="w-auto p-0"
                        align="start"
                        onOpenAutoFocus={(event) => event.preventDefault()}
                        onCloseAutoFocus={(event) => event.preventDefault()}
                      >
                        <TooltipProvider delayDuration={120}>
                          <Calendar
                            mode="single"
                            selected={checkIn}
                            onSelect={handleCheckInSelect}
                            disabled={disabledDates}
                            modifiers={{ blocked: blockedDateRanges }}
                            modifiersClassNames={{ blocked: "line-through text-destructive font-medium" }}
                            components={{
                              DayContent: ({ date }: any) => {
                                const blocked = isDateBlocked(date);
                                const blockedReason = blocked ? getBlockedReasonForDate(date) : null;
                                const content = (
                                  <div
                                    className="relative flex h-9 w-9 items-center justify-center"
                                    aria-label={blockedReason ? `${date.getDate()} - ${blockedReason}` : undefined}
                                  >
                                    <span>{date.getDate()}</span>
                                    {blocked ? <Ban className="absolute h-3.5 w-3.5 text-destructive" /> : null}
                                  </div>
                                );

                                if (!blockedReason) return content;

                                return (
                                  <Tooltip>
                                    <TooltipTrigger asChild>{content}</TooltipTrigger>
                                    <TooltipContent side="top">{blockedReason}</TooltipContent>
                                  </Tooltip>
                                );
                              },
                            }}
                          />
                        </TooltipProvider>
                      </PopoverContent>
                    </Popover>
                  </div>
                  <div>
                    <Label>{t("propertyDetails.checkOut")}</Label>
                    <Popover open={checkOutCalendarOpen} onOpenChange={(open) => {
                      setCheckOutCalendarOpen(open);
                      if (open) setCheckInCalendarOpen(false);
                    }}>
                      <PopoverTrigger asChild>
                        <Button
                          type="button"
                          variant="outline"
                          className="w-full justify-start text-left font-normal"
                        >
                          <CalendarIcon className="mr-2 h-4 w-4" />
                          {checkOut ? format(checkOut, "MMM dd, yyyy") : <span>Pick a date</span>}
                        </Button>
                      </PopoverTrigger>
                      <PopoverContent
                        className="w-auto p-0"
                        align="start"
                        onOpenAutoFocus={(event) => event.preventDefault()}
                        onCloseAutoFocus={(event) => event.preventDefault()}
                      >
                        <TooltipProvider delayDuration={120}>
                          <Calendar
                            mode="single"
                            selected={checkOut}
                            onSelect={handleCheckOutSelect}
                            disabled={isCheckoutDateDisabled}
                            modifiers={{ blocked: blockedDateRanges }}
                            modifiersClassNames={{ blocked: "line-through text-destructive font-medium" }}
                            components={{
                              DayContent: ({ date }: any) => {
                                const blocked = isDateBlocked(date);
                                const blockedReason = blocked ? getBlockedReasonForDate(date) : null;
                                const content = (
                                  <div
                                    className="relative flex h-9 w-9 items-center justify-center"
                                    aria-label={blockedReason ? `${date.getDate()} - ${blockedReason}` : undefined}
                                  >
                                    <span>{date.getDate()}</span>
                                    {blocked ? <Ban className="absolute h-3.5 w-3.5 text-destructive" /> : null}
                                  </div>
                                );

                                if (!blockedReason) return content;

                                return (
                                  <Tooltip>
                                    <TooltipTrigger asChild>{content}</TooltipTrigger>
                                    <TooltipContent side="top">{blockedReason}</TooltipContent>
                                  </Tooltip>
                                );
                              },
                            }}
                          />
                        </TooltipProvider>
                      </PopoverContent>
                    </Popover>
                  </div>
                  <div>
                    <Label htmlFor="guests">Guests (max {data.max_guests})</Label>
                    <Input
                      id="guests"
                      type="number"
                      min={1}
                      max={data.max_guests}
                      value={guests}
                      onChange={(e) => setGuests(Number(e.target.value))}
                    />
                  </div>
                </div>

                {/* Show blocked dates if any (present and future only) */}
                {upcomingBlockedDates.length > 0 && (
                  <div className="mt-3">
                    <p className="mb-2 text-sm font-medium text-muted-foreground">
                      Unavailable Dates:
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {upcomingBlockedDates
                        .slice(0, 5)
                        .map((blocked) => {
                          const startDate = parseDateParamLocal(blocked.start_date) || new Date(blocked.start_date);
                          const endDate = parseDateParamLocal(blocked.end_date) || new Date(blocked.end_date);
                          const start = startDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
                          const end = endDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
                          return `${start} - ${end}`;
                        })
                        .join(', ')}
                      {upcomingBlockedDates.length > 5
                        ? ` +${upcomingBlockedDates.length - 5} more`
                        : ''}
                    </p>
                  </div>
                )}

                {isMonthlyOnlyListing && (
                  <div className="mt-3 rounded-md border border-border p-3 text-xs text-muted-foreground">
                    Minimum stay: 30 nights. Pricing is billed monthly.
                  </div>
                )}

                {hasConferenceRoom ? (
                  <div className="mt-3 rounded-md border border-border p-3 text-xs text-muted-foreground">
                    <p className="font-medium text-foreground mb-1">Conference room details</p>
                    <p>
                      {data.conference_room_price
                        ? `Price: ${displayMoney(Number(data.conference_room_price), String(data.currency ?? "RWF"))}`
                        : "Price available on request"}
                      {" · "}
                      {data.conference_room_capacity
                        ? `Capacity: ${data.conference_room_capacity} people`
                        : "Capacity available on request"}
                      {" · "}
                      {data.conference_room_duration_hours
                        ? `Duration: ${Math.max(1, Number(data.conference_room_duration_hours || 1))} hour(s)`
                        : "Duration available on request"}
                    </p>
                  </div>
                ) : null}

                <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-[15rem] flex-1 text-sm leading-relaxed text-muted-foreground">
                    {nights > 0 ? (
                      <>
                        {isMonthlyOnlyListing
                          ? `${stayUnits.months} month${stayUnits.months === 1 ? "" : "s"} • Total: `
                          : `${nights} night${nights === 1 ? "" : "s"} • Total: `}
                        <span className="font-semibold text-foreground whitespace-nowrap">
                          {displayMoney(Number(totalWithBreakfast), String(data.currency ?? "RWF"))}
                        </span>
                        {breakfastAddon.breakfastEnabled ? (
                          <span className="mt-1 block text-primary font-medium sm:ml-2 sm:mt-0 sm:inline">
                            {breakfastAddon.includeBreakfast && breakfastAddon.total > 0
                              ? `• Breakfast +${displayMoney(Number(breakfastAddon.total), String(data.currency ?? "RWF"))}`
                              : "• Breakfast Free"}
                          </span>
                        ) : null}
                        {stayDiscount.amount > 0 && stayDiscount.label ? (
                          <span className="mt-1 block text-green-600 font-medium sm:ml-2 sm:mt-0 sm:inline">
                            • You save {displayMoney(Number(stayDiscount.amount), String(data.currency ?? "RWF"))}
                          </span>
                        ) : null}
                      </>
                    ) : (
                      <>Select valid dates to see total.</>
                    )}
                  </div>
                  <div className="flex w-full items-center gap-2 sm:w-auto sm:justify-end">
                    {(() => {
                      const bookingDisabled = booking || nights <= 0 || (isMonthlyOnlyListing && nights < 30) || isStayBlocked || (addedAddOn && !isInTripCart);
                      const bookingCtaLabel = booking
                        ? t("common.processing")
                        : isStayBlocked
                          ? "Dates Unavailable"
                          : addedAddOn
                            ? isInTripCart
                              ? t("propertyDetails.checkoutTrip")
                              : t("propertyDetails.addStayToCart")
                            : t("common.bookNow");

                      return (
                        <>
                          <Button
                            variant="outline"
                            onClick={addPropertyToTripCart}
                            disabled={booking}
                            type="button"
                            className="h-11 flex-1 sm:flex-none"
                          >
                            {isInTripCart ? t("propertyDetails.inTripCart") : t("propertyDetails.addToTripCart")}
                          </Button>
                          {!isMonthlyOnlyListing && breakfastAddon.breakfastEnabled ? (
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <Button type="button" disabled={bookingDisabled} className="h-11 flex-1 sm:flex-none">
                                  {bookingCtaLabel}
                                </Button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="end">
                                <DropdownMenuItem
                                  disabled={bookingDisabled}
                                  onSelect={(e) => {
                                    e.preventDefault();
                                    setBreakfastPlan("no_breakfast");
                                  }}
                                >
                                  {breakfastPlan === "no_breakfast" ? "No breakfast (Free) - selected" : "No breakfast (Free)"}
                                </DropdownMenuItem>
                                <DropdownMenuItem
                                  disabled={bookingDisabled}
                                  onSelect={(e) => {
                                    e.preventDefault();
                                    setBreakfastPlan("with_breakfast");
                                  }}
                                >
                                  {breakfastPlan === "with_breakfast"
                                    ? `With breakfast (+${displayMoney(Number(breakfastAddon.breakfastPricePerNight), String(data.currency ?? "RWF"))} / night) - selected`
                                    : `With breakfast (+${displayMoney(Number(breakfastAddon.breakfastPricePerNight), String(data.currency ?? "RWF"))} / night)`}
                                </DropdownMenuItem>
                                <DropdownMenuItem
                                  disabled={bookingDisabled}
                                  onSelect={() => {
                                    void submitBooking();
                                  }}
                                >
                                  Continue to checkout
                                </DropdownMenuItem>
                              </DropdownMenuContent>
                            </DropdownMenu>
                          ) : (
                            <Button
                              onClick={() => void submitBooking()}
                              disabled={bookingDisabled}
                              type="button"
                              className="h-11 flex-1 sm:flex-none"
                            >
                              {bookingCtaLabel}
                            </Button>
                          )}
                        </>
                      );
                    })()}
                  </div>
                </div>

                {!user ? (
                  <div className="mt-3 text-center">
                    <p className="text-xs text-muted-foreground">
                      No account needed to request a booking.{" "}
                      <button
                        type="button"
                        onClick={() => navigate("/auth?redirect=/properties/" + propertyId)}
                        className="text-primary hover:underline"
                      >
                        Sign in
                      </button>{" "}
                      for loyalty points.
                    </p>
                  </div>
                ) : null}

                {user ? (
                  <div className="mt-4 border-t border-border pt-4">
                    <div className="flex items-center justify-between gap-3">
                      <div className="text-sm text-muted-foreground">
                        Loyalty points: <span className="font-semibold text-foreground">{myPoints}</span>
                      </div>
                      {myPoints >= 5 ? (
                        <button
                          type="button"
                          className={`text-xs px-3 py-2 rounded-full border transition-colors ${usePoints
                              ? "bg-primary/10 border-primary text-primary"
                              : "bg-background border-border text-muted-foreground hover:text-foreground hover:border-primary"
                            }`}
                          onClick={() => setUsePoints((v) => !v)}
                        >
                          {usePoints ? "Using 5 points (5% off)" : "Use 5 points (5% off)"}
                        </button>
                      ) : (
                        <span className="text-xs text-muted-foreground">{t("propertyDetails.loyalty.earnPointsHint")}</span>
                      )}
                    </div>
                    {pointsToUse > 0 ? (
                      <div className="mt-2 text-xs text-muted-foreground">
                        {t("propertyDetails.loyalty.discountApplied")}{" "}
                        <span className="font-semibold text-foreground">
                          {displayMoney(Number(loyaltyDiscountAmount), String(data.currency ?? "RWF"))}
                        </span>
                      </div>
                    ) : null}
                  </div>
                ) : null}
              </div>

              <div className="mt-8 flex flex-col sm:flex-row gap-3">
                <Link to="/accommodations" className="w-full sm:w-auto">
                  <Button variant="outline" className="w-full">
                    {t("nav.accommodations")}
                  </Button>
                </Link>
                <Link to="/my-bookings" className="w-full sm:w-auto">
                  <Button className="w-full">{t("actions.myBookings")}</Button>
                </Link>
              </div>

              {/* Mobile Tours & Transport - Only shown on mobile after booking section */}
              <div className="lg:hidden mt-8 bg-card rounded-xl shadow-card p-5">
                <div className="flex items-center justify-between gap-4 mb-3">
                  <div className="text-sm font-semibold text-foreground">{bundleRecommendationPhrase}</div>
                  <div className="flex items-center gap-2">
                    <Link to="/tours" className="text-sm text-primary hover:underline">
                      {t("propertyDetails.viewTours")}
                    </Link>
                    <Link to="/transport" className="text-sm text-primary hover:underline">
                      {t("propertyDetails.viewTransport")}
                    </Link>
                  </div>
                </div>
                <div className="space-y-6">
                  {isLoadingRelatedAddOns ? (
                    <div className="text-sm text-muted-foreground">Finding tours and transport for this stay...</div>
                  ) : hasRelatedRecommendations ? (
                    <>
                      {relatedTours.length > 0 ? (
                        <div>
                          <div className="text-sm font-semibold text-foreground mb-3">{tourRecommendationPhrase}</div>
                          <div className="grid grid-cols-1 gap-4">
                            {relatedTours.slice(0, 6).map((tour) => (
                              <Link key={tour.id} to={tour.source === "tour_packages" ? `/tours/${tour.id}` : "/tours"} className="block">
                                <div className="rounded-xl border border-border overflow-hidden hover:shadow-md transition flex">
                                  {tour.images?.[0] ? (
                                    <img
                                      src={tour.images[0]}
                                      alt={tour.title}
                                      className="h-24 w-24 object-cover flex-shrink-0"
                                      loading="lazy"
                                    />
                                  ) : (
                                    <div className="h-24 w-24 bg-muted flex-shrink-0" />
                                  )}
                                  <div className="p-3 flex-1 min-w-0">
                                    <div className="font-medium text-foreground text-sm line-clamp-1">{tour.title}</div>
                                    <div className="text-xs text-muted-foreground line-clamp-1">{tour.location ?? ""}</div>
                                    <div className="mt-1 text-sm font-semibold text-primary">
                                      {displayMoney(Number(tour.price_per_person ?? 0), String(tour.currency ?? "RWF"))}
                                      <span className="text-xs text-muted-foreground"> {t("common.perPerson")}</span>
                                    </div>
                                    <Button
                                      variant="outline"
                                      size="sm"
                                      className="mt-2 h-8 text-xs"
                                      onClick={(e) => {
                                        e.preventDefault();
                                        e.stopPropagation();
                                        setAddedAddOn(true);
                                        void addToCart(tour.source === "tour_packages" ? "tour_package" : "tour", tour.id, 1);
                                      }}
                                    >
                                      {t("common.addToTripCart")}
                                    </Button>
                                  </div>
                                </div>
                              </Link>
                            ))}
                          </div>
                        </div>
                      ) : null}

                      {/* Airport Pickup & Transfer */}
                      {/* Airport Pickup & Transfer */}
                      {relatedTransportVehicles.filter(v => v.service_type === "airport_transfer").length > 0 ? (
                        <div>
                          <div className="text-sm font-semibold text-foreground mb-3 flex items-center gap-1.5">
                            <Plane className="w-4 h-4 text-primary" /> Airport Pickup &amp; Transfer
                          </div>
                          <div className="grid grid-cols-1 gap-3">
                            {relatedTransportVehicles.filter(v => v.service_type === "airport_transfer").slice(0, 4).map((v) => (
                              <Link key={v.id} to="/transport" className="group block">
                                <div className="rounded-2xl border border-border bg-card overflow-hidden hover:shadow-md transition-all duration-200 flex">
                                  <div className="relative w-24 flex-shrink-0 overflow-hidden">
                                    {v.image_url ? (
                                      <img src={v.image_url} alt={v.title} className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105" loading="lazy" />
                                    ) : (
                                      <div className="h-full w-full bg-muted flex items-center justify-center">
                                        <Plane className="w-6 h-6 text-muted-foreground/40" />
                                      </div>
                                    )}
                                    <div className="absolute inset-0 bg-gradient-to-r from-transparent to-black/20" />
                                  </div>
                                  <div className="p-3 flex-1 min-w-0 flex flex-col justify-between">
                                    <div>
                                      <div className="font-semibold text-foreground text-sm line-clamp-1">{v.title}</div>
                                      <div className="flex flex-wrap gap-1 mt-1.5">
                                        {v.provider_name && <span className="text-[10px] text-muted-foreground">{v.provider_name}</span>}
                                        {v.vehicle_type && <span className="text-[10px] bg-muted text-muted-foreground px-1.5 py-0.5 rounded-full">{v.vehicle_type}</span>}
                                        {v.seats && <span className="text-[10px] bg-muted text-muted-foreground px-1.5 py-0.5 rounded-full flex items-center gap-0.5"><Users className="w-2.5 h-2.5" />{v.seats}</span>}
                                      </div>
                                      <div className="mt-1.5 flex items-center gap-1 text-[11px] text-primary font-medium">
                                        <MapPin className="w-3 h-3" /> Route-based pricing
                                      </div>
                                    </div>
                                    <Button size="sm" className="mt-2 h-7 text-xs rounded-lg w-full">
                                      View Routes
                                    </Button>
                                  </div>
                                </div>
                              </Link>
                            ))}
                          </div>
                        </div>
                      ) : null}

                      {/* Car Rental */}
                      {relatedTransportVehicles.filter(v => v.service_type !== "airport_transfer").length > 0 ? (
                        <div>
                          <div className="text-sm font-semibold text-foreground mb-3 flex items-center gap-1.5">
                            <Car className="w-4 h-4 text-primary" /> {transportRecommendationPhrase}
                          </div>
                          <div className="grid grid-cols-1 gap-3">
                            {relatedTransportVehicles.filter(v => v.service_type !== "airport_transfer").slice(0, 4).map((v) => (
                              <Link key={v.id} to="/transport" className="group block">
                                <div className="rounded-2xl border border-border bg-card overflow-hidden hover:shadow-md transition-all duration-200 flex">
                                  <div className="relative w-24 flex-shrink-0 overflow-hidden">
                                    {v.image_url ? (
                                      <img src={v.image_url} alt={v.title} className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105" loading="lazy" />
                                    ) : (
                                      <div className="h-full w-full bg-muted flex items-center justify-center">
                                        <Car className="w-6 h-6 text-muted-foreground/40" />
                                      </div>
                                    )}
                                    <div className="absolute inset-0 bg-gradient-to-r from-transparent to-black/20" />
                                  </div>
                                  <div className="p-3 flex-1 min-w-0 flex flex-col justify-between">
                                    <div>
                                      <div className="font-semibold text-foreground text-sm line-clamp-1">{v.title}</div>
                                      <div className="flex flex-wrap gap-1 mt-1.5">
                                        {v.provider_name && <span className="text-[10px] text-muted-foreground">{v.provider_name}</span>}
                                        {v.vehicle_type && <span className="text-[10px] bg-muted text-muted-foreground px-1.5 py-0.5 rounded-full">{v.vehicle_type}</span>}
                                        {v.seats && <span className="text-[10px] bg-muted text-muted-foreground px-1.5 py-0.5 rounded-full flex items-center gap-0.5"><Users className="w-2.5 h-2.5" />{v.seats}</span>}
                                      </div>
                                      <div className="mt-1.5 text-sm font-bold text-primary leading-none">
                                        {displayMoney(Number(v.price_per_day ?? 0), String(v.currency ?? "RWF"))}
                                        <span className="text-[10px] font-normal text-muted-foreground ml-0.5">/day</span>
                                      </div>
                                    </div>
                                    <Button
                                      size="sm"
                                      className="mt-2 h-7 text-xs rounded-lg w-full"
                                      onClick={(e) => {
                                        e.preventDefault();
                                        e.stopPropagation();
                                        setAddedAddOn(true);
                                        void addToCart("transport_vehicle", v.id, 1);
                                      }}
                                    >
                                      {t("common.addToTripCart")}
                                    </Button>
                                  </div>
                                </div>
                              </Link>
                            ))}
                          </div>
                        </div>
                      ) : null}
                    </>
                  ) : (
                    <div className="text-sm text-muted-foreground">No add-ons are available yet for this stay. Use the links above to browse all tours and transport.</div>
                  )}
                </div>
              </div>
            </div>
          </div>
        ) : null}
      </div>

      {data ? (
        <div className="fixed inset-x-0 bottom-0 z-40 border-t border-border/70 bg-background/95 backdrop-blur-xl shadow-[0_-10px_30px_rgba(15,23,42,0.08)]">
          <div
            className="container mx-auto px-4 lg:px-8 py-3 flex items-center justify-between gap-4"
            style={{ paddingBottom: "max(0.75rem, env(safe-area-inset-bottom))" }}
          >
            <div className="min-w-0 leading-tight">
              <div className="flex items-baseline gap-2">
                <p className="text-xl sm:text-2xl font-extrabold tracking-tight text-foreground truncate">
                  {displayMoney(
                    Number(isMonthlyOnlyListing ? data.price_per_month ?? 0 : effectiveDisplayPrice),
                    String(data.currency ?? "RWF")
                  )}
                </p>
                <p className="text-xs sm:text-sm font-semibold text-muted-foreground whitespace-nowrap">
                  {isMonthlyOnlyListing ? "/ month" : "/ night"}
                </p>
              </div>
              <div className="hidden sm:flex items-center gap-2 text-xs text-muted-foreground mt-0.5 truncate">
                <span className="truncate max-w-[280px] lg:max-w-[420px] font-medium text-foreground/80">
                  {data.title}
                </span>
                {checkIn && checkOut ? (
                  <>
                    <span>•</span>
                    <span className="text-foreground/70 font-medium">
                      {format(checkIn, "MMM d")} - {format(checkOut, "MMM d")} ({nights} {nights === 1 ? "night" : "nights"})
                    </span>
                  </>
                ) : null}
              </div>
            </div>
            <Button
              className="h-12 min-w-[7.75rem] sm:min-w-[9rem] rounded-xl bg-[#ff385c] px-6 text-base font-semibold text-white shadow-md hover:bg-[#e73353] active:scale-95 transition-all"
              onClick={() => {
                const el = document.getElementById("property-booking-card");
                if (el) {
                  el.scrollIntoView({ behavior: "smooth", block: "center" });
                  el.classList.add("ring-2", "ring-[#ff385c]", "ring-offset-2");
                  setTimeout(() => {
                    el.classList.remove("ring-2", "ring-[#ff385c]", "ring-offset-2");
                  }, 1800);
                }
              }}
            >
              Book
            </Button>
          </div>
        </div>
      ) : null}

      <Footer />
    </div>
  );
}
