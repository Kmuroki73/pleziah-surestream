# Pleziah V25 release

## Product experience
- Replaced the old sports-first root with a Pleziah after-dark landing page and updated title, splash styling, favicon, share card and app manifest.
- Added a Shorts discovery feed with three desktop columns, two tablet columns and one phone column.
- Added video-source labels, looping GitHub video previews, redesigned play affordances, likes, saves, repost/share, comments and deep links that open a shared clip.
- Restored every MP4 in the GitHub repository to the feed manifest. Timestamped assets are ordered newest-first; undated filenames follow them.
- Added the public After Dark Lounge backed by the existing Supabase comment table.
- Added public live-room cards for approved and published creators, with stream publishing from the existing admin tools.
- Reworked Toys into a responsive, video-led adult wellness collection with market selection and saved/liked/shared product actions.
- Added a shared adults-only confirmation to adult sections and retained the AdultEmbed public market gate.

## AdultEmbed private test
The AdultEmbed proxy still blocks public requests unless the market is explicitly enabled. The owner test path accepts only a signed-in Supabase user whose email is owenroki73@gmail.com and whose account passes public.is_pleziah_admin(). The public gate remains unchanged.

## Supabase
Uses the existing Pleziah Supabase project configured through the Cloudflare Pages runtime /api/config endpoint:
- SUPABASE_URL
- SUPABASE_ANON_KEY or SUPABASE_PUBLISHABLE_KEY
- SUPABASE_SERVICE_ROLE_KEY remains server-only for payment capture.

The V25 chat, creator live cards, community video likes and comments use existing tables and policies. No new SQL migration is required for the new surfaces.

## SEO and deployment
- Updated canonical titles, Open Graph/Twitter descriptions, robots.txt, sitemap and static metadata pages.
- Kept SEO copy descriptive and natural rather than repeating unrelated keywords.
- Cloudflare Pages deploys from main; GitHub Actions runs the TypeScript check and production Vite build.

## Not included in V25
Cloudflare R2 migration and adult ad network onboarding are intentionally the next phase. No advertising provider credentials or R2 secrets are committed here.


## Supabase live-card permission
Apply `supabase/migrations/202612150002_pleziah_live_room_write_grants.sql` once in the existing Pleziah Supabase SQL Editor. It grants authenticated table operations but retains the existing RLS admin-only policy; public visitors remain read-only.
