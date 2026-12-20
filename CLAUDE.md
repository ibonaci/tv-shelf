# CLAUDE.md

This repository publishes the user's Claude artifacts as apps on their LG webOS TV. Pushing to `main` deploys the site
(GitHub Pages). The TV app polls `apps.json` and picks up changes within a minute.

## "Deploy <artifact> to my TV"

1. Find the artifact with the claude-artifacts tools (`list_artifacts` with a `query`, or the link the user gives).
   Read **all** parts with `read_artifact` (`offset`/`next_offset`) at one version. For a multi-file artifact, use
   `list_files` / `read_file` and copy every file into the app folder with the same relative paths.
2. Choose an id: short, lowercase, dashes (`praeteritum-quiz`). If the artifact is already on the shelf, check
   its `source` link in `apps.json` and reuse that id, so the TV keeps the app's saved progress.
3. Write the page byte-for-byte to a scratch file, then run:
   `npm run add -- <id> --file <scratch.html> --title "<title>" --emoji <one emoji> --color "<tile hex>" --description "<one line; mention remote keys if useful>" --source <artifact url>`
   Pick a tile color from the page's own palette. The tile text is dark, so use a light or mid color.
4. Run `npm ci` if `node_modules` is missing, then `npm run build`. The build fails on scripts it can't lower; fix the
   cause, don't skip it.
5. Check it in a browser at 1920×1080: `npm run preview` in the background, then use Playwright to open the shelf,
   press Enter on the tile, and make sure the app renders with no page errors and Back (`history.back()`) returns.
6. Commit (`Add <title>` / `Update <title>`) and push to `main`. Tell the user it will be on the TV within about
   two minutes (one for the Pages deploy, one for the TV's poll).

## Pages that won't work off claude.ai

Before deploying, tell the user if the artifact depends on these. Deploy only if they still want it:

- `window.claude` APIs: connectors, asking Claude, artifact storage/databases, `claude.hot`. Optional uses like
  `window.claude?.hot?...` with a `localStorage` fallback are fine.
- Data the user would not want public: the Pages site is public to anyone with the address.
- Very new browser features. The build lowers JS syntax and `light-dark()`, but not newer APIs such as
  `structuredClone` or `Array.prototype.at`. TVs from 2020 run Chromium 68.

Never edit the app's page to "improve" it unless asked. Keep it as the artifact is, and let the build and `tv-nav.js` handle
TV adaptation.

## TV-only changes (`apps/<id>/tv.css`)

When the user wants an app to look or behave differently on the TV (full screen, bigger, number-key hints), put that in
`apps/<id>/tv.css`, never in `index.html`. That way a later re-deploy from the artifact keeps the TV layer, and the
phone view (QR code) stays as the artifact is. Rules:

- Scope every rule under `html.tv`. The shelf opens apps with `?tv=1`, and an inline script the build adds sets that class.
- Use `var(--tv-vh)` instead of `100vh` for full-screen heights. Pages are zoomed on the TV, and `vh` ignores the zoom.
- Design for a 1280×720 page. The page is zoomed to fit the screen the TV reports, which can be 1920×1080 or 960×540
  depending on model and browser. Check `tv.css` at both of those sizes.
- On re-deploy, check that the selectors in `tv.css` still match the new page.
- TV-only behaviour (extra keys and the like) goes in `apps/<id>/tv.js`. The build loads it deferred on every view,
  so it must do nothing unless `document.documentElement.classList.contains("tv")`.
- Remote number keys arrive as normal `keydown` events with `e.key` "0"–"9". `tv-nav.js` fixes remotes that only send
  `keyCode`.
