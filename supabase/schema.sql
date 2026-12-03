-- ============================================================================
-- DASTAK Home Service Management System — PostgreSQL Schema & Row Level Security
-- Compatible with Supabase PostgreSQL + Supabase Auth
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ----------------------------------------------------------------------------
-- 1. Core Tables
-- ----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email text UNIQUE NOT NULL,
  full_name text NOT NULL CHECK (char_length(trim(full_name)) >= 2),
  phone text NOT NULL DEFAULT '',
  address text NOT NULL DEFAULT '',
  city text NOT NULL DEFAULT 'Sahiwal',
  role text NOT NULL DEFAULT 'customer' CHECK (role IN ('customer', 'provider', 'admin')),
  account_status text NOT NULL DEFAULT 'active' CHECK (account_status IN ('active', 'suspended')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.service_categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text UNIQUE NOT NULL,
  name text UNIQUE NOT NULL CHECK (char_length(trim(name)) >= 2),
  description text NOT NULL,
  estimated_cost_min integer NOT NULL DEFAULT 500 CHECK (estimated_cost_min >= 0),
  estimated_cost_max integer NOT NULL DEFAULT 5000 CHECK (estimated_cost_max >= estimated_cost_min),
  icon_key text NOT NULL DEFAULT 'wrench',
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.provider_profiles (
  id uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  skills text[] NOT NULL DEFAULT '{}',
  category_ids uuid[] NOT NULL DEFAULT '{}',
  experience_years integer NOT NULL DEFAULT 0 CHECK (experience_years >= 0 AND experience_years <= 60),
  service_areas text[] NOT NULL DEFAULT '{}',
  availability_status text NOT NULL DEFAULT 'available' CHECK (availability_status IN ('available', 'busy', 'unavailable')),
  availability_schedule text NOT NULL DEFAULT 'Mon - Sat, 9:00 AM - 7:00 PM',
  estimated_rate_pkr integer NOT NULL DEFAULT 1000 CHECK (estimated_rate_pkr >= 0),
  bio text NOT NULL DEFAULT '',
  verification_status text NOT NULL DEFAULT 'pending' CHECK (verification_status IN ('pending', 'approved', 'rejected')),
  verification_note text,
  verified_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  verified_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Sensitive provider verification identity data (CNIC) isolated from public/customer queries
CREATE TABLE IF NOT EXISTS public.provider_private_records (
  provider_id uuid PRIMARY KEY REFERENCES public.provider_profiles(id) ON DELETE CASCADE,
  cnic_number text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.bookings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reference_number text UNIQUE NOT NULL,
  customer_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  provider_id uuid NOT NULL REFERENCES public.provider_profiles(id) ON DELETE RESTRICT,
  category_id uuid NOT NULL REFERENCES public.service_categories(id) ON DELETE RESTRICT,
  issue_description text NOT NULL CHECK (char_length(trim(issue_description)) >= 5),
  service_address text NOT NULL CHECK (char_length(trim(service_address)) >= 5),
  preferred_date date NOT NULL,
  preferred_time text NOT NULL,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'declined', 'in_progress', 'completed', 'cancelled')),
  quoted_amount_pkr integer CHECK (quoted_amount_pkr IS NULL OR quoted_amount_pkr >= 0),
  provider_note text,
  decline_reason text,
  customer_rating integer CHECK (customer_rating IS NULL OR (customer_rating >= 1 AND customer_rating <= 5)),
  customer_review text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.booking_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id uuid NOT NULL REFERENCES public.bookings(id) ON DELETE CASCADE,
  sender_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  sender_role text NOT NULL CHECK (sender_role IN ('customer', 'provider', 'admin')),
  message text NOT NULL CHECK (char_length(trim(message)) >= 1),
  created_at timestamptz NOT NULL DEFAULT now()
);

-- ----------------------------------------------------------------------------
-- 2. Helpful Indexes
-- ----------------------------------------------------------------------------

