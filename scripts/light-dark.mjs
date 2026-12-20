// CSS light-dark() needs Chromium 123; TVs have older engines. Rewrite each
// light-dark(A, B) to a custom property that a prefers-color-scheme block sets.

/** Find the index of the ")" that closes the "(" at `open`. */
function closing(s, open) {
  let depth = 0;
  for (let i = open; i < s.length; i++) {
    if (s[i] === "(") depth++;
    else if (s[i] === ")" && --depth === 0) return i;
  }
  return -1;
}

/** Split on commas that are not inside nested parentheses. */
function splitTop(s) {
  const parts = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i < s.length; i++) {
    if (s[i] === "(") depth++;
    else if (s[i] === ")") depth--;
    else if (s[i] === "," && depth === 0) {
      parts.push(s.slice(start, i));
      start = i + 1;
    }
  }
  parts.push(s.slice(start));
  return parts.map((p) => p.trim());
}

let counter = 0;

export function lowerLightDark(css) {
  const light = [];
  const dark = [];
  let out = "";
  let i = 0;
  for (;;) {
    const at = css.indexOf("light-dark(", i);
    if (at < 0) break;
    const open = at + "light-dark".length;
    const end = closing(css, open);
    if (end < 0) break;
    const args = splitTop(lowerLightDark.inner(css.slice(open + 1, end)));
    if (args.length !== 2) {
      out += css.slice(i, end + 1);
      i = end + 1;
      continue;
    }
    const name = `--tv-ld-${++counter}`;
    light.push(`${name}:${args[0]}`);
    dark.push(`${name}:${args[1]}`);
    out += css.slice(i, at) + `var(${name})`;
    i = end + 1;
  }
  out += css.slice(i);
  if (!light.length) return css;
  return `${out}\n:root{${light.join(";")}}\n@media (prefers-color-scheme:dark){:root{${dark.join(";")}}}\n`;
}

// nested light-dark() inside an argument is unusual; keep the light value
lowerLightDark.inner = (s) => (s.includes("light-dark(") ? s.replace(/light-dark\(([^,()]*),[^()]*\)/g, "$1") : s);
