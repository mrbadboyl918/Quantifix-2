/*
# Admin dashboard, admin management, and security hardening

## What this does
1. admin_users table  - the list of emails that are administrators (owner email pre-seeded).
2. is_admin() hardened - the account's email/phone must be CONFIRMED, so nobody can
   register an unconfirmed account with the owner's email and become admin.
3. set_admin_role() trigger now reads admin_users, so you can pre-authorise an email
   before that person ever signs up.
4. Backfill - existing accounts whose email is in admin_users get role=admin now.
   (The old migration only worked if the account was created AFTER the trigger existed.)
5. Admin-only read/update/delete on contact_submissions and career_applications,
   plus a `status` column on both so admins can triage (new / read / replied / ...).
6. career_applications.user_id is nullable-safe and resumes bucket is now ADMIN-ONLY
   to read (previously any signed-in user could read every resume).
7. site_settings table - public read, admin write (contact details, banner, toggles).
8. admin_add_admin / admin_remove_admin functions (logged to admin_activity_logs).

Run this whole file once in Supabase Dashboard > SQL Editor.
*/

-- ============================================================
-- 1. admin_users
-- ============================================================
CREATE TABLE IF NOT EXISTS public.admin_users (
  email      text PRIMARY KEY,
  is_owner   boolean NOT NULL DEFAULT false,
  added_by   uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.admin_users ENABLE ROW LEVEL SECURITY;

INSERT INTO public.admin_users (email, is_owner)
VALUES ('quantifixtechnologies@outlook.com', true)
ON CONFLICT (email) DO UPDATE SET is_owner = true;

-- ============================================================
-- 2. is_admin() - requires confirmed identity
-- ============================================================
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM auth.users u
    WHERE u.id = auth.uid()
      AND u.raw_app_meta_data->>'role' = 'admin'
      AND (u.email_confirmed_at IS NOT NULL OR u.phone_confirmed_at IS NOT NULL)
  );
$$;

REVOKE EXECUTE ON FUNCTION public.is_admin() FROM anon;
GRANT  EXECUTE ON FUNCTION public.is_admin() TO authenticated;

-- admin_users: only admins can read; writes only via functions below
DROP POLICY IF EXISTS "admin_read_admin_users" ON public.admin_users;
CREATE POLICY "admin_read_admin_users" ON public.admin_users
  FOR SELECT TO authenticated USING (public.is_admin());

REVOKE ALL ON public.admin_users FROM anon, authenticated;
GRANT SELECT ON public.admin_users TO authenticated;

-- ============================================================
-- 3. Trigger: assign admin role from admin_users on signup
-- ============================================================
CREATE OR REPLACE FUNCTION public.set_admin_role()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  IF NEW.email IS NOT NULL AND EXISTS (
    SELECT 1 FROM public.admin_users a WHERE lower(a.email) = lower(NEW.email)
  ) THEN
    NEW.raw_app_meta_data :=
      COALESCE(NEW.raw_app_meta_data, '{}'::jsonb) || jsonb_build_object('role', 'admin');
  END IF;
  RETURN NEW;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.set_admin_role() FROM anon, authenticated;

DROP TRIGGER IF EXISTS set_admin_role_on_signup ON auth.users;
CREATE TRIGGER set_admin_role_on_signup
  BEFORE INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.set_admin_role();

-- ============================================================
-- 4. Backfill: promote accounts that already exist
-- ============================================================
UPDATE auth.users u
SET raw_app_meta_data = COALESCE(u.raw_app_meta_data, '{}'::jsonb) || jsonb_build_object('role', 'admin')
WHERE lower(u.email) IN (SELECT lower(email) FROM public.admin_users);