CREATE INDEX IF NOT EXISTS idx_profiles_role ON public.profiles(role);
CREATE INDEX IF NOT EXISTS idx_provider_profiles_verification ON public.provider_profiles(verification_status);
CREATE INDEX IF NOT EXISTS idx_provider_profiles_categories ON public.provider_profiles USING GIN(category_ids);
CREATE INDEX IF NOT EXISTS idx_provider_profiles_areas ON public.provider_profiles USING GIN(service_areas);
CREATE INDEX IF NOT EXISTS idx_bookings_customer ON public.bookings(customer_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_bookings_provider ON public.bookings(provider_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_bookings_reference ON public.bookings(reference_number);
CREATE INDEX IF NOT EXISTS idx_bookings_status ON public.bookings(status);
CREATE INDEX IF NOT EXISTS idx_booking_messages_booking ON public.booking_messages(booking_id, created_at ASC);

-- ----------------------------------------------------------------------------
-- 3. Security Helper Functions & Triggers
-- ----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $
BEGIN
  NEW.updated_at = pg_catalog.now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_profiles_updated_at ON public.profiles;
CREATE TRIGGER trg_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_categories_updated_at ON public.service_categories;
CREATE TRIGGER trg_categories_updated_at
  BEFORE UPDATE ON public.service_categories
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_provider_profiles_updated_at ON public.provider_profiles;
CREATE TRIGGER trg_provider_profiles_updated_at
  BEFORE UPDATE ON public.provider_profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_provider_private_updated_at ON public.provider_private_records;
CREATE TRIGGER trg_provider_private_updated_at
  BEFORE UPDATE ON public.provider_private_records
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_bookings_updated_at ON public.bookings;
CREATE TRIGGER trg_bookings_updated_at
  BEFORE UPDATE ON public.bookings
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Role helper (SECURITY DEFINER prevents recursive RLS lookups)
CREATE OR REPLACE FUNCTION private.is_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles p
    JOIN auth.users u ON u.id = p.id
    WHERE p.id = (SELECT auth.uid())
      AND p.role = 'admin'
      AND p.account_status = 'active'
      AND lower(u.email) IN (
        'mirzabubakarakram@gmail.com',
        'akasmr39@gmail.com'
      )
  );
$$;
REVOKE ALL ON FUNCTION private.is_admin() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.is_admin() TO authenticated;

-- Invoker wrapper keeps existing RLS policy references while the privileged helper stays outside exposed schemas.
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SET search_path = ''
AS $$
  SELECT private.is_admin();
$$;
REVOKE ALL ON FUNCTION public.is_admin() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_admin() TO authenticated;

-- Private helper avoids recursive RLS evaluation between profiles and provider_profiles.
CREATE SCHEMA IF NOT EXISTS private;
REVOKE ALL ON SCHEMA private FROM PUBLIC, anon;
GRANT USAGE ON SCHEMA private TO authenticated;

CREATE OR REPLACE FUNCTION private.is_approved_provider(p_provider_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $
  SELECT EXISTS (
    SELECT 1 FROM public.provider_profiles pp
    WHERE pp.id = p_provider_id
      AND pp.verification_status = 'approved'
  );
$;
REVOKE ALL ON FUNCTION private.is_approved_provider(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.is_approved_provider(uuid) TO authenticated;

-- Automatically provision profile (and pending provider profile) on Auth signup.
-- Strictly blocks public 'admin' self-registration.
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_requested_role text;
  v_safe_role text;
  v_full_name text;
  v_phone text;
  v_address text;
  v_city text;
  v_cnic text;
  v_exp integer;
  v_rate integer;
  v_bio text;
  v_schedule text;
  v_skills text[];
  v_areas text[];
  v_cat_ids uuid[];
BEGIN
  v_requested_role := lower(coalesce(NEW.raw_user_meta_data ->> 'role', 'customer'));
  IF v_requested_role = 'provider' THEN
    v_safe_role := 'provider';
  ELSE
    -- Any 'admin' or invalid value is forced to 'customer'
    v_safe_role := 'customer';
  END IF;

  v_full_name := coalesce(
    nullif(trim(NEW.raw_user_meta_data ->> 'full_name'), ''),
    nullif(trim(NEW.raw_user_meta_data ->> 'name'), ''),
    split_part(NEW.email, '@', 1)
  );
  v_phone := coalesce(trim(NEW.raw_user_meta_data ->> 'phone'), '');
  v_address := coalesce(trim(NEW.raw_user_meta_data ->> 'address'), '');
  v_city := coalesce(nullif(trim(NEW.raw_user_meta_data ->> 'city'), ''), 'Sahiwal');

  INSERT INTO public.profiles (id, email, full_name, phone, address, city, role, account_status)
  VALUES (NEW.id, NEW.email, v_full_name, v_phone, v_address, v_city, v_safe_role, 'active')
  ON CONFLICT (id) DO NOTHING;

  IF v_safe_role = 'provider' THEN
    v_cnic := coalesce(trim(NEW.raw_user_meta_data ->> 'cnic_number'), '');
    v_exp := greatest(0, least(60, coalesce((NEW.raw_user_meta_data ->> 'experience_years')::integer, 0)));
    v_rate := greatest(0, coalesce((NEW.raw_user_meta_data ->> 'estimated_rate_pkr')::integer, 1000));
    v_bio := coalesce(trim(NEW.raw_user_meta_data ->> 'bio'), '');
    v_schedule := coalesce(nullif(trim(NEW.raw_user_meta_data ->> 'availability_schedule'), ''), 'Mon - Sat, 9:00 AM - 7:00 PM');

    SELECT coalesce(array_agg(elem), '{}')
      INTO v_skills
      FROM jsonb_array_elements_text(coalesce(NEW.raw_user_meta_data -> 'skills', '[]'::jsonb)) AS elem;

    SELECT coalesce(array_agg(elem), '{}')
      INTO v_areas
      FROM jsonb_array_elements_text(coalesce(NEW.raw_user_meta_data -> 'service_areas', '[]'::jsonb)) AS elem;

    SELECT coalesce(array_agg(elem::uuid), '{}')
      INTO v_cat_ids
      FROM jsonb_array_elements_text(coalesce(NEW.raw_user_meta_data -> 'category_ids', '[]'::jsonb)) AS elem
      WHERE elem ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$';

    INSERT INTO public.provider_profiles (
      id, skills, category_ids, experience_years, service_areas,
      availability_status, availability_schedule, estimated_rate_pkr, bio, verification_status
    )
    VALUES (
      NEW.id, v_skills, v_cat_ids, v_exp, v_areas,
      'available', v_schedule, v_rate, v_bio, 'pending'
    )
    ON CONFLICT (id) DO NOTHING;

    INSERT INTO public.provider_private_records (provider_id, cnic_number)
    VALUES (NEW.id, v_cnic)
    ON CONFLICT (provider_id) DO NOTHING;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Trigger functions are not public RPC endpoints; only policy helper remains callable by signed-in users.
REVOKE ALL ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.protect_profile_privileged_fields() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.protect_provider_verification_fields() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.is_admin() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_admin() TO authenticated;

-- Protect privileged columns against direct client-side updates
CREATE OR REPLACE FUNCTION public.protect_profile_privileged_fields()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $
BEGIN
  IF auth.uid() IS NOT NULL AND NOT public.is_admin() THEN
    NEW.role := OLD.role;
    NEW.account_status := OLD.account_status;
    NEW.email := OLD.email;
  END IF;

  IF NEW.role = 'admin' AND NOT EXISTS (
    SELECT 1
    FROM auth.users u
    WHERE u.id = NEW.id
      AND lower(u.email) IN (
        'mirzabubakarakram@gmail.com',
        'akasmr39@gmail.com'
      )
  ) THEN
    RAISE EXCEPTION 'This email address is not authorized for the DASTAK Administrator role.';
  END IF;

  RETURN NEW;
END;
$;

DROP TRIGGER IF EXISTS trg_protect_profile_fields ON public.profiles;
CREATE TRIGGER trg_protect_profile_fields
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.protect_profile_privileged_fields();

CREATE OR REPLACE FUNCTION public.protect_provider_verification_fields()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NOT NULL AND NOT public.is_admin() THEN
    NEW.verification_status := OLD.verification_status;
    NEW.verification_note := OLD.verification_note;
    NEW.verified_by := OLD.verified_by;
    NEW.verified_at := OLD.verified_at;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_protect_provider_verification ON public.provider_profiles;
CREATE TRIGGER trg_protect_provider_verification
  BEFORE UPDATE ON public.provider_profiles
  FOR EACH ROW EXECUTE FUNCTION public.protect_provider_verification_fields();

-- ----------------------------------------------------------------------------
-- 4. Row Level Security (RLS) Policies
-- ----------------------------------------------------------------------------

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.service_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.provider_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.provider_private_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bookings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.booking_messages ENABLE ROW LEVEL SECURITY;

-- PROFILES
DROP POLICY IF EXISTS "profiles_select_policy" ON public.profiles;
CREATE POLICY "profiles_select_policy" ON public.profiles
  FOR SELECT USING (
    auth.uid() = id
    OR public.is_admin()
    OR (
      role = 'provider'
      AND account_status = 'active'
      AND private.is_approved_provider(profiles.id)
    )
    OR EXISTS (
      SELECT 1 FROM public.bookings b
      WHERE (b.customer_id = auth.uid() AND b.provider_id = profiles.id)
         OR (b.provider_id = auth.uid() AND b.customer_id = profiles.id)
    )
  );

DROP POLICY IF EXISTS "profiles_update_policy" ON public.profiles;
CREATE POLICY "profiles_update_policy" ON public.profiles
  FOR UPDATE USING (
    auth.uid() = id OR public.is_admin()
  )
  WITH CHECK (
    auth.uid() = id OR public.is_admin()
  );

-- SERVICE CATEGORIES
DROP POLICY IF EXISTS "categories_select_policy" ON public.service_categories;
CREATE POLICY "categories_select_policy" ON public.service_categories
  FOR SELECT USING (
    is_active = true OR public.is_admin()
  );

DROP POLICY IF EXISTS "categories_admin_insert" ON public.service_categories;
CREATE POLICY "categories_admin_insert" ON public.service_categories
  FOR INSERT WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "categories_admin_update" ON public.service_categories;
CREATE POLICY "categories_admin_update" ON public.service_categories
  FOR UPDATE USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "categories_admin_delete" ON public.service_categories;
CREATE POLICY "categories_admin_delete" ON public.service_categories
  FOR DELETE USING (public.is_admin());

-- PROVIDER PROFILES
DROP POLICY IF EXISTS "provider_profiles_select_policy" ON public.provider_profiles;
CREATE POLICY "provider_profiles_select_policy" ON public.provider_profiles
  FOR SELECT USING (
    auth.uid() = id
    OR public.is_admin()
    OR (
      verification_status = 'approved'
      AND EXISTS (
        SELECT 1 FROM public.profiles p
        WHERE p.id = provider_profiles.id AND p.account_status = 'active'
      )
    )
  );

DROP POLICY IF EXISTS "provider_profiles_insert_policy" ON public.provider_profiles;
CREATE POLICY "provider_profiles_insert_policy" ON public.provider_profiles
  FOR INSERT WITH CHECK (
    (auth.uid() = id AND verification_status = 'pending')
    OR public.is_admin()
  );

DROP POLICY IF EXISTS "provider_profiles_update_policy" ON public.provider_profiles;
CREATE POLICY "provider_profiles_update_policy" ON public.provider_profiles
  FOR UPDATE USING (
    auth.uid() = id OR public.is_admin()
  )
  WITH CHECK (
    auth.uid() = id OR public.is_admin()
  );

-- PROVIDER PRIVATE RECORDS (CNIC)
DROP POLICY IF EXISTS "provider_private_select_policy" ON public.provider_private_records;
CREATE POLICY "provider_private_select_policy" ON public.provider_private_records
  FOR SELECT USING (
    auth.uid() = provider_id OR public.is_admin()
  );

DROP POLICY IF EXISTS "provider_private_upsert_policy" ON public.provider_private_records;
CREATE POLICY "provider_private_upsert_policy" ON public.provider_private_records
  FOR ALL USING (
    auth.uid() = provider_id OR public.is_admin()
  )
  WITH CHECK (
    auth.uid() = provider_id OR public.is_admin()
  );

-- BOOKINGS
DROP POLICY IF EXISTS "bookings_select_policy" ON public.bookings;
CREATE POLICY "bookings_select_policy" ON public.bookings
  FOR SELECT USING (
    auth.uid() = customer_id
    OR auth.uid() = provider_id
    OR public.is_admin()
  );

DROP POLICY IF EXISTS "bookings_insert_policy" ON public.bookings;
CREATE POLICY "bookings_insert_policy" ON public.bookings
  FOR INSERT WITH CHECK (
    auth.uid() = customer_id
    AND status = 'pending'
    AND EXISTS (
      SELECT 1 FROM public.provider_profiles pp
      JOIN public.profiles p ON p.id = pp.id
      WHERE pp.id = bookings.provider_id
        AND pp.verification_status = 'approved'
        AND p.account_status = 'active'
    )
  );

DROP POLICY IF EXISTS "bookings_update_policy" ON public.bookings;
CREATE POLICY "bookings_update_policy" ON public.bookings
  FOR UPDATE USING (
    auth.uid() = customer_id
    OR auth.uid() = provider_id
    OR public.is_admin()
  )
  WITH CHECK (
    auth.uid() = customer_id
    OR auth.uid() = provider_id
    OR public.is_admin()
  );

-- BOOKING MESSAGES
DROP POLICY IF EXISTS "booking_messages_select_policy" ON public.booking_messages;
CREATE POLICY "booking_messages_select_policy" ON public.booking_messages
  FOR SELECT USING (
    public.is_admin()
    OR EXISTS (
      SELECT 1 FROM public.bookings b
      WHERE b.id = booking_messages.booking_id
        AND (b.customer_id = auth.uid() OR b.provider_id = auth.uid())
    )
  );

DROP POLICY IF EXISTS "booking_messages_insert_policy" ON public.booking_messages;
CREATE POLICY "booking_messages_insert_policy" ON public.booking_messages
  FOR INSERT WITH CHECK (
    auth.uid() = sender_id
    AND (
      public.is_admin()
      OR EXISTS (
        SELECT 1 FROM public.bookings b
        WHERE b.id = booking_messages.booking_id
          AND (b.customer_id = auth.uid() OR b.provider_id = auth.uid())
      )
    )
  );

-- ----------------------------------------------------------------------------
-- 5. Initial Service Categories (from DASTAK Documentation)
-- ----------------------------------------------------------------------------

INSERT INTO public.service_categories (slug, name, description, estimated_cost_min, estimated_cost_max, icon_key, is_active)
VALUES
  ('plumbing', 'Plumbing', 'Pipe leaks, tap installations, drainage clearing, water motor & bathroom fittings.', 800, 4500, 'droplets', true),
  ('electrics', 'Electrics', 'Wiring repairs, circuit breakers, ceiling fans, switches, UPS & lighting installation.', 700, 5000, 'zap', true),
  ('cleaning', 'Cleaning', 'Deep home cleaning, kitchen degreasing, water tank & upholstery sanitization.', 1500, 8000, 'sparkles', true),
  ('ac-maintenance', 'Air Conditioning Maintenance', 'Split and window AC servicing, gas refilling, cooling coil wash & installation.', 1500, 6500, 'wind', true),
  ('appliance-repairs', 'Appliance Repairs', 'Refrigerators, washing machines, microwaves, dispensers & motor diagnostics.', 1000, 5500, 'wrench', true),
  ('painting', 'Painting', 'Interior and exterior wall painting, weatherproofing, putty preparation & touch-ups.', 2500, 15000, 'paintbrush', true),
  ('carpentry', 'Carpentry', 'Door locks, hinges, cabinet repairs, custom woodwork & furniture assembly.', 900, 6000, 'hammer', true)
ON CONFLICT (slug) DO NOTHING;


-- ----------------------------------------------------------------------------
-- 6. Restricted Administrator Email Allowlist
-- Only these verified email addresses can ever hold the admin role.
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION private.is_allowed_admin_email(p_email text)
RETURNS boolean
LANGUAGE sql
IMMUTABLE
SET search_path = ''
AS $$
  SELECT pg_catalog.lower(pg_catalog.btrim(coalesce(p_email, ''))) IN (
    'mirzabubakarakram@gmail.com',
    'mrakas39@gmail.com'
  );
$$;
REVOKE ALL ON FUNCTION private.is_allowed_admin_email(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.is_allowed_admin_email(text) TO authenticated;

CREATE OR REPLACE FUNCTION private.enforce_admin_email_allowlist()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_email_confirmed_at timestamptz;
BEGIN
  IF NEW.role = 'admin' THEN
    IF NOT private.is_allowed_admin_email(NEW.email) THEN
      RAISE EXCEPTION 'This email address is not authorized for administrator access.';
    END IF;

    SELECT u.email_confirmed_at INTO v_email_confirmed_at
      FROM auth.users u WHERE u.id = NEW.id;
    IF v_email_confirmed_at IS NULL THEN
      RAISE EXCEPTION 'Administrator email must be verified before admin access is enabled.';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION private.enforce_admin_email_allowlist() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_enforce_admin_email_allowlist ON public.profiles;
CREATE TRIGGER trg_enforce_admin_email_allowlist
  BEFORE INSERT OR UPDATE OF role, email ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION private.enforce_admin_email_allowlist();

CREATE OR REPLACE FUNCTION private.promote_verified_allowlisted_admin()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF NEW.email_confirmed_at IS NOT NULL
     AND private.is_allowed_admin_email(NEW.email) THEN
    UPDATE public.profiles
       SET role = 'admin', account_status = 'active'
     WHERE id = NEW.id
       AND pg_catalog.lower(email) = pg_catalog.lower(NEW.email)
       AND role <> 'admin';
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION private.promote_verified_allowlisted_admin() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_promote_verified_allowlisted_admin ON auth.users;
CREATE TRIGGER trg_promote_verified_allowlisted_admin
  AFTER INSERT OR UPDATE OF email_confirmed_at ON auth.users
  FOR EACH ROW EXECUTE FUNCTION private.promote_verified_allowlisted_admin();

UPDATE public.profiles
   SET role = 'customer'
 WHERE role = 'admin'
   AND NOT private.is_allowed_admin_email(email);

UPDATE public.profiles p
   SET role = 'admin', account_status = 'active'
  FROM auth.users u
 WHERE u.id = p.id
   AND private.is_allowed_admin_email(p.email)
   AND u.email_confirmed_at IS NOT NULL
   AND p.role <> 'admin';
