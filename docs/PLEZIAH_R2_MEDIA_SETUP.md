# Pleziah R2 media catalogue

Pleziah keeps video bytes in the existing private Cloudflare R2 bucket. GitHub stores only application code and the catalogue migration; Supabase stores catalogue metadata and the explicit model-to-video relationship.

## Existing R2 layout

- Bucket: `pleziah`
- Object prefix: `pleziah/pleziah/`
- Model clips: `pleziah/pleziah/models/`
- XXXShorts clips: `pleziah/pleziah/shorts/`
- Other files already under the same prefix are listed as `Other video`; photos are not treated as video catalogue entries.

The supplied screenshots show 23 videos in `shorts/` and 21 videos in `models/` (44 between those two folders), plus additional root-level MP4 files and images. The inventory is discovered dynamically from R2, so new video uploads under the prefix appear without a GitHub media commit.

## Cloudflare Pages R2 binding

The Wrangler configuration declares:

- Binding variable: `PLEZIAH_R2`
- Existing bucket: `pleziah`
- Prefix variable: `PLEZIAH_R2_PREFIX` (optional; default is `pleziah/pleziah/`)

Confirm the binding exists in the Pleziah Pages project under **Settings → Bindings → R2 bucket**. Use variable name `PLEZIAH_R2` and select the existing bucket `pleziah`. Redeploy Pages after changing bindings. Keep R2 public access disabled.

## Database migration

Apply `supabase/migrations/202612260001_pleziah_r2_model_catalogue.sql` to the same Supabase project configured for the Pleziah Pages deployment. This migration expects the existing Pleziah Chat & Earn schema, including `pleziah_ai_models` and `is_pleziah_admin()`.

Do not apply it to a different product's Supabase project. Verify the project URL/ref against the Pages `SUPABASE_URL` first. Do not set a chat or payment approval flag as part of this catalogue migration.

## Assign and publish clips

1. Sign in to the existing Pleziah administrator account.
2. Open `/central-admin/model-media`.
3. Refresh the R2 inventory. The page lists video keys and their folder lane.
4. Use **Preview clip** to inspect the selected video.
5. Select the correct published model whose age is verified and recorded between 21 and 35.
6. Edit the title and caption, then publish.
7. Repeat for each model clip and each Shorts clip that should appear in XXXShorts.

A video is not published merely because it exists in R2. It must have an explicit model assignment and a published catalogue row. This prevents filename order or array position from assigning a clip to the wrong model.

## Playback and safety gates

- Published playback uses `/api/model-video`, with byte-range support for video seeking.
- Admin preview requires an authenticated Pleziah administrator session.
- Public playback remains blocked unless `PLEZIAH_ADULT_DISTRIBUTION_ENABLED=true` and the request country appears in `PLEZIAH_ADULT_MARKETS`.
- Keep the existing adult distribution flag off until compliant age assurance, rights/consent review, and country-specific approvals are complete. The in-page age acknowledgement alone is not sufficient age verification.
- Keep `SUPABASE_SERVICE_ROLE_KEY`, AI-provider keys and payment secrets server-side.

## Chat & Earn behaviour

Model videos carry their exact `model_id` to the chat panel; the model selector is locked for those clips. A successful eligible AI exchange continues to award `$0.25` to the signed-in member who sent the message. It is recorded as pending funding and does not become withdrawable until backed by cleared funds through the existing funding workflow.


## Pleziah After Dark release: additional setup

Apply the release migrations in order to the same Pleziah Supabase project:

1. `202612260010_pleziah_phone_pin_auth.sql`
2. `202612260011_pleziah_chat_subscription_and_payout_rules.sql`
3. `202612260012_pleziah_toy_reviews.sql`

The existing 21 December Chat & Earn schema and the 26 December R2 catalogue schema must already be applied. Verify the project URL matches the Pages `SUPABASE_URL` before applying any SQL.

### Cloudflare Pages secrets and bindings

Keep these as server-side secrets or environment variables, never `VITE_*` public variables:

- `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`
- `PLEZIAH_PHONE_AUTH_PEPPER` — a unique random secret of at least 32 characters
- `GROQ_API_KEY` and/or `GEMINI_API_KEY`
- `PLEZIAH_CHAT_ENABLED` — keep `false` until the database and AI-provider configuration are checked
- `PLEZIAH_PAYMENTS_APPROVED` and `PLEZIAH_PAYPAL_APPROVED` — keep `false` until PayPal gives written approval for Pleziah's exact adult digital content, subscription and live-interaction business model
- `PAYPAL_ENV` (`sandbox` or `live`), `PAYPAL_CLIENT_ID`, `PAYPAL_CLIENT_SECRET`, `PAYPAL_CHAT_PLAN_ID`, `PAYPAL_WEBHOOK_ID`
- `PLEZIAH_R2_PREFIX` is optional; default is `pleziah/pleziah/`

Create the PayPal billing plan in the PayPal dashboard only after the approval. It must be a recurring USD 4.99 plan. The API verifies the regular billing-cycle amount before allowing a subscription. Configure the webhook endpoint as `https://pleziah.top/api/chat/paypal-webhook` and subscribe to subscription activation/cancellation/suspension/expiry plus completed recurring sale events.

### Adult distribution gate

Keep `PLEZIAH_ADULT_DISTRIBUTION_ENABLED` disabled and do not add countries to `PLEZIAH_ADULT_MARKETS` until legal age-assurance, performer-rights/consent records, and location-specific distribution requirements have been checked. The site checkbox is a user declaration only, not a reliable age-verification service.

### Live streaming

The central plus button opens the live studio and previews camera/microphone locally. It does not broadcast. Actual public broadcasting requires a chosen streaming provider, server-side session creation, signed ingest/playback tokens, moderation, and the configured provider credentials. Do not set live provider variables merely to make the UI report “ready”.

### Uploaded creator assets

After deployment, sign into the administrator account and open `/central-admin/media-upload`. Upload the provided MP4s to Models or XXXShorts and images/videos to Toys. Files are transferred to the existing private R2 bucket, not committed to GitHub. The uploader accepts videos up to 80 MB and images up to 20 MB. R2 is kept private; public delivery remains subject to the adult distribution and market gates.

### External services still requiring owner actions

- PayPal's written policy approval and the live $4.99 billing plan/webhook.
- Streaming-provider selection, account and ingest credentials.
- Apply the SQL migrations to the correct Supabase project.
- Confirm compliant age-assurance and legal/market approval before publishing adult media publicly.
