// Adds or updates an app on the shelf.
//   node scripts/add-app.mjs <id> --file page.html --title "Title" [--emoji 🎲] [--color "#ffd23f"]
//                                 [--description "…"] [--source https://claude.ai/artifact/…]
// Without --file it only updates the shelf entry. Re-running with the same id replaces the page.
import { copyFile, mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { parseArgs } from "node:util";

const root = new URL("..", import.meta.url).pathname;
const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    file: { type: "string" },
    title: { type: "string" },
    emoji: { type: "string" },
    color: { type: "string" },
    description: { type: "string" },
    source: { type: "string" },
    remove: { type: "boolean" },
  },
});

const id = positionals[0];
if (!id || !/^[a-z0-9][a-z0-9-]*$/.test(id)) {
  console.error("Usage: node scripts/add-app.mjs <id> --file page.html --title \"Title\" (id: lowercase letters, digits, dashes)");
  process.exit(1);
}

const manifestPath = join(root, "apps.json");
const manifest = JSON.parse(await readFile(manifestPath, "utf8"));
const at = manifest.apps.findIndex((a) => a.id === id);

if (values.remove) {
  if (at < 0) throw new Error(`No app "${id}" on the shelf`);
  manifest.apps.splice(at, 1);
  await writeFile(manifestPath, JSON.stringify(manifest, null, 2) + "\n");
  console.log(`Removed "${id}" from apps.json. Delete apps/${id}/ too.`);
  process.exit(0);
}

const prev = at >= 0 ? manifest.apps[at] : undefined;
const entry = {
  id,
  title: values.title ?? prev?.title,
  description: values.description ?? prev?.description,
  emoji: values.emoji ?? prev?.emoji ?? "✨",
  color: values.color ?? prev?.color ?? "#8fb0ff",
  source: values.source ?? prev?.source,
  added: prev?.added ?? new Date().toISOString().slice(0, 10),
};
if (!entry.title) throw new Error("--title is required for a new app");
if (!prev && !values.file) throw new Error("--file is required for a new app");

if (values.file) {
  await mkdir(join(root, "apps", id), { recursive: true });
  await copyFile(values.file, join(root, "apps", id, "index.html"));
}

for (const k of Object.keys(entry)) if (entry[k] === undefined) delete entry[k];
if (prev) manifest.apps[at] = entry;
else manifest.apps.push(entry);
await writeFile(manifestPath, JSON.stringify(manifest, null, 2) + "\n");
console.log(`${prev ? "Updated" : "Added"} "${entry.title}" (${id}). Run npm run build to check it, then commit and push.`);
