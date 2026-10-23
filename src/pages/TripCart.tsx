import { calculateBookingFinancialsFromDiscountedListing, calculateGuestTotal } from "@/lib/fees";
import { useMemo, useEffect, useState, useCallback } from "react";
import { useNavigate, Link } from "react-router-dom";
import { getTourPriceSuffix, getTourPricingModel } from "@/lib/tour-pricing";
import { calculatePropertyStayPrice, CustomPriceRange, PropertyStayPricing } from "@/lib/property-pricing";
import { useTranslation } from "react-i18next";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/contexts/AuthContext";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { usePreferences } from "@/hooks/usePreferences";
import { formatMoney } from "@/lib/money";
import { useTripCart, getGuestCart, getCartItemMetadata, saveCartItemMetadata, CartItemMetadata } from "@/hooks/useTripCart";
import { useFxRates } from "@/hooks/useFxRates";
import { convertAmount, roundToCurrency } from "@/lib/fx";
import { clearQueuedPromoPrefillCode, readQueuedPromoPrefillCode } from "@/lib/promoPrefill";
import { 
  Trash2, 
  Tag, 
  ShoppingBag, 
  ArrowRight, 
  Minus, 
  Plus,
  MapPin,
  Calendar,
  Users,
  Home,
  Car,
  Loader2,
  Clock,
  Pencil,
  Luggage,
  X,
  Plane
} from "lucide-react";
import { cn } from "@/lib/utils";

interface CartItem {
  id: string;
  item_type: string;
  reference_id: string;
  quantity: number;
  title: string;
  price: number;
  currency: string;
  image?: string;
  meta?: string;
  metadata?: CartItemMetadata;
  weekly_discount?: number;
  monthly_discount?: number;
  transport_vehicle_id?: string;
}

const getLocalDateInputValue = (date = new Date()) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

