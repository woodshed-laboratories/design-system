#!/usr/bin/env node
/**
 * @woodshed/ds — theme-showcase + Chrome-headless screenshot pipeline
 *
 * The design system is theme-variant PRs' EVIDENCE: for each theme in
 * tokens/themes/*.json, render a self-contained HTML fixture that lays out the
 * full 16-key semantic surface (resolved to concrete hex) plus every raw color
 * ramp and a few real components, then capture it to PNG with headless Chrome's
 * `--screenshot`. The PNGs are what a variant PR attaches so a reviewer can see
 * the variant without running a build.
 *
 * Design contract (matches bin/build.mjs):
 *   - auto-discovers themes (adding a .json needs no edits here)
 *   - inlines the generated dist/css/tokens.css so var() refs + ramps resolve,
 *     and sets data-theme="<name>" so the right [data-theme] block applies
 *   - the fixture shows concrete hex for each semantic key (resolved from
 *     primitives) so the screenshot is a real value reference, not just a name
 *
 * SCOPE NOTE (DESIGN_PRINCIPLES §1 "Zero hardcoded values"): this is the LEGACY
 * pre-Storybook screenshot script. It is intentionally OUT OF SCOPE for the
 * zero-hardcode cleanup — it inlines its own ad-hoc layout CSS with a few literal
 * px values and no :focus-visible ring (a fixture, not a shipped component). The
 * live, token-clean component surface now lives in stories/showcase.css (consumed
 * by Storybook + bin/capture.mjs for the committed evidence PNGs).
 *
 * Usage:  node bin/showcase.mjs [--out DIR] [--chrome PATH] [--no-shot]
 *   --no-shot  emit HTML fixtures only (skip the Chrome capture)
 * Chrome:  defaults to /Applications/Google Chrome.app/.../Google Chrome on
 *          macOS; override with --chrome <path> or DS_CHROME=<path>.
 *
 * Non-fatal headless noise (CVDisplayLinkCreateWithCGDisplay / task_policy_set)
 * is expected on macOS and ignored; only a non-zero Chrome exit fails the run.
 */

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

// Self-contained on purpose: importing build.mjs would (a) fail because its
// loadJSON/defaultTheme are not exported and (b) re-run build.mjs's main block.
// We mirror build.mjs's discovery + loadJSON inline instead.
function loadJSON(absPath) {
  return JSON.parse(fs.readFileSync(absPath, "utf8"));
}

// --- paths (mirrors build.mjs) ------------------------------------------------
const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "..");
const OUT = path.join(root, "showcase");
const cssPath = path.join(root, "dist", "css", "tokens.css");

// --- CLI ----------------------------------------------------------------------
const argv = process.argv.slice(2);
const noShot = argv.includes("--no-shot");
let outDir = OUT;
let chrome = process.env.DS_CHROME || "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
{
  const iOut = argv.indexOf("--out");
  if (iOut !== -1) outDir = path.resolve(argv[iOut + 1] || OUT);
  const iCh = argv.indexOf("--chrome");
  if (iCh !== -1) chrome = argv[iCh + 1] || chrome;
}

// --- read generated CSS + primitives + auto-discovered themes -----------------
const css = fs.existsSync(cssPath)
  ? fs.readFileSync(cssPath, "utf8")
  : `/* dist/css/tokens.css not found — run: npm run build */`;
const prim = loadJSON(path.join(root, "tokens", "primitives.json"));
// Mirror build.mjs's theme discovery (L26–31): auto-discover tokens/themes/*.json,
// sort, load each, and pick woodshed-green by name (else first) as the default.
const themes = fs.readdirSync(path.join(root, "tokens", "themes"))
  .filter((f) => f.endsWith(".json"))
  .sort()
  .map((f) => loadJSON(path.join(root, "tokens", "themes", f)));
const defaultTheme = themes.find((t) => t.name === "woodshed-green") ?? themes[0];

