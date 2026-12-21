# Pleziah Chat & Earn release checklist

This release adds the first integrated Chat & Earn foundation while preserving the existing full-width Shorts experience. The feature remains off until the database schema and server-side configuration are ready.

## Product behaviour

- The Shorts feed remains usable without chat.
- A model chat panel is attached beneath each video.
- The 13 model names are seeded from the ForeignLovee model manifest: Fay, Jane, Kate, Kelly, Mariah, Marya, Maya, Mercie, Nicki, Phylis, Precious, Regina and Sharon.
- Model ages and availability are not inferred. The admin must verify ages in the requested 21–35 range before a model can chat.
- Sign-in is email/password; no SMS OTP is required. A PayPal payer ID is not an authentication credential.
- One-time chat packages: Starter $4.99 / 100 messages; Premium $13.99 / 350 messages; Elite $29.99 / 900 messages.
- Monthly package rows are seeded for the next subscription integration, but recurring PayPal checkout and renewal webhooks are not included in this phase.
- Groq is attempted first and Gemini is the fallback. AI replies are disclosed as AI-generated.
- Every successful AI exchange creates a $0.25 pending reward. It is not withdrawable until cleared cash is recorded in the reward-funding ledger and the admin releases the backed amount.
- Wallet withdrawals require at least $100 and are assigned to the next 1st/15th payout date. The current proposed platform fee is 5%; statutory tax must be assessed separately.
- Supabase pg_cron creates payout batches on the 1st and 15th only if pg_cron is already enabled. This phase queues batches; it does not dispatch PayPal payouts.

## Database release

1. Review and apply supabase/migrations/202612210001_pleziah_chat_earn_wallet.sql to the correct Pleziah Supabase project.
2. Run supabase/tests/pleziah_chat_wallet_rls_test.sql using the project's database test workflow.
3. Confirm RLS and table grants, the is_pleziah_admin() helper, and the pg_cron job state.
4. Do not use another product's Supabase project. Confirm the project ref from Pleziah's actual deployment configuration.

## Cloudflare Pages environment

Required for the AI feature:
- SUPABASE_URL
- SUPABASE_ANON_KEY
- SUPABASE_SERVICE_ROLE_KEY (secret)
- GROQ_API_KEY (secret) and/or GEMINI_API_KEY (secret)
- Optional GROQ_MODEL, GEMINI_MODEL

Only after the migration is applied and the model profiles have been verified:
- Set PLEZIAH_CHAT_ENABLED=true.

The /api/ai-chat health endpoint checks that the model table exists before exposing the feature as enabled.

## Payments: hard release gate

The PayPal checkout endpoints return 503 unless both are explicitly true:
- PLEZIAH_PAYMENTS_APPROVED=true
- PLEZIAH_PAYPAL_APPROVED=true

Also required: PAYPAL_ENV, PAYPAL_CLIENT_ID, PAYPAL_CLIENT_SECRET.

Do not set these approval flags until PayPal confirms in writing that it will process Pleziah's exact adult-content, AI-chat and rewards model in the intended countries. The current endpoints cover one-time package orders only. Recurring subscriptions, PayPal Payouts dispatch, payout webhooks/reconciliation and M-Pesa/bank payout integrations remain follow-on work.

## Finance operations

- Admin funding records must reference cleared sponsor, advertising, creator, owner or other cash receipts.
- Never record forecast revenue, uncollected invoices or pending sponsor payments as reward funding.
- The finance dashboard separates pending, available and reserved rewards.
- A pending reward can only be released when a reward-funding row has sufficient remaining funds.
- A withdrawal request reserves the corresponding reward ledger rows before it is queued.
- No payout is marked paid in this phase; provider settlement/reconciliation must be implemented before live withdrawals.

## Country pricing

- The market endpoint detects the Cloudflare country code and maps it to a local currency through country/currency data.
- A public reference FX feed is used for display estimates when no admin-approved rate is configured.
- Checkout and the ledger remain denominated in USD in this phase. Do not treat the display conversion as the settlement amount.
- Country-specific payout methods and legal/tax treatment still require verification before enabling each market.

## Advertising and moderation

- The existing video experience remains accessible without chat.
- Before buying ads, review the current destination page and platform-specific adult-content, dating, AI-generated profile and rewards policies. Do not disguise the product category.
- Add country-specific campaign/UTM reporting and consent/age/moderation review before a paid multi-country launch.
