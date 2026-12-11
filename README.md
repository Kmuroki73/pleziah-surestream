# Pleziah Live

Pleziah is a lightweight sports social app: live event discussion rooms, vertical sports Shorts, comments, official viewing links and optional $2.99 VIP supporter membership.

## Deploy on Cloudflare Pages
- Repository: Kmuroki73/pleziah-surestream
- Framework preset: Vite
- Build command: npm run build
- Build output directory: dist
- Root directory: repository root
- Cloudflare Pages discovers the root functions/ directory automatically.

## Browser environment variables
- VITE_SUPABASE_URL
- VITE_SUPABASE_ANON_KEY

## Server-only Cloudflare Pages variables
- SUPABASE_URL
- SUPABASE_ANON_KEY
- SUPABASE_SERVICE_ROLE_KEY
- PAYPAL_ENV=live
- PAYPAL_CLIENT_ID
- PAYPAL_CLIENT_SECRET

PayPal checkout creates a USD $2.99 order with the payee set to owenroki73@gmail.com. Use live API credentials belonging to the intended receiving PayPal account. Keep secrets in Cloudflare settings, never in GitHub or browser variables.

## Supabase setup
Apply supabase/migrations/202612110001_pleziah_sports_launch.sql in the Pleziah Supabase project. It creates public event rooms, realtime room messages, Shorts, comments, the public Shorts storage bucket, and membership/payment tables with row-level security. The migration is additive and does not alter ForeignLovee or existing Pleziah creator tables.

## Local development
Run npm install, then npm run dev. Production build: npm run build; type check: npm run typecheck.

## Content and broadcasting
Pleziah hosts fan discussions and user-submitted clips. Only upload footage you own or are licensed to share. Watch buttons link to official broadcaster information; Pleziah does not rebroadcast protected match or fight footage.
