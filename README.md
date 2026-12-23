# Mercpoint Motors — V4

Mercpoint is a mobile-first automotive showroom and social car community for Kenya. The Mercpoint application is isolated on the `mercpoint-v3` branch of this repository so that Pleziah's default-branch application remains untouched.

## Experience
- Responsive showroom and vehicle discovery.
- Car-focused social feed with posts, multi-image/video media, likes, comments and sharing.
- Vehicle enquiries, saved vehicles, import requests and trade-in valuation.
- Customer order, payment-submission and delivery views.
- Staff workspace for inventory, leads, payment review, imports, trade-ins and deliveries.
- Installable Progressive Web App with standalone display, home-screen icons, install guidance and an offline fallback.
- Mobile safe-area support, touch-friendly controls, two-column compact phone inventory cards and a fixed bottom navigation.

## Cloudflare Pages
- Repository: `Kmuroki73/pleziah-surestream`
- Production branch: `mercpoint-v3`
- Framework: Vite
- Build command: `npm run build`
- Build output directory: `dist`
- Root directory: `/`

## Environment variables
Set these in the Mercpoint Cloudflare Pages project:
- `VITE_MERCPOINT_SUPABASE_URL`
- `VITE_MERCPOINT_SUPABASE_PUBLISHABLE_KEY`

Use a dedicated Mercpoint Supabase project. Never expose a service-role key in a `VITE_*` variable or browser bundle.

## Supabase
Review and apply the Mercpoint migration under `supabase/migrations/` to the dedicated Mercpoint Supabase project. Confirm RLS, role assignment and the `mercpoint-media` Storage bucket before enabling customer uploads and staff operations.

## PWA notes
The app registers `/sw.js` in production. The service worker caches the application shell and built assets, and provides a branded offline fallback. Auth, REST, API and storage requests are deliberately excluded from caching. Live inventory, account information and media still require a network connection.

## Local development
`npm install`
`npm run dev`
`npm run typecheck`
`npm run build`

## Content integrity
Demo vehicles and illustrative imagery are explicitly labelled as previews. Only verified showroom stock, prices, inspection results and availability should be published as live listings.
