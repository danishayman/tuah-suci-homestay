-- Run against a disposable database after loading the schema.
BEGIN;
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM public.bookings) THEN
    RAISE EXCEPTION 'These checks require an empty test database';
  END IF;
END;
$$;
CREATE FUNCTION pg_temp.start_hold(email text, phone text, arrival date, source text DEFAULT NULL)
RETURNS void LANGUAGE sql AS $$
  INSERT INTO public.bookings
    (guest_name,guest_phone,guest_email,guest_ic,guest_count,check_in,check_out,
     total_nights,total_amount,deposit_amount,pending_expires_at,hold_source)
  VALUES ('Test',phone,email,'demo',2,arrival,arrival+1,1,35000,5000,now()+interval '15 minutes',source);
$$;
DO $$
BEGIN
  PERFORM pg_temp.start_hold('A@example.org','012-3456789',current_date);
  PERFORM pg_temp.start_hold('b@example.org','0123456790',current_date+1);
  BEGIN
    PERFORM pg_temp.start_hold('c@example.org','0123456791',current_date);
    RAISE EXCEPTION 'overlap allowed';
  EXCEPTION WHEN exclusion_violation THEN NULL;
  END;
  BEGIN
    PERFORM pg_temp.start_hold('a@example.org','0123456791',current_date+2);
    RAISE EXCEPTION 'duplicate email allowed';
  EXCEPTION WHEN SQLSTATE 'P1501' THEN NULL;
  END;
  BEGIN
    PERFORM pg_temp.start_hold('c@example.org','+60 12 3456789',current_date+2);
    RAISE EXCEPTION 'duplicate phone allowed';
  EXCEPTION WHEN SQLSTATE 'P1501' THEN NULL;
  END;
  FOR i IN 1..2 LOOP
    UPDATE public.bookings SET payment_status='expired' WHERE check_in=current_date;
    PERFORM pg_temp.start_hold('a@example.org','0123456789',current_date);
  END LOOP;
  UPDATE public.bookings SET payment_status='expired' WHERE check_in=current_date;
  BEGIN
    PERFORM pg_temp.start_hold('a@example.org','0123456789',current_date);
    RAISE EXCEPTION 'fourth guest attempt allowed';
  EXCEPTION WHEN SQLSTATE 'P1502' THEN NULL;
  END;
  FOR i IN 1..10 LOOP
    PERFORM pg_temp.start_hold(i||'@example.org','01812345'||i,current_date+2+i,'network');
  END LOOP;
  BEGIN
    PERFORM pg_temp.start_hold('z@example.org','0180000000',current_date+13,'network');
    RAISE EXCEPTION 'eleventh network attempt allowed';
  EXCEPTION WHEN SQLSTATE 'P1502' THEN NULL;
  END;
END;
$$;
ROLLBACK;
