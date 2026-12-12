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
