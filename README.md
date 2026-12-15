# THE KING OF AMAPIANO (TKA)

A custom Amapiano music and culture platform built with Next.js 14, TypeScript, Supabase and Paystack. The experience is intentionally its own visual identity: a gold TKA crown, editorial culture imagery, animated artwork-led colour, a custom player and a dark cinematic interface. It is not a Spotify or YouTube clone.

## What's included

- Discover page with demo synth tracks, published catalogue tracks, search, saved tracks and queue.
- Hybrid playback: browser-synth demo loops, licensed/native audio URLs and official YouTube embeds (no audio extraction).
- Ambient, visualizer and cinematic modes; prefers-reduced-motion support.
- Merged Amapiano culture gallery and all 13 supplied WebP images.
- Supabase email/password sign-in, sign-up and password reset.
- Signed-in account navigation, artist dashboard and submission history.
- Song promotion form with private audio/artwork uploads and rights confirmation.
- Configurable promotion packages read from Supabase; package pricing and deliverables are controlled by the owner.
- Paystack server-side initialization, verification and signed webhook handling.
- Admin submission review and status updates.
- Supabase migrations, row-level security policies, security headers and API validation.

## Deploy on Render

1. Upload the contents of this project folder to the existing GitHub repository connected to Render. Upload the contents of `tka/`, not the outer ZIP folder.
2. In Render, confirm the service is a **Web Service** with:
   - Build command: `npm install && npm run build`
   - Start command: `npm start`
   - Runtime: Node
3. Add these environment variables in Render (never commit real secrets):
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY`
   - `PAYSTACK_SECRET_KEY`
   - `NEXT_PUBLIC_SITE_URL` (exact live Render URL, no trailing slash)
4. Deploy. If environment variables change, trigger a fresh deploy so the public Next.js variables are rebuilt into the frontend.

## Supabase setup

1. Create a Supabase project.
2. Run `supabase/migrations/0001_schema.sql` in SQL Editor.
3. Run `supabase/migrations/0002_rls_and_payments.sql`.
4. In Authentication → URL Configuration, set Site URL to the exact Render URL and add it to Redirect URLs.
5. In Storage, ensure the private `submissions` bucket and the policies from the migration are present.
6. Create an account on the site and verify the email.
7. Promote the first owner account using SQL Editor (replace the email):

```sql
update public.profiles
set role = 'owner'
where id = (select id from auth.users where email = 'YOUR-EMAIL@example.com');
```

Sign out and back in, then open `/admin`.

## Promotion packages

The package system is wired into the Promote page and checkout. No agreed package tiers or prices were supplied in the project source, so no fictional prices are seeded. Use `PROMOTION-PACKAGES.sql` as the editable SQL template after confirming the real package names, deliverables, durations and prices. Prices are stored in cents (R150 = `15000`). Only packages with `active = true` appear publicly.

## Paystack

1. Start with Paystack test keys in Render.
2. Set the test webhook to `https://YOUR-RENDER-URL/api/paystack/webhook`.
3. Run a complete test submission and payment before switching to live credentials.
4. Payment success is verified server-side; a browser redirect alone does not mark an order paid.

## Important notes

- Do not expose `SUPABASE_SERVICE_ROLE_KEY` or `PAYSTACK_SECRET_KEY` in any `NEXT_PUBLIC_` variable.
- YouTube content uses the official YouTube player. The platform does not download or extract YouTube audio.
- Only upload music, artwork and photos that TKA has permission to use. The supplied culture image files were merged from the visual package; confirm their credits/usage rights before public promotion.
- The sign-in client now handles non-JSON responses safely and displays a configuration/API error instead of crashing on `Unexpected token '<'`. If this appears during Supabase sign-in, check that `NEXT_PUBLIC_SUPABASE_URL` is the actual Supabase project URL (not the Render URL) and that the anon key belongs to that same project.

## Local development

```bash
npm install
cp .env.example .env.local
npm run dev
```

## Routes

- `/` Discover
- `/login` Sign in / create account / reset password
- `/promote` Free artist song and cover-art submission for review
- `/dashboard` Artist account and submission status
- `/dashboard/payment` Paystack return verification
- `/admin` Staff review queue
