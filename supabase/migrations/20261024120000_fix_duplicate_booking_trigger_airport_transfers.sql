-- Migration: Fix duplicate booking trigger for multi-leg transport / airport transfers
-- Allows multiple transfer legs (e.g. pickup + drop-off) sharing the same vehicle in one order
-- by scoping the transport uniqueness check to include external_reference (route/pricing ID).

CREATE OR REPLACE FUNCTION prevent_duplicate_bookings()
RETURNS TRIGGER AS $$
BEGIN
  -- Property: prevent same order booking the same property twice
  IF NEW.property_id IS NOT NULL AND EXISTS (
    SELECT 1 FROM bookings
    WHERE order_id = NEW.order_id
      AND property_id = NEW.property_id
      AND id != COALESCE(NEW.id, '00000000-0000-0000-0000-000000000000'::uuid)
  ) THEN
    RAISE EXCEPTION 'Duplicate booking: order % already has a booking for property %',
      NEW.order_id, NEW.property_id;
  END IF;

  -- Tour: prevent same order booking the same tour twice
  IF NEW.tour_id IS NOT NULL AND EXISTS (
    SELECT 1 FROM bookings
    WHERE order_id = NEW.order_id
      AND tour_id = NEW.tour_id
      AND id != COALESCE(NEW.id, '00000000-0000-0000-0000-000000000000'::uuid)
  ) THEN
    RAISE EXCEPTION 'Duplicate booking: order % already has a booking for tour %',
      NEW.order_id, NEW.tour_id;
  END IF;

  -- Transport: only block if both the vehicle AND external_reference match.
  -- This allows multi-leg airport transfers (pickup + drop-off) using the same vehicle
  -- but with different routes / pricing items to coexist in the same order.
  IF NEW.transport_id IS NOT NULL AND EXISTS (
    SELECT 1 FROM bookings
    WHERE order_id = NEW.order_id
      AND transport_id = NEW.transport_id
      AND COALESCE(external_reference, '') = COALESCE(NEW.external_reference, '')
      AND id != COALESCE(NEW.id, '00000000-0000-0000-0000-000000000000'::uuid)
  ) THEN
    RAISE EXCEPTION 'Duplicate booking: order % already has an identical booking for transport %',
      NEW.order_id, NEW.transport_id;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS prevent_duplicate_bookings_trigger ON bookings;
CREATE TRIGGER prevent_duplicate_bookings_trigger
  BEFORE INSERT ON bookings
  FOR EACH ROW
  EXECUTE FUNCTION prevent_duplicate_bookings();

COMMENT ON FUNCTION prevent_duplicate_bookings() IS
  'Prevents duplicate bookings per order. Transport allows different legs via external_reference.';