// flat lookup "ramp-step" (and top-level "on-900"/"on-800") -> hex
const flat = {};
for (const [k, v] of Object.entries(prim.color || {})) {
  if (typeof v === "string") flat[k] = v;
  else for (const [s, h] of Object.entries(v)) flat[`${k}-${s}`] = h;
}
// primitives.json's color map is FLAT ("foreground-400" → hex), not object ramps,
// so group by the prefix before the first "-" (green-50, rust-500, on-900 → the
// "on" ramp). Within a ramp, steps sort by numeric suffix; non-numeric suffixes
// (e.g. amber-bg) sort last. Same logic as stories/_lib.js groupRamps.
function groupRamps(color) {
  const byPrefix = new Map();
  for (const [key, hex] of Object.entries(color || {})) {
    const at = key.indexOf("-");
    const prefix = at === -1 ? key : key.slice(0, at);
    const suffix = at === -1 ? "" : key.slice(at + 1);
    if (!byPrefix.has(prefix)) byPrefix.set(prefix, []);
    byPrefix.get(prefix).push([suffix, hex]);
  }
  const bySuffix = (a, b) => {
    const na = Number(a[0]);
    const nb = Number(b[0]);
    if (Number.isFinite(na) && Number.isFinite(nb)) return na - nb;
    return String(a[0]).localeCompare(String(b[0]));
  };
  return [...byPrefix.entries()].map(([name, steps]) => ({
    name,
    steps: [...steps].sort(bySuffix),
  }));
}
const ramps = groupRamps(prim.color);

// the fixed 16-key semantic color surface (order = build.mjs's defaultTheme
// semantic.color order). primitives.json has no semantic block — the key set lives
// in each theme's semantic.color, so source it from the default theme.
const SEMANTIC = Object.keys(defaultTheme.semantic.color || {});
if (SEMANTIC.length !== 16) {
  console.warn(`[showcase] expected 16 semantic color keys, got ${SEMANTIC.length}: ${SEMANTIC.join(", ")}`);
}

// resolve a var(--ds-color-foo-bar) ref to its concrete hex (or null)
function resolve(ref) {
  const m = /^var\(--ds-color-([a-z0-9-]+)\)$/i.exec(String(ref).trim());
  return m ? flat[m[1]] || null : null;
}

