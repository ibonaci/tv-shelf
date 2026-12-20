// Packages the TV wrapper app as an .ipk for LG webOS.
//   SHELF_URL=https://<you>.github.io/<repo>/ node scripts/package-webos.mjs
import { cp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { execFileSync } from "node:child_process";
import { join } from "node:path";

const root = new URL("..", import.meta.url).pathname;
let url = process.env.SHELF_URL || "";
if (!/^https:\/\//.test(url)) {
  console.error("Set SHELF_URL to the shelf's https address, e.g. SHELF_URL=https://you.github.io/tv-shelf/");
  process.exit(1);
}
if (!url.endsWith("/")) url += "/";

const stage = join(root, "build/webos-app");
const out = join(root, "build/ipk");
await rm(join(root, "build"), { recursive: true, force: true });
await mkdir(out, { recursive: true });
await cp(join(root, "webos"), stage, { recursive: true });
const html = await readFile(join(stage, "index.html"), "utf8");
await writeFile(join(stage, "index.html"), html.replaceAll("__SHELF_URL__", url));

execFileSync(join(root, "node_modules/.bin/ares-package"), [stage, "-o", out], { stdio: "inherit" });
console.log(`\nInstall on the TV with: npx ares-install --device tv ${out}/*.ipk`);
