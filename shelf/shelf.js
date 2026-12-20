import qrcode from "qrcode-generator";

/** @typedef {{id:string,title:string,description?:string,emoji?:string,color?:string,zoom?:number,added?:string}} App */

const POLL_MS = 60_000;
const COLS = 4;
const SEEN_KEY = "tv-shelf-seen";
const $ = (id) => document.getElementById(id);

/** @type {App[]} */
let apps = [];
let manifestText = "";
let focusIdx = 0;
let open = null;

const seen = new Set(readSeen());
function readSeen() {
  try {
    const v = JSON.parse(localStorage.getItem(SEEN_KEY) || "[]");
    return Array.isArray(v) ? v : [];
  } catch (e) {
    return [];
  }
}
function markSeen(id) {
  seen.add(id);
  try {
    localStorage.setItem(SEEN_KEY, JSON.stringify(Array.from(seen)));
  } catch (e) {}
}

const appUrl = (a) => new URL("apps/" + encodeURIComponent(a.id) + "/", location.href).href;

function render() {
  const grid = $("grid");
  grid.textContent = "";
  $("empty").hidden = apps.length > 0;
  $("detail").hidden = apps.length === 0;
  apps.forEach((a, i) => {
    const li = document.createElement("li");
    li.className = "tile" + (seen.has(a.id) ? "" : " new");
    li.tabIndex = 0;
    li.dataset.i = String(i);
    li.style.background = a.color || "#8fb0ff";
    const em = document.createElement("span");
    em.className = "em";
    em.textContent = a.emoji || "✨";
    em.setAttribute("aria-hidden", "true");
    const t = document.createElement("span");
    t.className = "t";
    t.textContent = a.title;
    li.append(em, t);
    grid.appendChild(li);
  });
  if (apps.length) focusTile(Math.min(focusIdx, apps.length - 1));
}

function focusTile(i) {
  focusIdx = i;
  const el = $("grid").children[i];
  if (!el) return;
  if (!open) el.focus();
  const a = apps[i];
  $("dTitle").textContent = a.title;
  $("dDesc").textContent = a.description || "";
  const qr = qrcode(0, "M");
  qr.addData(appUrl(a));
  qr.make();
  $("qr").innerHTML = qr.createSvgTag({ cellSize: 6, margin: 0, scalable: true });
}

function openApp(i) {
  const a = apps[i];
  if (!a) return;
  markSeen(a.id);
  const tile = $("grid").children[i];
  if (tile) tile.classList.remove("new");
  open = a;
  // Pages are designed for a laptop; on a 1920-wide TV show them as if 1280 wide.
  const zoom = a.zoom || Math.max(1, Math.round((window.innerWidth / 1280) * 100) / 100);
  // tv=1 switches on the app's TV-only styles (apps/<id>/tv.css), never seen on a phone.
  $("frame").src = appUrl(a) + "?tv=1" + (zoom !== 1 ? "&tvzoom=" + zoom : "");
  $("player").hidden = false;
  const hint = $("exitHint");
  hint.classList.remove("gone");
  setTimeout(() => hint.classList.add("gone"), 3500);
  history.pushState({ app: a.id }, "", "#" + a.id);
  $("frame").addEventListener("load", focusFrame, { once: true });
}

function focusFrame() {
  const f = $("frame");
  try {
    f.contentWindow.focus();
    // Escape from inside the app closes it too (handy on a computer).
    f.contentWindow.addEventListener("keydown", (e) => {
      if (e.key === "Escape" || e.key === "GoBack" || e.keyCode === 461) history.back();
    });
  } catch (e) {}
}

// If the shelf still has focus while an app is open (e.g. the frame lost it), hand the
// key to the app so remote number keys and OK always reach it.
function forwardToApp(e) {
  const f = $("frame");
  try {
    const doc = f.contentDocument;
    if (!doc) return;
    f.contentWindow.focus();
    const ev = new KeyboardEvent("keydown", { key: e.key, code: e.code, bubbles: true, cancelable: true });
    (doc.activeElement || doc.body).dispatchEvent(ev);
    e.preventDefault();
  } catch (err) {}
}

function closeApp() {
  if (!open) return;
  open = null;
  $("player").hidden = true;
  $("frame").src = "about:blank";
  render();
}

// webOS Back (and the browser back button) pops the state pushed in openApp.
window.addEventListener("popstate", () => closeApp());

document.addEventListener("keydown", (e) => {
  if (open) {
    if (e.key === "Escape") history.back();
    else forwardToApp(e);
    return;
  }
  const k = e.key || "";
  let n = focusIdx;
  if (k === "ArrowRight" || e.keyCode === 39) n++;
  else if (k === "ArrowLeft" || e.keyCode === 37) n--;
  else if (k === "ArrowDown" || e.keyCode === 40) n += COLS;
  else if (k === "ArrowUp" || e.keyCode === 38) n -= COLS;
  else if (k === "Enter" || k === " ") {
    e.preventDefault();
    openApp(focusIdx);
    return;
  } else return;
  e.preventDefault();
  if (n >= 0 && n < apps.length) focusTile(n);
});

$("grid").addEventListener("click", (e) => {
  const t = e.target.closest(".tile");
  if (t) openApp(Number(t.dataset.i));
});
$("grid").addEventListener("focusin", (e) => {
  const t = e.target.closest(".tile");
  if (t && Number(t.dataset.i) !== focusIdx) focusTile(Number(t.dataset.i));
});

function toast(msg) {
  const t = $("toast");
  t.textContent = msg;
  t.hidden = false;
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => (t.hidden = true), 5000);
}

async function sync(first) {
  try {
    const res = await fetch("apps.json?t=" + Date.now(), { cache: "no-store" });
    if (!res.ok) throw new Error("HTTP " + res.status);
    const text = await res.text();
    if (text !== manifestText) {
      const data = JSON.parse(text);
      const next = Array.isArray(data.apps) ? data.apps : [];
      const before = new Set(apps.map((a) => a.id));
      const added = first ? [] : next.filter((a) => !before.has(a.id));
      const keep = apps[focusIdx] && apps[focusIdx].id;
      apps = next;
      manifestText = text;
      const k = apps.findIndex((a) => a.id === keep);
      focusIdx = k >= 0 ? k : 0;
      if (!open) render();
      if (added.length) toast("New on your shelf: " + added.map((a) => a.title).join(", "));
      if (first) {
        seenFirstRun();
        const deep = decodeURIComponent(location.hash.slice(1));
        const di = apps.findIndex((a) => a.id === deep);
        if (deep && di >= 0) {
          history.replaceState(null, "", location.pathname);
          focusTile(di);
          openApp(di);
        }
      }
    }
    $("sync").textContent = "Synced " + new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  } catch (e) {
    $("sync").textContent = "Offline – retrying";
  }
}

// On the very first run nothing is "new": everything already deployed counts as seen.
function seenFirstRun() {
  if (localStorage.getItem(SEEN_KEY) !== null) return;
  apps.forEach((a) => markSeen(a.id));
  render();
}

function tick() {
  $("clock").textContent = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

tick();
setInterval(tick, 10_000);
sync(true);
setInterval(() => sync(false), POLL_MS);
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) sync(false);
});