// --- HTML fixture -------------------------------------------------------------
// One page per theme. Inlines the generated CSS, sets data-theme, and lays out
// the semantic surface + components + ramps. Layout height is bounded so a fixed
// window captures everything (trailing canvas whitespace is acceptable).
function fixture(theme) {
  const name = theme.name;
  const color = theme.semantic.color || {};
  const display = theme.displayName || name;
  const desc = theme.description || "";

  const cells = SEMANTIC.map((k) => {
    const hex = resolve(color[k]);
    return `
      <div class="cell">
        <div class="sw" style="background:var(--ds-color-${k});"></div>
        <div class="cap"><span class="k">${k}</span><span>${hex || "—"}</span></div>
      </div>`;
  }).join("");

  const rampRows = ramps.map((r) => {
    const chips = r.steps
      .map(([step, hex]) => `<span class="chip" style="background:${hex};" title="${r.name}-${step} ${hex}"></span>`)
      .join("");
    return `
      <div class="ramp"><span class="name">${r.name}</span><span class="strip">${chips}</span></div>`;
  }).join("");

  return `<!doctype html>
<html lang="en" data-theme="${name}">
<head>
<meta charset="utf-8">
<title>DS Showcase — ${display}</title>
<style>
${css}
/* --- showcase layout (neutral, theme-driven via --ds-color-*) --- */
*{box-sizing:border-box}
html,body{margin:0}
body{
  font-family:var(--ds-font-sans);
  background:var(--ds-color-canvas);
  color:var(--ds-color-foreground);
  padding:36px 44px;
  -webkit-font-smoothing:antialiased;
}
.wrap{max-width:1160px;margin:0 auto}
h1{font-size:32px;line-height:1.1;letter-spacing:-.02em;margin:0 0 8px}
.desc{color:var(--ds-color-muted-foreground);max-width:78ch;line-height:1.55;margin:0 0 10px;font-size:14px}
.meta{font-size:12px;letter-spacing:.09em;text-transform:uppercase;color:var(--ds-color-muted-foreground);margin-bottom:8px}
h2{
  font-size:12px;text-transform:uppercase;letter-spacing:.13em;
  color:var(--ds-color-muted-foreground);
  margin:34px 0 14px;border-bottom:1px solid var(--ds-color-border-subtle);padding-bottom:8px;
}
.grid{display:grid;grid-template-columns:repeat(4,1fr);gap:14px}
.cell{display:flex;flex-direction:column;gap:6px}
.sw{height:52px;border-radius:8px;border:1px solid var(--ds-color-border-subtle)}
.cap{display:flex;justify-content:space-between;font-size:11px;color:var(--ds-color-muted-foreground)}
.cap .k{font-weight:600;color:var(--ds-color-foreground)}
.demo{display:grid;grid-template-columns:1fr 1fr;gap:16px}
.card{
  background:var(--ds-color-surface);border:1px solid var(--ds-color-border);
  border-radius:12px;padding:20px;box-shadow:var(--ds-elevation-sm);
}
.card.raised{background:var(--ds-color-surface-raised)}
.card h3{margin:0 0 6px;font-size:16px}
.card p{margin:0 0 14px;color:var(--ds-color-muted-foreground);font-size:13.5px;line-height:1.55}
.btn{display:inline-block;padding:9px 16px;border-radius:8px;font-size:13.5px;font-weight:600;border:1px solid transparent;font-family:inherit;appearance:none;-webkit-appearance:none}
.btn-primary{background:var(--ds-color-brand);color:var(--ds-color-brand-foreground)}
.btn-accent{background:var(--ds-color-accent);color:var(--ds-color-accent-foreground)}
.btn-ghost{background:var(--ds-color-surface-raised);color:var(--ds-color-foreground);border-color:var(--ds-color-border)}
.btn-danger{background:var(--ds-color-danger);color:var(--ds-color-danger-foreground)}
.link{color:var(--ds-color-brand);font-weight:600;text-decoration:underline;text-underline-offset:3px}
.row{display:flex;gap:10px;align-items:center;flex-wrap:wrap}
.warn{border:1px solid var(--ds-color-warning);border-radius:8px;padding:10px 14px;font-size:13px;color:var(--ds-color-foreground);background:var(--ds-color-surface-raised)}
.ramps{display:grid;grid-template-columns:repeat(2,1fr);gap:10px 36px}
.ramp{display:flex;align-items:center;gap:12px}
.ramp .name{width:92px;flex:none;font-size:12px;color:var(--ds-color-muted-foreground)}
.ramp .strip{display:flex;height:26px;border-radius:6px;overflow:hidden;border:1px solid var(--ds-color-border-subtle)}
.ramp .chip{flex:1}
</style>
</head>
<body>
<div class="wrap">
  <h1>${display}</h1>
  <p class="desc">${desc}</p>
  <div class="meta">data-theme="${name}" · ${SEMANTIC.length} semantic colors · ${ramps.length} ramps${theme.default ? " · default" : ""}</div>

  <h2>Semantic palette</h2>
  <div class="grid">${cells}
  </div>

  <h2>Components</h2>
  <div class="demo">
    <div class="card">
      <h3>Surface card</h3>
      <p>Body copy in muted-foreground over a surface card, with a border and an elevation-sm shadow. A <span class="link">brand link</span> sits inline.</p>
      <div class="row">
        <button type="button" class="btn btn-primary">Primary</button>
        <button type="button" class="btn btn-accent">Accent</button>
        <button type="button" class="btn btn-ghost">Ghost</button>
      </div>
      <div style="margin-top:14px" class="warn">⚠ Warning callout — border uses the warning token.</div>
    </div>
    <div class="card raised">
      <h3>Raised surface + danger</h3>
      <p>This card sits on surface-raised. The danger button carries the danger/danger-foreground pair for destructive actions.</p>
      <div class="row">
        <button type="button" class="btn btn-danger">Delete</button>
        <button type="button" class="btn btn-primary">Confirm</button>
      </div>
    </div>
  </div>

  <h2>Color ramps</h2>
  <div class="ramps">${rampRows}
  </div>
</div>
</body>
</html>
`;
}

