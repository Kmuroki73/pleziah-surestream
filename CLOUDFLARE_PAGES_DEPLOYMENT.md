# Cloudflare Pages deployment settings

Use these settings for the Pleziah production Pages project:

- Repository: `Kmuroki73/pleziah-surestream`
- Production branch: `main`
- Framework preset: `Vite`
- Build command: `npm run build`
- Build output directory: `dist`
- Root directory: `/` (repository root)
- Build system: use the repository's package manager lockfile and install dependencies normally.

## Routing and startup checks

- `public/_redirects` contains the SPA fallback: `/* /index.html 200`.
- `public/_routes.json` defines which requests invoke Pages Functions.
- `wrangler.toml` declares `pages_build_output_dir = "./dist"`.
- The root element in `index.html` displays a startup message until the app mounts. If that message remains after deployment, inspect the browser console and the generated JS asset request; it means the React app did not mount.

## Verify a production deployment

1. In Cloudflare Pages, open the Pleziah project and confirm it is connected to this repository.
2. Confirm the production branch is `main` and the build settings match the values above.
3. Trigger a new production deployment from the latest `main` commit.
4. Wait for the Cloudflare deployment itself to show **Success**. A GitHub Actions build passing is not proof that Cloudflare has deployed.
5. Test `https://pleziah.top/` and a nested route in a fresh browser tab.

Do not enable adult-content distribution by changing environment variables until market-specific legal checks and suitable age assurance are in place. A self-declared age gate alone is not age verification.


## R2 Shorts feed binding

The landing page reads original videos from the R2 bucket prefix `shorts/` through two Pages Functions:

- `GET /api/r2-shorts` lists the video objects.
- `GET /api/r2-short?key=shorts/...` streams each object and supports byte-range requests for video seeking.

In Cloudflare Pages, open **Settings → Bindings → Add → R2 bucket**. Set the variable name to `PLEZIAH_R2` and select the existing bucket containing the `shorts/` folder. Save the binding and redeploy the Pages project. The GitHub-hosted videos remain as the fallback source if the R2 binding is not present.
