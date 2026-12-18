# Mercpoint V3 setup

## Deployment isolation
This branch is based on the Pleziah Vite application scaffold, but it is a separate Mercpoint app. It does not change the Pleziah main branch. Build command: \`npm run build\`. Output directory: \`dist\`. Configure a separate Cloudflare Pages project with production branch \`mercpoint-v3\`; do not change the existing Pleziah Pages project.

The Vite config copies only \`mercpoint-public/\` into dist. The old Pleziah \`public/\` folder is intentionally excluded from this build.

## Dedicated authentication
Create a new Supabase project for Mercpoint. Configure only these Cloudflare Pages build variables for this Pages project:
- \`VITE_MERCPOINT_SUPABASE_URL\`
- \`VITE_MERCPOINT_SUPABASE_PUBLISHABLE_KEY\`

Do not set these to Pleziah/Songa/Wantap projects. Never put a service-role key in Vite or a browser variable. Keep the `mercpoint_private` schema out of Supabase's exposed API schemas; only `public` should be exposed to the app. Enable email/password sign-in. Configure Google OAuth only after adding the exact Mercpoint callback URL in Supabase and Google Cloud.

Apply \`supabase/migrations/202612180001_mercpoint_v3.sql\` in the Mercpoint Supabase SQL editor. It creates RLS-protected profiles, feed, showroom, enquiries, trade-ins, imports, orders, payment records and deliveries, plus the public media storage bucket.

## Grant initial staff access
1. Create the staff member through Supabase Auth.
2. Find that user's UUID in Authentication > Users.
3. Run this SQL in the Mercpoint project only:
   \`update public.profiles set role = 'admin' where id = 'STAFF-USER-UUID';\`
Use a real UUID from that project. Do not promote a user from the browser.

## Payment safety
V3 records payment preferences and payment verification states. It does not claim to process M-Pesa, bank, card or hire-purchase payments. Integrate Daraja or a payment provider only after Mercpoint supplies its own merchant credentials and settlement instructions. Customers can submit payment references against an order. Payment rows remain unverified until authorised staff match the receipt and change the state in the staff studio. The staff studio also has enquiry-to-order conversion, payment verification and delivery scheduling queues. A customer cannot mark their own payment as verified. Never mark a car sold because a user clicked an enquiry or reservation button.

## Media
Customer/staff post media uploads use the public \`mercpoint-media\` Supabase Storage bucket. The app accepts image and video files (up to 120 MB each). Staff inventory entry must explicitly set inspection score, KRA clearance and logbook readiness; these fields are not automatically marked as verified. For production, set sensible Storage limits and configure lifecycle/retention after Mercpoint confirms its media policy.

## Current catalogue preview
When the database has no live records, the UI displays a small preview based on the current public Mercpoint featured stock page. Preview cards use illustrative stock photography, not verified photos of those exact units. Replace the images with Mercpoint-owned assets before treating the preview imagery as actual vehicle photos. Once the database has vehicles, those live records replace the preview list.
