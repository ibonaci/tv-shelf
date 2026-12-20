# TV Shelf

Run the artifacts you make with Claude as small apps on an LG TV (webOS).

```
Claude artifact ──(Claude Code commits it here)──► GitHub Pages site ──► TV Shelf app on the TV
```

- You install the **TV Shelf** app on the TV **once**.
- Each app lives in `apps/<id>/index.html` and is listed in `apps.json`.
- Every push to `main` rebuilds the site. The TV checks for changes every minute, so a new app shows up on its own with a "NEW" badge. You don't need to reinstall anything.
- Each tile shows a QR code. Scan it to open the same app on your phone.

## Deploy an artifact

In a Claude Code session with this repository, say:

> Deploy my "Präteritum quiz" artifact to the TV.

Claude reads the artifact, adds it under `apps/`, builds and pushes. `CLAUDE.md` holds the exact steps. To do it by hand:

```sh
npm ci
npm run add -- my-game --file ~/Downloads/my-game.html --title "My game" --emoji 🎲 --color "#8fb0ff"
npm run preview      # optional: http://localhost:8080
git add -A && git commit -m "Add My game" && git push
```

Remove an app with `npm run add -- my-game --remove`, then delete `apps/my-game/`.

## What the build does for the TV

LG TVs run older Chromium engines: 2020 models use Chromium 68 and newer ones go up from there. `npm run build` lowers each app's JavaScript and CSS so it runs on them. For example, it rewrites `?.`, `??` and `light-dark()`. It also adds a small script that:

- moves focus between buttons with the remote's arrow keys and highlights the focused one;
- scales each page to fit the screen as if it were 1280×720, whatever size the TV reports, so laptop-sized pages are readable from the sofa (`"zoom": 1.2` in `apps.json` forces a zoom for one app).

An app can also have TV-only styles in `apps/<id>/tv.css`, scoped under `html.tv`. They apply only inside the shelf, not
when you open the app on a phone. The Präteritum quiz uses one to fill the screen and show 1–4 badges on the answers.

The Magic Remote pointer works as a mouse, and number keys work as keys. On the remote, **Back** closes an app and returns to the shelf.

## Set up once

### 1. Publish the site

1. In the repository on GitHub, open **Settings → Pages** and set **Source** to **GitHub Actions**.
2. Push to `main`, or run the **Deploy shelf** workflow by hand. The shelf is then live at `https://<user>.github.io/<repo>/`.

> The site is public to anyone who has the address. Don't deploy apps with private data.
> (GitHub Pages from a private repository needs a paid GitHub plan, and the site is still public unless you're on Enterprise.)

### 2a. Quickest: the TV's web browser (no install)

Open **Web Browser** on the TV, go to the shelf address and bookmark it. That's all you need. Back works through the browser's own history.

### 2b. As a real app on the TV home screen

LG allows installing your own apps through **Developer Mode**:

1. Create a free account at <https://webostv.developer.lge.com> (sign in → *Join*).
2. On the TV, install **Developer Mode** from the LG Content Store, open it, sign in with that account, and turn **Dev Mode Status** on. The TV restarts.
3. Open Developer Mode again, turn **Key Server** on, and note the TV's **IP address** and **passphrase**.
4. On a computer on the same network, download `app.tvshelf.launcher_1.0.0_all.ipk` from this repository's **Releases → TV app**. Every deploy rebuilds it with your shelf address built in. Then run:

   ```sh
   npm ci   # once, in this repository
   npx ares-setup-device --add tv --info "{'host':'<TV IP>','port':'9922','username':'prisoner'}"
   npx ares-novacom --device tv --getkey        # enter the passphrase from the TV
   npx ares-install --device tv app.tvshelf.launcher_1.0.0_all.ipk
   npx ares-launch --device tv app.tvshelf.launcher
   ```

   You can also build the .ipk yourself: `SHELF_URL=https://<user>.github.io/<repo>/ npm run package:webos`.

**Keep Developer Mode alive.** A Developer Mode session runs for a limited time, shown in the Developer Mode app. Press **Extend** there now and then. If the session lapses, the TV removes apps you installed this way, and you have to run `ares-install` again. Your apps and their saved progress stay on the shelf site.

## Layout

| Path | What it is |
| --- | --- |
| `apps.json` | The shelf: id, title, description, emoji, tile color, source artifact link |
| `apps/<id>/` | One app per folder; `index.html` plus any files it uses |
| `shelf/` | The launcher the TV shows, and `tv-nav.js` added to every app |
| `webos/` | The small TV app: it opens the hosted shelf |
| `scripts/` | `build`, `add-app`, `serve` (preview), `package-webos` |
