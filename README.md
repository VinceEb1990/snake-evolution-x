# Snake Evolution X

Mobile-friendly Snake game, hosted as a static site on GitHub Pages.

## Open on a smartphone

Open the published Pages URL in a browser. To add it to the home screen:

- **Android/Chrome:** open the browser menu and choose **Install app** or **Add to Home screen**.
- **iPhone/Safari:** tap **Share**, then **Add to Home Screen**.

The app and its core assets are cached by a service worker for offline use after the first visit.

## Online multiplayer setup

GitHub Pages hosts the game UI; the online game server runs separately as a
Cloudflare Worker with one Durable Object per room. Rooms support two players,
share one food item and ignore collisions between the two snakes. Whoever
creates a room picks the maximum playing time (1 to 15 minutes, 5 by default),
the playfield and the speed, and gets a four-character code for the other
player. A simultaneous food pickup awards a point to both players. Hitting a
wall or yourself ends the round early.

To deploy the server:

1. Create a Cloudflare account and enable the `workers.dev` subdomain.
2. Create a Cloudflare API token with permission to edit Workers Scripts and
   read account settings. Keep the token private.
3. In this GitHub repository, add the Actions secrets
   `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`.
4. Run **Deploy multiplayer server** from the Actions tab. The workflow is
   manual and does not deploy until these secrets are configured.
5. In the game menu on each phone, open **Online multiplayer**, enter the
   deployed `https://snake-evolution-x-multiplayer.<subdomain>.workers.dev`
   address, then create a room on one phone and enter its code on the other.

The page and the server depend on each other: after merging a change to
`cloudflare/`, run **Deploy multiplayer server** again.

The Worker currently allows the repository's GitHub Pages origin and
`http://localhost:8765`. If Pages uses a custom domain, add its origin to
`ALLOWED_ORIGINS` in `cloudflare/wrangler.jsonc` before deploying. Cloudflare
pricing and included usage can change; check the current Workers and Durable
Objects plan in your Cloudflare account before enabling public play.

## Deployment

Every push to `main` deploys the site to GitHub Pages using the workflow in
`.github/workflows/pages.yml`.