// --- run ----------------------------------------------------------------------
fs.mkdirSync(outDir, { recursive: true });

let chromeVersion = "n/a";
if (!noShot) {
  try {
    chromeVersion = execFileSync(chrome, ["--version"], { stdio: "pipe", timeout: 20000 })
      .toString().trim().split("\n")[0];
  } catch {
    chromeVersion = "unknown";
  }
  if (!fs.existsSync(chrome)) {
    console.error(`[showcase] Chrome not found at: ${chrome}\n  set DS_CHROME=<path> or pass --chrome <path>`);
    process.exit(1);
  }
}

const W = 1280;
const H = 1500;
const manifest = {
  generatedAt: new Date().toISOString(),
  chrome: noShot ? null : chrome,
  chromeVersion: noShot ? null : chromeVersion,
  window: noShot ? null : `${W}x${H}`,
  semanticKeys: SEMANTIC,
  ramps: ramps.map((r) => r.name),
  themes: [],
};

for (const theme of themes) {
  const htmlPath = path.join(outDir, `${theme.name}.html`);
  fs.writeFileSync(htmlPath, fixture(theme));
  const entry = {
    name: theme.name,
    displayName: theme.displayName || theme.name,
    default: !!theme.default,
    semantic: {},
    html: path.relative(root, htmlPath),
    png: null,
    pngBytes: null,
  };
  // resolve the concrete hex for each semantic key (the value a reviewer should see)
  for (const k of SEMANTIC) entry.semantic[k] = resolve(theme.semantic.color?.[k]);

  if (!noShot) {
    const tmpProfile = fs.mkdtempSync(path.join(os.tmpdir(), "ds-showcase-"));
    try {
      execFileSync(
        chrome,
        [
          "--headless",
          "--no-sandbox",
          "--disable-gpu",
          "--hide-scrollbars",
          "--force-color-profile=srgb",
          `--user-data-dir=${tmpProfile}`,
          `--window-size=${W},${H}`,
          `--screenshot=${path.join(outDir, `${theme.name}.png`)}`,
          `file://${htmlPath}`,
        ],
        { stdio: ["ignore", "pipe", "pipe"], timeout: 60000 },
      );
      const png = path.join(outDir, `${theme.name}.png`);
      const bytes = fs.statSync(png).size;
      entry.png = path.relative(root, png);
      entry.pngBytes = bytes;
      console.log(`[showcase] ${theme.name.padEnd(14)} → ${entry.png} (${bytes} bytes)`);
    } catch (e) {
      console.error(`[showcase] ${theme.name} screenshot failed: ${e.message}`);
      process.exitCode = 1;
    } finally {
      fs.rmSync(tmpProfile, { recursive: true, force: true });
    }
  } else {
    console.log(`[showcase] ${theme.name.padEnd(14)} → ${entry.html} (html only)`);
  }
  manifest.themes.push(entry);
}

const manPath = path.join(outDir, "manifest.json");
fs.writeFileSync(manPath, JSON.stringify(manifest, null, 2) + "\n");
console.log(`[showcase] wrote ${manifest.themes.length} theme(s) → ${path.relative(root, outDir)}/ + manifest.json`);
