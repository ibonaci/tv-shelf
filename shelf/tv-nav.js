// Injected into every app at build time. Makes pages written for mouse and touch
// usable with a TV remote: arrow keys move focus between controls, and the
// focused control is always visible. The LG Magic Remote pointer still works as a mouse.
const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"]), [contenteditable="true"]';

const DIRS = {
  ArrowLeft: [-1, 0], Left: [-1, 0], 37: [-1, 0],
  ArrowUp: [0, -1], Up: [0, -1], 38: [0, -1],
  ArrowRight: [1, 0], Right: [1, 0], 39: [1, 0],
  ArrowDown: [0, 1], Down: [0, 1], 40: [0, 1],
};

// Zoom and the "tv" class are set by a small inline script the build puts at the top of <head>.

// Some remotes report number keys only by keyCode (48-57, keypad 96-105), with e.key
// "Unidentified". Re-send them with a proper digit key so pages that read e.key work.
window.addEventListener(
  "keydown",
  (e) => {
    const c = e.keyCode;
    const d = c >= 48 && c <= 57 ? c - 48 : c >= 96 && c <= 105 ? c - 96 : -1;
    if (d < 0 || /^[0-9]$/.test(e.key)) return;
    e.stopImmediatePropagation();
    e.preventDefault();
    (e.target || document.body).dispatchEvent(
      new KeyboardEvent("keydown", { key: String(d), code: "Digit" + d, bubbles: true, cancelable: true }),
    );
  },
  true,
);

const style = document.createElement("style");
style.textContent =
  ":focus{outline:4px solid #4da3ff!important;outline-offset:3px!important;box-shadow:0 0 0 8px rgba(77,163,255,.35)!important}";
document.head.appendChild(style);

function visible(el) {
  const r = el.getBoundingClientRect();
  if (r.width < 2 || r.height < 2) return false;
  const cs = getComputedStyle(el);
  return cs.visibility !== "hidden" && cs.display !== "none";
}

function candidates() {
  return Array.prototype.filter.call(document.querySelectorAll(FOCUSABLE), visible);
}

function centre(r) {
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
}

/** Pick the nearest control in the pressed direction, preferring ones in line with the current one. */
function best(from, dir) {
  const a = from.getBoundingClientRect();
  const ca = centre(a);
  let pick = null;
  let score = Infinity;
  for (const el of candidates()) {
    if (el === from) continue;
    const b = el.getBoundingClientRect();
    const cb = centre(b);
    const dx = cb.x - ca.x;
    const dy = cb.y - ca.y;
    const along = dir[0] ? dx * dir[0] : dy * dir[1];
    if (along <= 1) continue;
    // overlap on the cross axis counts as "in line"
    const overlap = dir[0]
      ? Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top)
      : Math.min(a.right, b.right) - Math.max(a.left, b.left);
    const across = dir[0] ? Math.abs(dy) : Math.abs(dx);
    const s = along + (overlap > 0 ? 0 : across * 2);
    if (s < score) {
      score = s;
      pick = el;
    }
  }
  return pick;
}

function typing(el) {
  if (!el) return false;
  if (el.isContentEditable) return true;
  const t = el.tagName;
  if (t === "TEXTAREA") return true;
  if (t === "INPUT") return !/^(button|submit|reset|checkbox|radio|range|color|file)$/i.test(el.type);
  return false;
}

window.addEventListener("keydown", (e) => {
  if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return;
  const dir = DIRS[e.key] || DIRS[e.keyCode];
  if (!dir) return;
  const cur = document.activeElement && document.activeElement !== document.body ? document.activeElement : null;
  if (typing(cur)) return;
  // a <select> uses up/down for its own options
  if (cur && cur.tagName === "SELECT" && dir[1]) return;
  if (!cur) {
    const first = candidates()[0];
    if (first) {
      first.focus();
      e.preventDefault();
    }
    return;
  }
  const next = best(cur, dir);
  if (next) {
    next.focus();
    if (next.scrollIntoView) next.scrollIntoView({ block: "nearest", inline: "nearest" });
    e.preventDefault();
  } else if (dir[1]) {
    // nothing further that way: scroll the page instead
    window.scrollBy(0, dir[1] * window.innerHeight * 0.4);
    e.preventDefault();
  }
});
