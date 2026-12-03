# DASTAK Home Service Management System — Setup & Deployment Guide

## 1. Supabase Database & Authentication Setup

1. Create a free or production project in [Supabase](https://supabase.com).
2. Open **SQL Editor** in your Supabase Dashboard and execute the full contents of `supabase/schema.sql`.
   - This creates `profiles`, `service_categories`, `provider_profiles`, `provider_private_records`, `bookings`, and `booking_messages`.
   - Enables **Row Level Security (RLS)** on all tables.
   - Creates the `handle_new_user` trigger that assigns `customer` or `provider` roles (blocking public `admin` signup) and keeps new providers in `pending` verification status.
   - Seeds the 7 core DASTAK service categories (Plumbing, Electrics, Cleaning, Air Conditioning Maintenance, Appliance Repairs, Painting, Carpentry).
3. In **Supabase Dashboard -> Authentication -> Providers -> Email**:
   - Ensure Email provider is enabled.
   - For immediate testing without email verification delays, you may disable "Confirm email", or configure SMTP for production verification emails.
4. *(Optional)* To enable **Continue with Google** for Customers and Service Providers:
   - In **Supabase Dashboard -> Authentication -> Providers -> Google**, enable Google and enter your Google Cloud OAuth Client ID and Client Secret.
   - Under **Authentication -> URL Configuration**, add your AI Studio App URL and Netlify URL to **Redirect URLs**.

## 2. Manual Secure Admin Account Setup

Public Admin registration is strictly disabled. To configure your first Administrator account:

1. Open **Supabase Dashboard -> Authentication -> Users**.
2. Click **Add user -> Create new user** with your secure Admin email and strong password (check **Auto Confirm User**).
3. Open **Supabase SQL Editor** and run:

```sql
UPDATE public.profiles
SET role = 'admin', account_status = 'active'
WHERE email = 'your-admin@example.com';
```

4. Sign in via the **Admin** tab on the DASTAK Login page using those credentials.

## 3. Environment Variables

Configure the following environment variables (never expose `SUPABASE_SERVICE_ROLE_KEY` in client code):

| Variable | Visibility | Description |
| --- | --- | --- |
| `VITE_SUPABASE_URL` | Public (Client) | Your Supabase Project URL (`https://<ref>.supabase.co`) |
| `VITE_SUPABASE_ANON_KEY` | Public (Client) | Your Supabase `anon` public key |
| `SUPABASE_URL` | Server | Same Supabase Project URL (used by Express / Netlify Functions) |
| `SUPABASE_ANON_KEY` | Server | Same Supabase `anon` key (used by `/api/public-config`) |
| `SUPABASE_SERVICE_ROLE_KEY` | **Secret (Server Only)** | Supabase `service_role` key for verified server-side admin/booking operations |

## 4. Running & Publishing in Google AI Studio

1. Add `SUPABASE_URL`, `SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY` in AI Studio **Settings -> Secrets** (or `.env` locally).
2. Run locally:
   ```bash
   npm install
   npm run dev
   ```
3. Build for production:
   ```bash
   npm run build
   npm start
   ```

## 5. Exporting & Deploying to Netlify

1. Push the project repository to GitHub/GitLab or import directly into Netlify.
2. Netlify automatically uses `netlify.toml`:
   - **Build command**: `npm run build`
   - **Publish directory**: `dist`
   - **Functions directory**: `netlify/functions` (routes `/api/*` to `netlify/functions/api.ts`)
3. In **Netlify Site Settings -> Environment Variables**, add:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
   - `SUPABASE_URL`
   - `SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY`
4. Deploy the site. Both client SPA routing and `/api/*` serverless endpoints work automatically.