export default function TripCart() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { user, isLoading: authLoading } = useAuth();
  const { toast } = useToast();
  const { currency: preferredCurrency } = usePreferences();
  const { guestCart, removeFromCart, clearCart, updateQuantity } = useTripCart();
  const { usdRates } = useFxRates();
  const queryClient = useQueryClient();
  
  // Discount code state
  const [discountCode, setDiscountCode] = useState("");
  const [appliedDiscount, setAppliedDiscount] = useState<any>(null);
  const [validatingCode, setValidatingCode] = useState(false);
  const [prefillAttempted, setPrefillAttempted] = useState(false);
  
  // Edit dates modal state
  const [editingItem, setEditingItem] = useState<CartItem | null>(null);
  const [editCheckIn, setEditCheckIn] = useState("");
  const [editCheckOut, setEditCheckOut] = useState("");
  const [editGuests, setEditGuests] = useState(1);
  const todayLocal = getLocalDateInputValue();
  
  // Track unavailable items
  const [unavailableItemIds, setUnavailableItemIds] = useState<string[]>([]);

  // Persist applied discount to localStorage for checkout
  useEffect(() => {
    if (appliedDiscount) {
      localStorage.setItem("applied_discount", JSON.stringify(appliedDiscount));
    } else {
      localStorage.removeItem("applied_discount");
    }
  }, [appliedDiscount]);

  // Load applied discount from localStorage on mount
  useEffect(() => {
    const savedDiscount = localStorage.getItem("applied_discount");
    if (savedDiscount) {
      try {
        setAppliedDiscount(JSON.parse(savedDiscount));
      } catch (e) {
        localStorage.removeItem("applied_discount");
      }
    }
  }, []);

  // Fetch cart items with details
  const { data: cartItems = [], isLoading } = useQuery({
    queryKey: ["trip_cart", user?.id, guestCart.map(i => i.id).join(",")],
    queryFn: async () => {
      const cartSource = user ? await fetchUserCart() : await fetchGuestCart();
      return cartSource;
    },
    enabled: !authLoading,
  });

  async function fetchUserCart(): Promise<CartItem[]> {
    const { data, error } = await (supabase
      .from("trip_cart_items")
      .select("id, item_type, reference_id, quantity, created_at")
      .eq("user_id", user!.id)
      .order("created_at", { ascending: false }) as any);

    if (error || !data?.length) return [];
    return enrichCartItems(data);
  }

  async function fetchGuestCart(): Promise<CartItem[]> {
    // Read directly from localStorage to avoid stale state issues
    const freshGuestCart = getGuestCart();
    if (freshGuestCart.length === 0) return [];
    return enrichCartItems(freshGuestCart.map(g => ({
      id: g.id,
      item_type: g.item_type,
      reference_id: g.reference_id,
      quantity: g.quantity,
    })));
  }

  async function enrichCartItems(items: any[]): Promise<CartItem[]> {
    const tourIds = items.filter(i => i.item_type === 'tour').map(i => String(i.reference_id));
    const packageIds = items.filter(i => i.item_type === 'tour_package').map(i => String(i.reference_id));
    const propertyIds = items.filter(i => i.item_type === 'property').map(i => String(i.reference_id));
    const vehicleIds = items.filter(i => i.item_type === 'transport_vehicle').map(i => String(i.reference_id));
    const airportPricingIds = items.filter(i => i.item_type === 'airport_transfer_pricing').map(i => String(i.reference_id));
    const routeIds = items.filter(i => i.item_type === 'transport_route').map(i => String(i.reference_id));
    const serviceIds = items.filter(i => i.item_type === 'transport_service').map(i => String(i.reference_id));

    const [tours, packages, properties, propertyCustomPrices, vehicles, airportPricing, routes, services] = await Promise.all([
      tourIds.length ? supabase.from('tours').select('id, title, price_per_person, currency, images, duration_days').in('id', tourIds).then(r => { console.log('Tours loaded:', r.data?.length); return r.data || []; }) : [],
      packageIds.length ? supabase.from('tour_packages').select('id, title, price_per_adult, currency, cover_image, gallery_images, duration').in('id', packageIds).then(r => { console.log('Packages loaded:', r.data?.length); return r.data || []; }) : [],
      propertyIds.length ? supabase.from('properties').select('id, title, price_per_night, currency, images, location, weekly_discount, monthly_discount').in('id', propertyIds).then(r => { console.log('Properties loaded:', r.data?.length); return r.data || []; }) : [],
      propertyIds.length ? ((supabase.from('property_custom_prices').select('property_id, start_date, end_date, custom_price_per_night') as any).in('property_id', propertyIds).then((r: any) => r.data || [])) : [],
      vehicleIds.length ? supabase.from('transport_vehicles').select('id, title, price_per_day, currency, image_url, vehicle_type, seats').in('id', vehicleIds).then(r => { console.log('Vehicles loaded:', r.data?.length); return r.data || []; }) : [],
      airportPricingIds.length
        ? (supabase as any)
            .from('airport_transfer_pricing')
            .select(`
              id, route_id, vehicle_id, price, currency,
              route:airport_transfer_routes(from_location, to_location, distance_km, currency),
              vehicle:transport_vehicles(title, image_url, vehicle_type, seats)
            `)
            .in('id', airportPricingIds)
            .then((r: any) => r.data || [])
        : [],
      routeIds.length ? supabase.from('transport_routes').select('id, from_location, to_location, base_price, currency').in('id', routeIds).then(r => r.data || []) : [],
      serviceIds.length ? supabase.from('transport_services').select('id, title, description').in('id', serviceIds).then(r => r.data || []) : [],
    ]) as any[];

    const maps: Record<string, Map<string, any>> = {
      tour: new Map(tours.map((t: any) => [String(t.id), t] as [string, any])),
      tour_package: new Map(packages.map((p: any) => [String(p.id), p] as [string, any])),
      property: new Map(properties.map((p: any) => [String(p.id), p] as [string, any])),
      transport_vehicle: new Map(vehicles.map((v: any) => [String(v.id), v] as [string, any])),
      airport_transfer_pricing: new Map(airportPricing.map((p: any) => [String(p.id), p] as [string, any])),
      transport_route: new Map(routes.map((r: any) => [String(r.id), r] as [string, any])),
      transport_service: new Map(services.map((s: any) => [String(s.id), s] as [string, any])),
    };

    const unavailableIds: string[] = [];
    
    const validItems = items.map(item => {
      const refId = String(item.reference_id);
      let resolvedType = item.item_type;
      let data: any = maps[resolvedType]?.get(refId);

      if (!data && resolvedType === 'tour') {
        const packageFallback = maps.tour_package.get(refId);
        if (packageFallback) {
          resolvedType = 'tour_package';
          data = packageFallback;
        }
      }

      if (!data) {
        console.warn(`Cart item not found: ${item.item_type} ${refId}`);
        unavailableIds.push(item.id);
        return null;
      }

      // Get metadata from localStorage or item
      const metadata = getCartItemMetadata(String(item.reference_id)) || item.metadata;
      let propertyStayPrice: PropertyStayPricing | null = null;
      if (resolvedType === 'property') {
        const customList = (propertyCustomPrices || []).filter((cp: any) => String(cp.property_id) === refId);
        propertyStayPrice = calculatePropertyStayPrice(
          metadata?.check_in,
          metadata?.check_out,
          Number(data.price_per_night || 0),
          customList
        );
        if (metadata) {
          metadata.stay_base_total = propertyStayPrice.baseTotal;
          metadata.custom_prices_applied = propertyStayPrice.hasCustomPrice;
          metadata.nights = propertyStayPrice.nights;
        }
      }

      const getDetails = () => {
        switch (resolvedType) {
          case 'tour':
            return { title: data.title, price: data.price_per_person, currency: data.currency || 'RWF', image: data.images?.[0], meta: `${data.duration_days} days` };
          case 'tour_package':
            return { title: data.title, price: data.price_per_adult, currency: data.currency || 'RWF', image: data.cover_image || data.gallery_images?.[0], meta: `${parseInt(data.duration) || 1} days` };
          case 'property':
            return { 
              title: data.title, 
              price: propertyStayPrice ? propertyStayPrice.averageNightlyRate : data.price_per_night, 
              currency: data.currency || 'RWF', 
              image: data.images?.[0], 
              meta: data.location,
              weekly_discount: data.weekly_discount,
              monthly_discount: data.monthly_discount
            };
          case 'transport_vehicle':
            return { title: data.title, price: data.price_per_day, currency: data.currency || 'RWF', image: data.image_url, meta: `${data.vehicle_type} • ${data.seats} seats` };
          case 'airport_transfer_pricing': {
            const route = data.route || null;
            const vehicle = data.vehicle || null;
            const routeLabel = route ? `${route.from_location} → ${route.to_location}` : 'Airport pick-up/drop-off';
            return {
              title: routeLabel,
              price: Number(data.price || 0),
              currency: data.currency || route?.currency || 'RWF',
              image: vehicle?.image_url,
              meta: vehicle?.title ? `Airport pick-up/drop-off • ${vehicle.title}` : 'Airport pick-up/drop-off',
              transport_vehicle_id: data.vehicle_id,
            };
          }
          case 'transport_route':
            return {
              title: `${data.from_location} → ${data.to_location}`,
              price: Number(data.base_price || 0),
              currency: data.currency || 'RWF',
              meta: 'Intercity ride',
            };
          case 'transport_service':
            return {
              title: data.title,
              price: 0,
              currency: 'RWF',
              meta: data.description || 'Transport service',
            };
          default:
            return null;
        }
      };

      const details = getDetails();
      if (!details) return null;

      return { 
        id: item.id, 
        item_type: resolvedType,
        reference_id: item.reference_id, 
        quantity: item.quantity, 
        metadata,
        ...details 
      } as CartItem;
    }).filter(Boolean) as CartItem[];
    
    // Auto-remove unavailable items from cart
    if (unavailableIds.length > 0) {
      setUnavailableItemIds(unavailableIds);
      // Remove unavailable items from the database/localStorage
      for (const itemId of unavailableIds) {
        try {
          await removeFromCart(itemId);
        } catch (e) {
          console.error("Failed to remove unavailable item:", itemId, e);
        }
      }
      if (unavailableIds.length > 0) {
        toast({
          variant: "destructive",
          title: t("tripCart.itemsUnavailable", "Some items are no longer available"),
          description: t("tripCart.itemsUnavailableDesc", `${unavailableIds.length} item(s) were removed from your cart`),
        });
      }
    }
    
    return validItems;
  }

  // Validate discount code
  const applyDiscountCode = useCallback(async (
    codeInput?: string,
    options?: { silentFailure?: boolean; fromPrefill?: boolean }
  ) => {
    const normalizedCode = (codeInput ?? discountCode).trim().toUpperCase();
    if (!normalizedCode) return false;
    setValidatingCode(true);

    try {
      const { data, error } = await (supabase
        .from("discount_codes")
        .select("*")
        .eq("code", normalizedCode)
        .eq("is_active", true)
        .single() as any);

      if (error || !data) {
        if (!options?.silentFailure) {
          toast({ variant: "destructive", title: "Invalid Code", description: "Discount code not found or expired" });
        }
        return false;
      }

      if (data.valid_until && new Date(data.valid_until) < new Date()) {
        if (!options?.silentFailure) {
          toast({ variant: "destructive", title: "Expired", description: "This discount code has expired" });
        }
        return false;
      }

      if (data.max_uses && data.current_uses >= data.max_uses) {
        if (!options?.silentFailure) {
          toast({ variant: "destructive", title: "Limit Reached", description: "This discount code has reached its usage limit" });
        }
        return false;
      }

      setDiscountCode(normalizedCode);
      setAppliedDiscount(data);
      clearQueuedPromoPrefillCode();

      if (!options?.fromPrefill) {
        const fixedDiscountText = (() => {
          const discountCurrency = preferredCurrency || "RWF";
          const converted = convertAmount(data.discount_value, data.currency, discountCurrency, usdRates);
          return `${formatMoney(converted ?? data.discount_value, converted !== null ? discountCurrency : data.currency)} off`;
        })();
        toast({ title: "Discount Applied!", description: `${data.discount_type === 'percentage' ? data.discount_value + '%' : fixedDiscountText}` });
      }

      return true;
    } catch {
      if (!options?.silentFailure) {
        toast({ variant: "destructive", title: "Error", description: "Failed to validate discount code" });
      }
      return false;
    } finally {
      setValidatingCode(false);
    }
  }, [discountCode, toast, preferredCurrency, usdRates]);

  useEffect(() => {
    if (prefillAttempted || appliedDiscount) return;

    const queuedCode = readQueuedPromoPrefillCode();
    setPrefillAttempted(true);
    if (!queuedCode) return;

    setDiscountCode(queuedCode);
    void applyDiscountCode(queuedCode, { silentFailure: true, fromPrefill: true });
  }, [prefillAttempted, appliedDiscount, applyDiscountCode]);

  // Open edit dates modal
  const handleEditDates = (item: CartItem) => {
    setEditingItem(item);
    setEditCheckIn(item.metadata?.check_in || "");
    setEditCheckOut(item.metadata?.check_out || "");
    setEditGuests(item.metadata?.guests || 1);
  };

  // Save edited dates
  const handleSaveDates = () => {
    if (!editingItem) return;
    
    if (!editCheckIn || !editCheckOut) {
      toast({ variant: "destructive", title: "Missing Dates", description: "Please select both check-in and check-out dates" });
      return;
    }
    
    const checkInDate = new Date(editCheckIn);
    const checkOutDate = new Date(editCheckOut);
    
    if (checkOutDate <= checkInDate) {
      toast({ variant: "destructive", title: "Invalid Dates", description: "Check-out date must be after check-in date" });
      return;
    }
    
    const nights = Math.ceil((checkOutDate.getTime() - checkInDate.getTime()) / (1000 * 60 * 60 * 24));
    
    // Save to localStorage
    saveCartItemMetadata(editingItem.reference_id, {
      ...editingItem.metadata,
      check_in: editCheckIn,
      check_out: editCheckOut,
      guests: editGuests,
      nights,
    });
    
    // Refresh cart data
    queryClient.invalidateQueries({ queryKey: ["trip_cart"] });
    
    toast({ title: "Dates Updated", description: `${nights} night${nights > 1 ? 's' : ''} from ${checkInDate.toLocaleDateString()} to ${checkOutDate.toLocaleDateString()}` });
    setEditingItem(null);
  };

  // Calculate totals with platform fees
  const { baseSubtotal, stayDiscountTotal, subtotal, serviceFees, discount, total, currency: displayCurrency } = useMemo(() => {
    let baseSubtotalAmount = 0;
    let stayDiscountAmount = 0;
    let feesAmount = 0;
    const itemSnapshots: Array<{ discountedAfterStay: number; isAccommodation: boolean; isTransport: boolean }> = [];
    const curr = preferredCurrency || "RWF";

    cartItems.forEach((item) => {
      // For properties, use nights from metadata; for other items use quantity
      const isProperty = item.item_type === 'property';
      const isTransport = item.item_type === 'transport_vehicle' || item.item_type === 'airport_transfer_pricing' || item.item_type === 'transport_route' || item.item_type === 'transport_service';
      const nights = isProperty && item.metadata?.nights ? item.metadata.nights : 1;
      const multiplier = isProperty ? nights : item.quantity;
      const breakfastPerNight = isProperty && item.metadata?.breakfast_included
        ? Number(item.metadata?.breakfast_price_per_night || 0)
        : 0;
      const breakfastTotal = breakfastPerNight > 0 ? breakfastPerNight * nights : 0;
      
      const baseItemStayPrice = (isProperty && typeof item.metadata?.stay_base_total === 'number')
        ? item.metadata.stay_base_total
        : item.price * multiplier;

      // Calculate base price (before any discounts)
      const baseItemTotal = baseItemStayPrice + breakfastTotal;
      const convertedBase = convertAmount(baseItemTotal, item.currency, curr, usdRates) ?? baseItemTotal;
      baseSubtotalAmount += convertedBase;
      
      // Calculate weekly/monthly discounts for properties
      let itemDiscount = 0;
      if (isProperty) {
        const stayDiscountPercent = nights >= 30 && item.monthly_discount 
          ? item.monthly_discount 
          : nights >= 7 && item.weekly_discount 
            ? item.weekly_discount 
            : 0;
        if (stayDiscountPercent > 0) {
          itemDiscount = roundToCurrency(convertedBase * (stayDiscountPercent / 100), curr);
          stayDiscountAmount += itemDiscount;
        }
      }
      
      // Calculate platform fees on the discounted amount
      itemSnapshots.push({
        discountedAfterStay: Math.max(0, convertedBase - itemDiscount),
        isAccommodation: isProperty,
        isTransport,
      });
    });

    // Calculate promo code discount (applied after stay discounts)
    const subtotalAfterStay = baseSubtotalAmount - stayDiscountAmount;
    let promoDiscountAmount = 0;
    if (appliedDiscount) {
      if (appliedDiscount.discount_type === 'percentage') {
        promoDiscountAmount = subtotalAfterStay * (appliedDiscount.discount_value / 100);
      } else {
        const converted = convertAmount(appliedDiscount.discount_value, appliedDiscount.currency, curr, usdRates);
        promoDiscountAmount = converted ?? 0;
      }
      if (appliedDiscount.minimum_amount) {
        const convertedMinimum = convertAmount(appliedDiscount.minimum_amount, appliedDiscount.currency, curr, usdRates);
        const minimumForCurrentCurrency = convertedMinimum ?? appliedDiscount.minimum_amount;
        if (subtotalAfterStay < minimumForCurrentCurrency) {
          promoDiscountAmount = 0;
        }
      }
    }

    itemSnapshots.forEach((snapshot) => {
      if (!snapshot.isAccommodation && !snapshot.isTransport) return;
      const serviceType = snapshot.isAccommodation ? 'accommodation' : 'transport';
      const promoShare = subtotalAfterStay > 0
        ? (snapshot.discountedAfterStay / subtotalAfterStay) * promoDiscountAmount
        : 0;
      const discountedListingSubtotal = Math.max(0, snapshot.discountedAfterStay - promoShare);
      const { guestFee } = calculateBookingFinancialsFromDiscountedListing(discountedListingSubtotal, serviceType);
      feesAmount += guestFee;
    });

    return {
      baseSubtotal: baseSubtotalAmount,
      stayDiscountTotal: stayDiscountAmount,
      subtotal: subtotalAfterStay,
      serviceFees: feesAmount,
      discount: promoDiscountAmount,
      total: subtotalAfterStay + feesAmount - promoDiscountAmount,
      currency: curr,
    };
  }, [cartItems, preferredCurrency, usdRates, appliedDiscount]);

  const getItemIcon = (type: string) => {
    switch (type) {
      case 'property': return <Home className="w-4 h-4" />;
      case 'tour':
      case 'tour_package': return <MapPin className="w-4 h-4" />;
      case 'transport_vehicle': return <Car className="w-4 h-4" />;
      case 'airport_transfer_pricing': return <Plane className="w-4 h-4" />;
      case 'transport_route': return <Car className="w-4 h-4" />;
      case 'transport_service': return <Car className="w-4 h-4" />;
      default: return <ShoppingBag className="w-4 h-4" />;
    }
  };

  const getItemTypeBadgeLabel = (type: string) => {
    switch (type) {
      case 'property':
        return 'Stay';
      case 'tour':
        return 'Tour';
      case 'tour_package':
        return 'Package';
      case 'airport_transfer_pricing':
        return 'Airport pick-up/drop-off';
      case 'transport_vehicle':
        return 'Car Rental';
      case 'transport_route':
        return 'Intercity Ride';
      case 'transport_service':
        return 'Transport';
      default:
        return type.replace(/_/g, ' ');
    }
  };

  const handleClearCart = async () => {
    await clearCart();
    setAppliedDiscount(null);
    setDiscountCode("");
  };

  const handleProceedToCheckout = () => {
    const params = new URLSearchParams({ mode: 'cart' });
    if (appliedDiscount) params.set('discountCode', appliedDiscount.code);
    navigate(`/checkout?${params.toString()}`);
  };

  if (authLoading || isLoading) {
    return null;
  }

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      
      <div className="max-w-6xl mx-auto px-4 py-8 md:py-12 pb-28 md:pb-12">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-3xl md:text-4xl font-light tracking-tight">{t("tripCartPage.title")}</h1>
          <p className="text-muted-foreground mt-1">
            {cartItems.length === 0 ? t("tripCartPage.emptyTitle") : `${cartItems.length} item${cartItems.length !== 1 ? 's' : ''}`}
          </p>
        </div>

        {cartItems.length === 0 ? (
          /* Empty State */
          <div className="text-center py-16">
            <div className="w-20 h-20 rounded-full bg-muted/50 flex items-center justify-center mx-auto mb-6">
              <ShoppingBag className="w-10 h-10 text-muted-foreground" />
            </div>
            <h2 className="text-xl font-medium mb-2">{t("tripCartPage.emptyTitle")}</h2>
            <p className="text-muted-foreground mb-8 max-w-md mx-auto">
              {t("tripCartPage.emptyDesc")}
            </p>
            <div className="flex flex-wrap justify-center gap-3">
              <Link to="/tours">
                <Button variant="outline">{t("tripCartPage.exploreTours")}</Button>
              </Link>
              <Link to="/stays">
                <Button variant="outline">{t("tripCartPage.findStays")}</Button>
              </Link>
              <Link to="/transport">
                <Button variant="outline">{t("tripCartPage.bookTransport")}</Button>
              </Link>
            </div>
          </div>
        ) : (
          /* Cart Content */
          <div className="grid lg:grid-cols-3 gap-8">
            {/* Cart Items */}
            <div className="lg:col-span-2 space-y-4">
              {cartItems.map((item) => {
                const pricePerUnit = convertAmount(item.price, item.currency, displayCurrency, usdRates) ?? item.price;
                const isAccommodation = item.item_type === 'property';
                // For properties, multiply by nights from metadata
                const nights = item.metadata?.nights || item.quantity;
                const breakfastPerNight = isAccommodation && item.metadata?.breakfast_included
                  ? Number(item.metadata?.breakfast_price_per_night || 0)
                  : 0;
                const breakfastTotal = breakfastPerNight > 0 ? breakfastPerNight * nights : 0;
                
                // Calculate stay discount for properties
                const stayDiscount = isAccommodation && nights 
                  ? (nights >= 30 && item.monthly_discount ? item.monthly_discount : nights >= 7 && item.weekly_discount ? item.weekly_discount : 0)
                  : 0;
                
                const basePrice = isAccommodation ? (pricePerUnit * nights + (convertAmount(breakfastTotal, item.currency, displayCurrency, usdRates) ?? breakfastTotal)) : pricePerUnit;
                const discountAmount = basePrice * (stayDiscount / 100);
                const itemPrice = basePrice - discountAmount;
                const { platformFee } = isAccommodation ? calculateGuestTotal(itemPrice, 'accommodation') : { platformFee: 0 };
                
                return (
                  <div 
                    key={item.id} 
                    className="group bg-card rounded-xl md:rounded-2xl border border-border/50 overflow-hidden hover:border-border transition-colors"
                  >
                    <div className="flex flex-col sm:flex-row">
                      {/* Image */}
                      <div className="sm:w-32 md:w-48 h-28 sm:h-auto bg-muted relative shrink-0">
                        {item.image ? (
                          <img 
                            src={item.image} 
                            alt={item.title} 
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center">
                            {getItemIcon(item.item_type)}
                          </div>
                        )}
                        {/* Type Badge */}
                        <div className="absolute top-2 left-2">
                          <span className={cn(
                            "text-xs font-medium px-2 py-1 rounded-full",
                            item.item_type === 'property' && "bg-emerald-500/90 text-white",
                            item.item_type === 'tour' && "bg-blue-500/90 text-white",
                            item.item_type === 'tour_package' && "bg-purple-500/90 text-white",
                            item.item_type === 'transport_vehicle' && "bg-orange-500/90 text-white",
                            item.item_type === 'airport_transfer_pricing' && "bg-orange-500/90 text-white",
                            item.item_type === 'transport_route' && "bg-orange-500/90 text-white",
                            item.item_type === 'transport_service' && "bg-orange-500/90 text-white",
                          )}>
                            {getItemTypeBadgeLabel(item.item_type)}
                          </span>
                        </div>
                      </div>
                      
                      {/* Content */}
                      <div className="flex-1 p-3 md:p-4 flex flex-col justify-between min-w-0">
                        <div className="min-w-0">
                          <h3 className="font-medium text-sm md:text-lg line-clamp-1">{item.title}</h3>
                          {item.meta && (
                            <p className="text-xs md:text-sm text-muted-foreground mt-0.5 flex items-center gap-1 truncate">
                              <MapPin className="w-3 h-3 flex-shrink-0" />
                              <span className="truncate">{item.meta}</span>
                            </p>
                          )}
                          
                          {/* Show dates and stay info for properties */}
                          {item.item_type === 'property' && (
                            <div className="mt-1.5 md:mt-2">
                              {item.metadata?.check_in && item.metadata?.check_out ? (
                                <div className="flex flex-wrap items-center gap-2 md:gap-3 text-xs text-muted-foreground">
                                  <span className="flex items-center gap-1">
                                    <Calendar className="w-2.5 h-2.5 md:w-3 md:h-3" />
                                    {new Date(item.metadata.check_in).toLocaleDateString('en-US', {month:'short', day:'numeric'})} - {new Date(item.metadata.check_out).toLocaleDateString('en-US', {month:'short', day:'numeric'})}
                                  </span>
                                  {item.metadata.nights && (
                                    <span className="flex items-center gap-1">
                                      <Clock className="w-2.5 h-2.5 md:w-3 md:h-3" />
                                      {item.metadata.nights}n
                                    </span>
                                  )}
                                  {item.metadata.guests && (
                                    <span className="flex items-center gap-1">
                                      <Users className="w-2.5 h-2.5 md:w-3 md:h-3" />
                                      {item.metadata.guests}
                                    </span>
                                  )}
                                  {item.metadata?.breakfast_included && (
                                    <span className="text-primary">With breakfast</span>
                                  )}
                                  <button
                                    onClick={() => handleEditDates(item)}
                                    className="flex items-center gap-1 text-primary hover:underline"
                                  >
                                    <Pencil className="w-3 h-3" />
                                    {t("common.edit")}
                                  </button>
                                </div>
                              ) : (
                                <button
                                  onClick={() => handleEditDates(item)}
                                  className="flex items-center gap-1.5 text-xs text-amber-600 dark:text-amber-400 hover:underline"
                                >
                                  <Calendar className="w-3 h-3" />
                                  {t("tripCartPage.addDates")}
                                  <Pencil className="w-3 h-3" />
                                </button>
                              )}
                            </div>
                          )}

                          {/* Show travel info for transport routes & rides */}
                          {(item.item_type === 'transport_route' || item.item_type === 'airport_transfer_pricing') && (
                            <div className="mt-1.5 md:mt-2 space-y-1 text-xs text-muted-foreground">
                              <div className="flex flex-wrap items-center gap-2 md:gap-3">
                                {item.metadata?.pickup_date && (
                                  <span className="flex items-center gap-1 font-medium text-foreground">
                                    <Calendar className="w-2.5 h-2.5 md:w-3 md:h-3 text-primary" />
                                    {new Date(item.metadata.pickup_date).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                                    {item.metadata?.pickup_time && ` at ${item.metadata.pickup_time}`}
                                  </span>
                                )}
                                {item.metadata?.passengers && (
                                  <span className="flex items-center gap-1">
                                    <Users className="w-2.5 h-2.5 md:w-3 md:h-3" />
                                    {item.metadata.passengers} {item.metadata.passengers === 1 ? 'passenger' : 'passengers'}
                                  </span>
                                )}
                                {item.metadata?.luggage_count !== undefined && item.metadata.luggage_count > 0 && (
                                  <span className="flex items-center gap-1">
                                    <Luggage className="w-2.5 h-2.5 md:w-3 md:h-3" />
                                    {item.metadata.luggage_count} bags
                                  </span>
                                )}
                                {item.metadata?.is_round_trip && (
                                  <span className="bg-primary/10 text-primary px-1.5 py-0.5 rounded text-[10px] font-semibold">
                                    Round-Trip
                                  </span>
                                )}
                              </div>
                              {item.metadata?.pickup_address && item.metadata?.dropoff_address && (
                                <div className="text-[11px] text-muted-foreground flex items-center gap-1 truncate">
                                  <span className="font-semibold text-foreground/80">Pickup:</span> {item.metadata.pickup_address} → <span className="font-semibold text-foreground/80">Drop:</span> {item.metadata.dropoff_address}
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                        
                        <div className="flex items-end justify-between mt-3 md:mt-4">
                          <div className="flex items-center gap-2 md:gap-3">
                            <div className="flex items-center border rounded-lg">
                              <button 
                                onClick={() => updateQuantity?.(item.id, Math.max(1, item.quantity - 1))}
                                className="h-9 w-9 flex items-center justify-center hover:bg-muted transition-colors"
                                disabled={item.quantity <= 1}
                              >
                                <Minus className="w-3 h-3 md:w-4 md:h-4" />
                              </button>
                              <span className="w-8 text-center text-xs md:text-sm font-medium">{item.quantity}</span>
                              <button 
                                onClick={() => updateQuantity?.(item.id, item.quantity + 1)}
                                className="h-9 w-9 flex items-center justify-center hover:bg-muted transition-colors"
                              >
                                <Plus className="w-3 h-3 md:w-4 md:h-4" />
                              </button>
                            </div>
                            <button 
                              onClick={() => removeFromCart(item.id)}
                              className="h-9 w-9 flex items-center justify-center text-muted-foreground hover:text-destructive transition-colors"
                            >
                              <Trash2 className="w-3.5 h-3.5 md:w-4 md:h-4" />
                            </button>
                          </div>
                          
                          <div className="text-right">
                            <p className="text-sm md:text-lg font-semibold">
                              {formatMoney(itemPrice, displayCurrency)}
                            </p>
                            {isAccommodation && item.metadata?.nights && (
                              <p className="text-xs text-muted-foreground">
                                {formatMoney(pricePerUnit, displayCurrency)}/night × {nights}n
                                {item.metadata?.breakfast_included ? (
                                  <>
                                    {" "}+ breakfast {formatMoney(convertAmount((Number(item.metadata?.breakfast_price_per_night || 0) * nights), item.currency, displayCurrency, usdRates) ?? (Number(item.metadata?.breakfast_price_per_night || 0) * nights), displayCurrency)}
                                  </>
                                ) : null}
                                {stayDiscount > 0 && <span className="text-emerald-600 dark:text-emerald-400 ml-1">({stayDiscount}% off)</span>}
                              </p>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Booking Summary */}
            <div className="lg:col-span-1">
              <div className="bg-card rounded-2xl border border-border/50 p-4 md:p-6 sticky top-24">
                <h2 className="text-lg font-semibold mb-6">{t("tripCartPage.bookingSummary")}</h2>
                
                {/* Discount Code */}
                <div className="mb-6">
                  <label className="text-sm text-muted-foreground mb-2 block">
                    {t("checkout.summary.discountCode")}
                  </label>
                  {!appliedDiscount ? (
                    <div className="flex flex-col sm:flex-row gap-2">
                      <Input
                        placeholder={t("checkout.summary.enterCode")}
                        value={discountCode}
                        onChange={(e) => setDiscountCode(e.target.value.toUpperCase())}
                        className="flex-1 h-10"
                        disabled={validatingCode}
                        onKeyDown={(e) => e.key === 'Enter' && applyDiscountCode()}
                      />
                      <Button 
                        onClick={applyDiscountCode} 
                        disabled={!discountCode.trim() || validatingCode}
                        variant="outline"
                        className="h-10 px-4 w-full sm:w-auto"
                      >
                        {validatingCode ? <Loader2 className="w-4 h-4 animate-spin" /> : t("common.apply")}
                      </Button>
                    </div>
                  ) : (
                    <div className="flex items-center gap-2 bg-green-50 dark:bg-green-950/30 border border-green-200 dark:border-green-800/50 rounded-lg px-3 py-2">
                      <Tag className="w-4 h-4 text-green-600 dark:text-green-400" />
                      <span className="text-sm font-medium text-green-700 dark:text-green-300 flex-1">
                        {appliedDiscount.code}
                      </span>
                      <button
                        onClick={() => { setAppliedDiscount(null); setDiscountCode(""); }}
                        className="text-xs text-muted-foreground hover:text-foreground"
                      >
                        {t("common.remove")}
                      </button>
                    </div>
                  )}
                </div>

                {/* Price Breakdown */}
                <div className="space-y-3 text-sm">
                  {/* Base subtotal (before any discounts) */}
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">{t("common.basePrice")}</span>
                    <span>{formatMoney(baseSubtotal, displayCurrency)}</span>
                  </div>
                  
                  {/* Weekly/Monthly stay discount */}
                  {stayDiscountTotal > 0 && (
                    <div className="flex justify-between text-emerald-600 dark:text-emerald-400">
                      <span className="flex items-center gap-1">
                        <Tag className="w-3 h-3" />
                        {t("checkout.summary.stayDiscount")}
                      </span>
                      <span>-{formatMoney(stayDiscountTotal, displayCurrency)}</span>
                    </div>
                  )}
                  
                  {/* Subtotal after stay discounts */}
                  {stayDiscountTotal > 0 && (
                    <div className="flex justify-between border-t pt-2">
                      <span className="text-muted-foreground">{t("common.subtotal")}</span>
                      <span>{formatMoney(subtotal, displayCurrency)}</span>
                    </div>
                  )}
                  
                  {/* Platform service fees */}
                  {serviceFees > 0 && (
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">{t("common.serviceFees")}</span>
                      <span>+{formatMoney(serviceFees, displayCurrency)}</span>
                    </div>
                  )}
                  
                  {/* Promo code discount */}
                  {discount > 0 && (
                    <div className="flex justify-between text-green-600 dark:text-green-400">
                      <span className="flex items-center gap-1">
                        <Tag className="w-3 h-3" />
                        Promo ({appliedDiscount?.code})
                      </span>
                      <span>-{formatMoney(discount, displayCurrency)}</span>
                    </div>
                  )}
                  {appliedDiscount && appliedDiscount.minimum_amount && (() => {
                    const convertedMinimum = convertAmount(appliedDiscount.minimum_amount, appliedDiscount.currency, displayCurrency, usdRates);
                    const minimumForCurrentCurrency = convertedMinimum ?? appliedDiscount.minimum_amount;
                    if (subtotal >= minimumForCurrentCurrency) return null;
                    return (
                      <p className="text-xs text-amber-600 dark:text-amber-400">
                        Min. {formatMoney(minimumForCurrentCurrency, convertedMinimum !== null ? displayCurrency : appliedDiscount.currency)} required for discount
                      </p>
                    );
                  })()}
                </div>

                {/* Total */}
                <div className="flex justify-between items-baseline py-4 mt-4 border-t">
                  <span className="font-semibold">{t("common.total")}</span>
                  <span className="text-2xl font-bold">{formatMoney(total, displayCurrency)}</span>
                </div>

                {/* Actions */}
                <div className="space-y-3 mt-6">
                  <Button 
                    size="lg" 
                    className="w-full h-12 text-base"
                    onClick={handleProceedToCheckout}
                  >
                    {t("tripCartPage.proceedPayment")}
                    <ArrowRight className="w-4 h-4 ml-2" />
                  </Button>
                  <Button 
                    variant="ghost" 
                    size="sm" 
                    onClick={handleClearCart} 
                    className="w-full text-muted-foreground hover:text-destructive"
                  >
                    {t("tripCartPage.clearCart")}
                  </Button>
                </div>

                {/* Trust Badges */}
                <div className="mt-6 pt-6 border-t">
                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                    </svg>
                    {t("common.secureCheckout")}
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {cartItems.length > 0 && (
        <div className="lg:hidden fixed inset-x-0 bottom-0 z-40 border-t border-border bg-background/95 backdrop-blur shadow-[0_-10px_30px_rgba(15,23,42,0.08)]">
          <div
            className="mx-auto max-w-6xl px-4 py-3 flex items-center justify-between gap-3"
            style={{ paddingBottom: "max(0.75rem, env(safe-area-inset-bottom))" }}
          >
            <div className="min-w-0">
              <p className="text-xs text-muted-foreground">Total</p>
              <p className="text-base font-semibold text-foreground truncate">{formatMoney(total, displayCurrency)}</p>
            </div>
            <Button className="h-11 px-4 min-w-[10rem]" onClick={handleProceedToCheckout}>
              {t("tripCartPage.proceedPayment")}
              <ArrowRight className="w-4 h-4 ml-2" />
            </Button>
          </div>
        </div>
      )}

      {/* Edit Dates Modal */}
      {editingItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-card rounded-2xl border shadow-xl w-full max-w-md animate-in fade-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between p-4 border-b">
              <h3 className="font-semibold text-lg">{t("tripCartPage.editDates")}</h3>
              <button
                onClick={() => setEditingItem(null)}
                className="p-2 hover:bg-muted rounded-full transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            
            <div className="p-4 space-y-4">
              {/* Property Info */}
              <div className="flex items-center gap-3 pb-4 border-b">
                <div className="w-16 h-16 rounded-lg bg-muted overflow-hidden shrink-0">
                  {editingItem.image ? (
                    <img src={editingItem.image} alt={editingItem.title} className="w-full h-full object-cover" />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center">
                      <Home className="w-6 h-6 text-muted-foreground" />
                    </div>
                  )}
                </div>
                <div>
                  <h4 className="font-medium line-clamp-1">{editingItem.title}</h4>
                  <p className="text-sm text-muted-foreground">{formatMoney(editingItem.price, editingItem.currency)}/night</p>
                </div>
              </div>
              
              {/* Date Inputs */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="check-in">{t("tripCartPage.checkIn")}</Label>
                  <Input
                    id="check-in"
                    type="date"
                    value={editCheckIn}
                    onChange={(e) => setEditCheckIn(e.target.value)}
                    min={todayLocal}
                    className="w-full"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="check-out">{t("tripCartPage.checkOut")}</Label>
                  <Input
                    id="check-out"
                    type="date"
                    value={editCheckOut}
                    onChange={(e) => setEditCheckOut(e.target.value)}
                    min={editCheckIn || todayLocal}
                    className="w-full"
                  />
                </div>
              </div>
              
              {/* Guests */}
              <div className="space-y-2">
                <Label htmlFor="guests">{t("common.guests_count")}</Label>
                <div className="flex items-center border rounded-lg w-fit">
                  <button 
                    onClick={() => setEditGuests(Math.max(1, editGuests - 1))}
                    className="h-11 w-11 flex items-center justify-center hover:bg-muted transition-colors"
                    disabled={editGuests <= 1}
                  >
                    <Minus className="w-4 h-4" />
                  </button>
                  <span className="px-4 text-sm font-medium">{editGuests}</span>
                  <button 
                    onClick={() => setEditGuests(editGuests + 1)}
                    className="h-11 w-11 flex items-center justify-center hover:bg-muted transition-colors"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>
              </div>
              
              {/* Summary */}
              {editCheckIn && editCheckOut && new Date(editCheckOut) > new Date(editCheckIn) && (
                <div className="bg-muted/50 rounded-lg p-3 text-sm">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">
                      {Math.ceil((new Date(editCheckOut).getTime() - new Date(editCheckIn).getTime()) / (1000 * 60 * 60 * 24))} nights × {formatMoney(editingItem.price, editingItem.currency)}
                    </span>
                    <span className="font-medium">
                      {formatMoney(
                        editingItem.price * Math.ceil((new Date(editCheckOut).getTime() - new Date(editCheckIn).getTime()) / (1000 * 60 * 60 * 24)),
                        editingItem.currency
                      )}
                    </span>
                  </div>
                </div>
              )}
            </div>
            
            <div className="p-4 border-t flex gap-3">
              <Button
                variant="outline"
                className="flex-1"
                onClick={() => setEditingItem(null)}
              >
                {t("common.cancel")}
              </Button>
              <Button
                className="flex-1"
                onClick={handleSaveDates}
                disabled={!editCheckIn || !editCheckOut}
              >
                {t("tripCartPage.saveDates")}
              </Button>
            </div>
          </div>
        </div>
      )}

      <Footer />
    </div>
  );
}