-- ============================================================
-- 5. Admin management functions
-- ============================================================
CREATE OR REPLACE FUNCTION public.admin_add_admin(p_email text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_email text := lower(trim(p_email));
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Not authorized: admin access required';
  END IF;
  IF v_email IS NULL OR v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' THEN
    RAISE EXCEPTION 'Invalid email address';
  END IF;

  INSERT INTO public.admin_users (email, added_by)
  VALUES (v_email, auth.uid())
  ON CONFLICT (email) DO NOTHING;

  UPDATE auth.users
  SET raw_app_meta_data = COALESCE(raw_app_meta_data, '{}'::jsonb) || jsonb_build_object('role', 'admin')
  WHERE lower(email) = v_email;

  INSERT INTO public.admin_activity_logs (admin_id, action, entity_type, details)
  VALUES (auth.uid(), 'create', 'admin_user', jsonb_build_object('email', v_email));

  RETURN jsonb_build_object('success', true, 'email', v_email);
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_remove_admin(p_email text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_email text := lower(trim(p_email));
  v_owner boolean;
  v_self  text;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Not authorized: admin access required';
  END IF;

  SELECT is_owner INTO v_owner FROM public.admin_users WHERE lower(email) = v_email;
  IF v_owner THEN
    RAISE EXCEPTION 'The owner account cannot be removed';
  END IF;

  SELECT lower(email) INTO v_self FROM auth.users WHERE id = auth.uid();
  IF v_self = v_email THEN
    RAISE EXCEPTION 'You cannot remove your own admin access';
  END IF;

  DELETE FROM public.admin_users WHERE lower(email) = v_email;

  UPDATE auth.users
  SET raw_app_meta_data = COALESCE(raw_app_meta_data, '{}'::jsonb) - 'role'
  WHERE lower(email) = v_email;

  INSERT INTO public.admin_activity_logs (admin_id, action, entity_type, details)
  VALUES (auth.uid(), 'delete', 'admin_user', jsonb_build_object('email', v_email));

  RETURN jsonb_build_object('success', true, 'email', v_email);
END;
$$;

REVOKE EXECUTE ON FUNCTION public.admin_add_admin(text)    FROM anon;
REVOKE EXECUTE ON FUNCTION public.admin_remove_admin(text) FROM anon;
GRANT  EXECUTE ON FUNCTION public.admin_add_admin(text)    TO authenticated;
GRANT  EXECUTE ON FUNCTION public.admin_remove_admin(text) TO authenticated;

-- ============================================================
-- 6. Contact enquiries + career applications: admin access
-- ============================================================
ALTER TABLE public.contact_submissions
  ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'new';
ALTER TABLE public.career_applications
  ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'new';

-- Anyone can still submit an enquiry; make sure status can't be forged on insert
DROP POLICY IF EXISTS "public_insert_contact" ON public.contact_submissions;
CREATE POLICY "public_insert_contact" ON public.contact_submissions
  FOR INSERT TO anon, authenticated
  WITH CHECK (status = 'new');

DROP POLICY IF EXISTS "auth_insert_application" ON public.career_applications;
CREATE POLICY "auth_insert_application" ON public.career_applications
  FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id AND status = 'new');

-- Admin policies
DROP POLICY IF EXISTS "admin_select_contact" ON public.contact_submissions;
CREATE POLICY "admin_select_contact" ON public.contact_submissions
  FOR SELECT TO authenticated USING (public.is_admin());

DROP POLICY IF EXISTS "admin_update_contact" ON public.contact_submissions;
CREATE POLICY "admin_update_contact" ON public.contact_submissions
  FOR UPDATE TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "admin_delete_contact" ON public.contact_submissions;
CREATE POLICY "admin_delete_contact" ON public.contact_submissions
  FOR DELETE TO authenticated USING (public.is_admin());

DROP POLICY IF EXISTS "admin_select_applications" ON public.career_applications;
CREATE POLICY "admin_select_applications" ON public.career_applications
  FOR SELECT TO authenticated USING (public.is_admin());

DROP POLICY IF EXISTS "admin_update_applications" ON public.career_applications;
CREATE POLICY "admin_update_applications" ON public.career_applications
  FOR UPDATE TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "admin_delete_applications" ON public.career_applications;
CREATE POLICY "admin_delete_applications" ON public.career_applications
  FOR DELETE TO authenticated USING (public.is_admin());

-- Table privileges (RLS above is what actually restricts to admins)
GRANT SELECT, UPDATE, DELETE ON public.contact_submissions TO authenticated;
GRANT SELECT, UPDATE, DELETE ON public.career_applications TO authenticated;

-- ============================================================
-- 7. Resumes bucket: only admins can read (was: any signed-in user)
-- ============================================================
DROP POLICY IF EXISTS "auth_select_resumes"      ON storage.objects;
DROP POLICY IF EXISTS "auth_select_own_resumes"  ON storage.objects;
DROP POLICY IF EXISTS "admin_select_resumes"     ON storage.objects;
CREATE POLICY "admin_select_resumes" ON storage.objects
  FOR SELECT TO authenticated
  USING (bucket_id = 'resumes' AND public.is_admin());

DROP POLICY IF EXISTS "admin_delete_resumes" ON storage.objects;
CREATE POLICY "admin_delete_resumes" ON storage.objects
  FOR DELETE TO authenticated
  USING (bucket_id = 'resumes' AND public.is_admin());

-- ============================================================
-- 8. site_settings (public read, admin write)
-- ============================================================
CREATE TABLE IF NOT EXISTS public.site_settings (
  key        text PRIMARY KEY,
  value      text NOT NULL DEFAULT '',
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.site_settings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "public_read_settings" ON public.site_settings;
CREATE POLICY "public_read_settings" ON public.site_settings
  FOR SELECT TO anon, authenticated USING (true);

REVOKE INSERT, UPDATE, DELETE ON public.site_settings FROM anon, authenticated;
GRANT  SELECT ON public.site_settings TO anon, authenticated;

INSERT INTO public.site_settings (key, value) VALUES
  ('contact_email',       'quantifixtechnologies@outlook.com'),
  ('contact_phone',       '+91 9014786159'),
  ('contact_address',     'Floor No: 7, Flat No: 604, DSL Building, Survey Colony, IADA, Uppal, Hyderabad, Telangana 500039'),
  ('announcement_enabled','false'),
  ('announcement_text',   ''),
  ('announcement_link',   ''),
  ('careers_open',        'true')
ON CONFLICT (key) DO NOTHING;

CREATE OR REPLACE FUNCTION public.admin_save_settings(p_settings jsonb)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  k text;
  allowed text[] := ARRAY[
    'contact_email','contact_phone','contact_address',
    'announcement_enabled','announcement_text','announcement_link','careers_open'
  ];
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Not authorized: admin access required';
  END IF;

  FOR k IN SELECT jsonb_object_keys(p_settings) LOOP
    IF k = ANY (allowed) THEN
      INSERT INTO public.site_settings (key, value, updated_at)
      VALUES (k, COALESCE(p_settings->>k, ''), now())
      ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = now();
    END IF;
  END LOOP;

  INSERT INTO public.admin_activity_logs (admin_id, action, entity_type, details)
  VALUES (auth.uid(), 'update', 'settings', p_settings);

  RETURN jsonb_build_object('success', true);
END;
$$;

REVOKE EXECUTE ON FUNCTION public.admin_save_settings(jsonb) FROM anon;
GRANT  EXECUTE ON FUNCTION public.admin_save_settings(jsonb) TO authenticated;

-- ============================================================
-- 9. Indexes
-- ============================================================
CREATE INDEX IF NOT EXISTS contact_submissions_created_idx ON public.contact_submissions (created_at DESC);
CREATE INDEX IF NOT EXISTS career_applications_created_idx ON public.career_applications (created_at DESC);
