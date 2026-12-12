# Pleziah Sports Studio — free-first setup

The isolated /sports/studio workflow does not change the adult feed.

## Free services and limits
- YouTube Data API v3 is free within Google Cloud project quota.
- Google Trends Trending Now RSS is a free, no-key feed by country; it supplies search spikes and related news, not historical keyword analytics. YouTube public video trends use an API key; uploads require OAuth.
- Creatomate offers 50 trial credits without a card, not a renewable free monthly allowance. Free output may be preview-only. Confirm current commercial-use and output terms before publishing.
- Cloudflare Pages Functions and the existing Supabase project are used for server logic and encrypted token storage; free-plan limits apply.
- No X/TikTok scraping or downloading. Treat posts as trend signals and use only footage you own, license or have permission to use.

## Google Cloud
1. Create/select a project and enable YouTube Data API v3.
2. Create an API key and restrict it to YouTube Data API v3. Set YOUTUBE_API_KEY.
3. Create an OAuth client ID of type Web application.
4. Add authorized redirect URI: https://pleziah.top/api/youtube/callback
5. Configure the OAuth consent screen and add the channel owner as a test user while in testing.
6. OAuth scopes requested: youtube.upload and youtube.readonly.

## Creatomate
1. Create a free account and use its 50 trial credits.
2. Create a vertical 9:16 template with editable element names Video, Headline and Caption.
3. Copy its API key and template ID.

## Cloudflare Pages server-side secrets
- SPORTS_STUDIO_ACCESS_KEY — long random access key for the studio.
- YOUTUBE_CLIENT_ID
- YOUTUBE_CLIENT_SECRET
- YOUTUBE_API_KEY
- YOUTUBE_TOKEN_ENCRYPTION_KEY — base64 encoding of exactly 32 random bytes.
- CREATOMATE_API_KEY
- CREATOMATE_TEMPLATE_ID — optional if entered in the studio.
- Existing SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.

Generate an encryption key locally in PowerShell:
[Convert]::ToBase64String([Security.Cryptography.RandomNumberGenerator]::GetBytes(32))

Never commit secrets or paste them into chat.

## Supabase
Run supabase/migrations/20261212_pleziah_youtube_connection.sql in Supabase SQL editor. RLS is enabled; anon and authenticated roles have no access. The Cloudflare service role writes encrypted refresh tokens.

## Use
Open https://pleziah.top/sports/studio, enter SPORTS_STUDIO_ACCESS_KEY, discover trends, connect Trending Sports, render from licensed footage, review, and upload as Unlisted first. No scheduler or automatic public publishing is enabled.

## Notes
- The trend endpoint returns popular Sports-category videos up to 180 seconds. Duration alone does not prove YouTube classifies a video as a Short.
- Refresh tokens are encrypted with AES-GCM before database storage.
- The first upload endpoint accepts renders up to 100 MB; larger videos need resumable upload support.
- Creatomate template element IDs must match Video, Headline and Caption; update RenderScript modifications if your template differs.
