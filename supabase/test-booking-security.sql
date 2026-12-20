-- Run against a disposable database after applying migration-booking-security.sql.
BEGIN;

DO $$
DECLARE
  v_eligible uuid := gen_random_uuid();
  v_other uuid := gen_random_uuid();
  v_no_email uuid := gen_random_uuid();
  v_total integer;
BEGIN
  IF EXISTS (SELECT 1 FROM public.booking_request_limits WHERE scope = 'booking-link') THEN
    RAISE EXCEPTION 'These checks require a database without existing recovery counters';
  END IF;

  INSERT INTO public.bookings
    (id, guest_name, guest_phone, guest_email, guest_ic, guest_count, check_in, check_out,
     total_nights, total_amount, deposit_amount, payment_status)
  VALUES
    (v_eligible, 'Test', '0123456789', 'guest@example.org', '001201023456', 2, current_date, current_date+1, 1, 35000, 5000, 'expired'),
    (v_other, 'Test', '0123456790', 'other@example.org', '001201023457', 2, current_date, current_date+1, 1, 35000, 5000, 'expired'),
    (v_no_email, 'Test', '0123456791', NULL, '001201023458', 2, current_date, current_date+1, 1, 35000, 5000, 'expired');

  IF NOT public.allow_booking_request('booking-link', 'source-a', v_eligible)
     OR NOT public.allow_booking_request('booking-link', 'source-b', v_eligible) THEN
    RAISE EXCEPTION 'Eligible recovery requests were rejected';
  END IF;

  IF public.allow_booking_request('booking-link', 'source-c', v_eligible)
     OR public.allow_booking_request('booking-link', 'source-c', v_no_email)
     OR public.allow_booking_request('booking-link', 'source-c', gen_random_uuid())
     OR public.allow_booking_request('booking-link', 'source-c', NULL) THEN
    RAISE EXCEPTION 'Ineligible recovery request was admitted';
  END IF;

  SELECT attempts INTO v_total FROM public.booking_request_limits
    WHERE scope = 'booking-link' AND subject = 'global';
  IF v_total IS DISTINCT FROM 2 THEN
    RAISE EXCEPTION 'Rejected recovery requests consumed the shared allowance';
  END IF;

  IF NOT public.allow_booking_request('booking-link', 'source-c', v_other) THEN
    RAISE EXCEPTION 'Recovery for another booking was rejected';
  END IF;
  SELECT attempts INTO v_total FROM public.booking_request_limits
    WHERE scope = 'booking-link' AND subject = 'global';
  IF v_total IS DISTINCT FROM 3 THEN
    RAISE EXCEPTION 'Admitted recovery request did not consume the shared allowance';
  END IF;

  UPDATE public.bookings SET access_version = access_version + 1 WHERE id = v_no_email;
  IF (SELECT access_version FROM public.bookings WHERE id = v_no_email) IS DISTINCT FROM 2
     OR (SELECT access_version FROM public.bookings WHERE id = v_other) IS DISTINCT FROM 1 THEN
    RAISE EXCEPTION 'Revocation changed the wrong bookings';
  END IF;
END;
$$;

ROLLBACK;
