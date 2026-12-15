# Pleziah V25 — Cloudflare Pages environment variables

Pleziah is deployed on **Cloudflare Pages**. Do not add these values to Vercel or to another product's Cloudflare project.

## Required Supabase variables

Set these in Cloudflare Dashboard → Workers & Pages → Pleziah Pages project → Settings → Variables and Secrets:

- \`SUPABASE_URL\` — \`https://drdadwecjokpeenkwaal.supabase.co\`
- \`SUPABASE_ANON_KEY\` or \`SUPABASE_PUBLISHABLE_KEY\` — the publishable/anon key for that same project.

The browser reads the public URL and publishable key from \`/api/config\`. This endpoint never returns the service-role key.

## Server-only secrets

- \`SUPABASE_SERVICE_ROLE_KEY\` — required by the PayPal capture endpoint for server-side payment recording. Keep it as a Secret; never prefix it with \`VITE_\`.
- \`PAYPAL_ENV=live\`
- \`PAYPAL_CLIENT_ID\`
- \`PAYPAL_CLIENT_SECRET\`

## AdultEmbed

AdultEmbed search is keyless; **do not create an API key variable**.

- \`PLEZIAH_ADULT_DISTRIBUTION_ENABLED=false\`
- \`PLEZIAH_ADULT_MARKETS=\`

Keep public adult distribution disabled until compliant age assurance and market clearance are complete. The V25 owner-only preview checks the signed-in Supabase account against \`owenroki73@gmail.com\` and the existing \`is_pleziah_admin()\` registry before it can query AdultEmbed. It does not change the public gate.

## Optional legacy integrations

- \`SPORTSRC_API_KEY\` — only for legacy sports routes.

## Deployment checklist

1. Add the Supabase URL and matching publishable/anon key to the **Pleziah Cloudflare Pages** project for both Preview and Production.
2. Add PayPal secrets only if the live VIP checkout remains enabled.
3. Keep public AdultEmbed market variables disabled until formal approval.
4. Commit to \`main\`; Cloudflare Pages should build and deploy from the connected GitHub repository.

Never commit \`.env\`, provider tokens, Supabase service-role keys, or payment secrets to GitHub. The checked-in \`.env.example\` contains placeholders only.
