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
