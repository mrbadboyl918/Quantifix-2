# Fixing Google / Mobile login + using the Admin Console

The website code for Google and mobile-OTP sign-in was already in the project.
They fail because the **providers are not switched on in Supabase** (dashboard
settings, not code). Do these once, then redeploy.

## 1. Run the database migration (required for admin)
Supabase Dashboard → **SQL Editor** → New query → paste the whole file
`supabase/migrations/20261005090000_admin_dashboard_and_hardening.sql` → **Run**.
(Run it once. It is safe to re-run.)

## 2. Netlify environment variables
Netlify → Site configuration → Environment variables:
- `VITE_SUPABASE_URL`  = https://kcrmbaehyfxaetifshiw.supabase.co
- `VITE_SUPABASE_ANON_KEY` = your project's anon (public) key
Then **Deploys → Trigger deploy → Clear cache and deploy site**.

## 3. Supabase URL configuration (needed for Google)
Authentication → **URL Configuration**
- Site URL: `https://quantifix.netlify.app`
- Redirect URLs (add all):
  - `https://quantifix.netlify.app/**`
  - `http://localhost:5173/**`   (for local testing)

## 4. Enable Google sign-in
1. Google Cloud Console → APIs & Services → Credentials → **Create OAuth client ID** → *Web application*.
2. **Authorized redirect URI:** `https://kcrmbaehyfxaetifshiw.supabase.co/auth/v1/callback`
   (this is the *Supabase* callback URL, not your Netlify URL).
3. Copy the Client ID + Client Secret.
4. Supabase → Authentication → Providers → **Google** → enable, paste both, Save.
5. Google Cloud → OAuth consent screen: set to *In production* (or add testers) so everyone can sign in.

## 5. Enable Mobile OTP
Supabase → Authentication → Providers → **Phone** → enable, then choose an SMS provider
(Twilio, MessageBird, Vonage or TextLocal) and paste its credentials.
Notes for India: SMS to +91 numbers requires DLT registration with your SMS provider,
and trial Twilio accounts can only text verified numbers.

## 6. Email sign-up
Authentication → Providers → Email: keep enabled. With "Confirm email" ON, new users
must click the link we send (the site now tells them so).

---

## Admin Console
- Login page: **https://quantifix.netlify.app/admin/login** (separate from the public site)
- Dashboard: **/admin** — Overview, Jobs, Enquiries, Applications (with private resume viewer),
  Site Settings (contact details, announcement banner, careers open/closed), Admins, Activity log.

### First login
The owner email is `quantifixtechnologies@outlook.com`.
1. Go to /admin/login → "First time? Create your admin account" (or Continue with Google
   using that same email) and **verify the email**.
2. Sign in. The migration already marks that email as admin (also for accounts that existed before).
3. Add more admins later in **Admins** → enter their email.

### Security notes
- Admin rights live in Supabase `app_metadata` (users cannot edit it) and are checked by the
  database on every admin action; the UI check is only for convenience.
- Admin only counts once the email/phone is **verified**, so nobody can claim an admin email by
  signing up unverified.
- Resume files are now readable by admins only (before, any signed-in user could read them).
- To change the owner email, edit the `admin_users` table / the migration.
- If you ever lock yourself out: Supabase → Authentication → Users to reset the password.
