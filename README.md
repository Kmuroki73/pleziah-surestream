# Pleziah V5 — Sports Worlds

Pleziah is a social sports discovery app. Fans enter a sport world, watch vertical Shorts, comment, join live rooms, open official broadcaster links and vote on event outcomes.

## Cloudflare Pages deployment
- Repository: Kmuroki73/pleziah-surestream
- Framework: Vite
- Build command: npm run build
- Output directory: dist
- Root directory: /
- Root-level `functions/` contains Cloudflare Pages Functions.

## Browser environment variables
- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_ANON_KEY`

## Cloudflare Pages server-side variables
- `SUPABASE_URL`
- `SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY`
- `PAYPAL_ENV=live`
- `PAYPAL_CLIENT_ID`
- `PAYPAL_CLIENT_SECRET`
- `SPORTSRC_API_KEY` (football fixture feed)

Never expose service-role or provider secrets through `VITE_*` variables or commit secrets to GitHub.

## Supabase setup
Run `supabase/migrations/202612110005_pleziah_v5_worlds.sql` in the Pleziah Supabase SQL editor. It creates the Shorts, comments, chat, prediction and VIP data structures, enables RLS and configures the public Shorts bucket. The migration is additive and does not modify ForeignLovee.

## VIP payments
PayPal checkout is USD $2.99 one-time and the server function validates the recipient as `owenroki73@gmail.com`. Add live PayPal credentials and Supabase server variables in Cloudflare Pages. Do not use sandbox credentials with `PAYPAL_ENV=live`.

## Football data
The Cloudflare Pages Function at `/api/sports/matches` proxies SportSRC fixture data using `SPORTSRC_API_KEY`. It returns fixture metadata and scores only. It does not embed or rebroadcast protected streams. If the key is missing or the plan rejects the request, the UI displays an unavailable state rather than inventing live fixtures.

## Local development
`npm install`, then `npm run dev`. Validate with `npm run typecheck` and `npm run build`.

## Content and rights
Pleziah is a fan discussion and short-form user content platform, not a broadcaster. Upload only clips you own or are licensed to share. Watch links must point to official broadcasters and availability varies by territory. Community vote percentages reflect Pleziah member votes; they are not bookmaker odds or guaranteed probabilities.
