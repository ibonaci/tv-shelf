// Builds the static site in dist/: the shelf launcher plus every app in apps.json,
// with each app's CSS and JS lowered so it runs in the older Chromium of LG webOS TVs.
import { build, transform } from "esbuild";
import { cp, mkdir, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { lowerLightDark } from "./light-dark.mjs";

// webOS 5 (2020 TVs) ships Chromium 68; newer TVs have newer engines.
export const TARGET = "chrome68";
const root = new URL("..", import.meta.url).pathname;
const dist = join(root, "dist");
const stamp = Date.now().toString(36);

const manifest = JSON.parse(await readFile(join(root, "apps.json"), "utf8"));
const ids = new Set();
for (const a of manifest.apps) {
  if (!/^[a-z0-9][a-z0-9-]*$/.test(a.id)) throw new Error(`Bad app id "${a.id}": use lowercase letters, digits and dashes`);
  if (ids.has(a.id)) throw new Error(`Duplicate app id "${a.id}"`);
  if (!a.title) throw new Error(`App "${a.id}" needs a title`);
  if (!existsSync(join(root, "apps", a.id, "index.html"))) throw new Error(`apps/${a.id}/index.html is missing`);
  ids.add(a.id);
}

await rm(dist, { recursive: true, force: true });
await mkdir(join(dist, "apps"), { recursive: true });

await build({
  entryPoints: [join(root, "shelf/shelf.js"), join(root, "shelf/tv-nav.js")],
  bundle: true,
  format: "iife",
  target: TARGET,
  minify: true,
  outdir: dist,
  logLevel: "warning",
});
const css = await transform(await readFile(join(root, "shelf/shelf.css"), "utf8"), { loader: "css", target: TARGET, minify: true });
await writeFile(join(dist, "shelf.css"), css.code);
const shelfHtml = (await readFile(join(root, "shelf/index.html"), "utf8")).replaceAll("__BUILD__", stamp);
await writeFile(join(dist, "index.html"), shelfHtml);
await writeFile(join(dist, "apps.json"), JSON.stringify({ built: new Date().toISOString(), apps: manifest.apps }));
await writeFile(join(dist, ".nojekyll"), "");

const NAV = '<script src="../../tv-nav.js" defer></script>';
// Runs before the page paints, and again on resize. In the shelf (?tv=1): mark <html class="tv"> and
// zoom the page so a 1280x720 design fits whatever screen size the TV reports (1920x1080 -> 1.5,
// 960x540 -> 0.75). An app can force a zoom with "zoom" in apps.json (passed as tvzoom).
// --tv-vh is the screen height in the page's own zoomed pixels (always >= 720): use it in tv.css, not 100vh.
const TV_HEAD =
  '<script>(function(){var q=location.search;if(!/[?&]tv=1(&|$)/.test(q))return;var h=document.documentElement;h.className+=" tv";var m=/[?&]tvzoom=([0-9.]+)/.exec(q),f=m?+m[1]:0;function fit(){var W=innerWidth,H=innerHeight;if(!W||!H)return;var z=f>0&&f<=4?f:Math.min(W/1280,H/720);h.style.zoom=z;h.style.setProperty("--tv-vh",H/z+"px")}fit();addEventListener("resize",fit)})()</script>';

async function lowerHtml(html, id, tvCss, tvJs) {
  let out = "";
  let last = 0;
  const re = /<(style|script)\b([^>]*)>([\s\S]*?)<\/\1>/gi;
  for (const m of html.matchAll(re)) {
    const [whole, tag, attrs, body] = m;
    out += html.slice(last, m.index);
    last = m.index + whole.length;
    if (tag.toLowerCase() === "style") {
      const r = await transform(lowerLightDark(body), { loader: "css", target: TARGET });
      out += `<style${attrs}>${r.code}</style>`;
      continue;
    }
    const type = (/\btype\s*=\s*["']?([^"'\s>]+)/i.exec(attrs) || [])[1] || "";
    const isJs = !/\bsrc\s*=/i.test(attrs) && (type === "" || /^(text\/javascript|module|application\/javascript)$/i.test(type));
    if (!isJs || !body.trim()) {
      out += whole;
      continue;
    }
    try {
      const r = await transform(body, { loader: "js", target: TARGET, format: type === "module" ? "esm" : undefined });
      out += `<script${attrs}>${r.code.replace(/<\/script/gi, "<\\/script")}</script>`;
    } catch (e) {
      throw new Error(`apps/${id}: a <script> could not be lowered for the TV: ${e.message}`);
    }
  }
  out += html.slice(last);
  let tail = NAV;
  if (tvCss) tail = `<link rel="stylesheet" href="${tvCss}">\n${tail}`;
  if (tvJs) tail += `\n<script src="${tvJs}" defer></script>`;
  out = /<head[^>]*>/i.test(out) ? out.replace(/<head[^>]*>/i, (h) => `${h}\n${TV_HEAD}`) : TV_HEAD + out;
  out = /<\/head>/i.test(out) ? out.replace(/<\/head>/i, `${tail}\n</head>`) : out + tail;
  return out;
}

for (const a of manifest.apps) {
  const src = join(root, "apps", a.id);
  const dst = join(dist, "apps", a.id);
  await cp(src, dst, { recursive: true });
  if (existsSync(join(dst, "tv.css"))) {
    const r = await transform(lowerLightDark(await readFile(join(dst, "tv.css"), "utf8")), { loader: "css", target: TARGET });
    await writeFile(join(dst, "tv.css"), r.code);
  }
  if (existsSync(join(dst, "tv.js"))) {
    const r = await transform(await readFile(join(dst, "tv.js"), "utf8"), { loader: "js", target: TARGET });
    await writeFile(join(dst, "tv.js"), r.code);
  }
  for (const f of await readdir(dst, { recursive: true })) {
    if (!f.endsWith(".html")) continue;
    const p = join(dst, f);
    // apps/<id>/tv.css (optional) holds TV-only styles, scoped under html.tv
    const tvCss = f === "index.html" && existsSync(join(dst, "tv.css")) ? "tv.css" : null;
    // apps/<id>/tv.js (optional) holds TV-only behaviour; it must check html.tv itself
    const tvJs = f === "index.html" && existsSync(join(dst, "tv.js")) ? "tv.js" : null;
    await writeFile(p, await lowerHtml(await readFile(p, "utf8"), a.id, tvCss, tvJs));
  }
}

console.log(`Built ${manifest.apps.length} app(s) into dist/ (build ${stamp}, target ${TARGET}).`);
