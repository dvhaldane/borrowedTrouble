# Borrowed Trouble

Good neighbors. Terrible friends. Three shopkeepers sneak around an antique shop, fight over ridiculous trophies, and watch what went wrong. Standalone project; no FitQuest dependencies.

## Play

Open a private club and share one invite per friend. An invite claims one seat. Keep playing in that browser; this build has no cross-device account recovery. A trio begins when the last seat is filled. The first reveal is 24 hours after that, and turns last 24 hours. Each round's cutoff is shown in your local time. Moves are secret and cannot be changed after locking.

The trophy holder places two different traps on two different entrances. Others pick an entrance and one tool, or scout an entrance to learn its previous trap if the holder does not change. The dog gets distracted by a biscuit, the bell wire by a magnet, and the decoy by a disguise. A fake delivery also distracts a dog at the delivery hatch. If both raiders get through, alternating priority breaks the tie. Whoever holds the trophy after the seventh reveal wins that week. The starting holder rotates for the next week. Skipping is fine: missing defenders get a default trap layout, and missing raiders pass. An inactive club does not accumulate weeks of automatic wins.

**Practice** plays with two local opponents and reveals instantly; it needs no sign-in or backend.

## Develop

Use Node 24.

```sh
npm ci
npm run check
npm test
npm run dev
```

Open the Wrangler URL (normally `http://localhost:8787`). Vite builds the React UI; Cloudflare serves its assets and routes the API to a SQLite-backed Durable Object per club.

The Worker alone resolves moves and stores a versioned replay event list. PixiJS animates that list using WebGL. The current shop and four sprite assets are original generated project imagery; the three seats share one scene and the later novelty trophies use simple glyphs. On reduced-motion devices and where WebGL is unavailable, the recap remains readable.

## Cloudflare deployment

The production site is served by the Borrowed Trouble **Worker**, not a static Pages project. In Workers Builds, connect this repository, choose `main` as the production branch and `/` as the root, set `npm run build` as the build command, and use `npx wrangler deploy` as the deploy command. Vite builds `dist`, which Wrangler uploads with the server. The Worker name is `borrowed-trouble` in `wrangler.jsonc`; confirm the custom domain routes to the Worker receiving the deployment. GitHub CI checks the local Worker but does not deploy.

For a manual deploy from an authenticated workstation, run `npm ci` and `npm run deploy` from the repository root. Once Cloudflare has published, verify that the domain serves the game, not the starter page, and confirm you can create a private club.

## Public repository boundaries

Keep credentials in Cloudflare secrets or local ignored files. Never commit database exports, player data, private invite links, or production fixtures. Avoid logging Authorization or request bodies. CI runs tests on standard hosted runners without deployment credentials. Session tokens are random and the server stores their hashes. One-use invite secrets are carried in the URL fragment and removed after the seat is claimed. Start with private playtests; before broad launch add public abuse controls and account recovery.
