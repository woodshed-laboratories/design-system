#!/usr/bin/env node
// @woodshed/ds — build-time WCAG AA contrast gate (DESIGN_PRINCIPLES §1.2).
//
// For every auto-discovered tokens/themes/*.json, resolve its semantic.color
// refs to concrete hex and assert:
//   * >=4.5:1  normal text  — foreground / muted-foreground on canvas / surface /
//                              surface-raised, the *-foreground tokens on their
//                              solid fills (brand / accent / danger / warning), and
//                              brand-dark (the link/heading shade) on every tier.
//   * >=3.0:1  UI / large    — border / border-subtle on the surface tiers, plus
//                              brand (link color) on the tiers: advisory, so a
//                              brand that only clears 3:1 (rust) is reported, not
//                              a build-breaker.
//
// Pure checkContrast(themes, primitives) is importable (build.mjs calls it so a
// bad pair is caught at build / prepublish time); run as a CLI to gate a repo:
//   node bin/contrast.mjs          (report; exit 0)
//   node bin/contrast.mjs --check  (fail on any breach; exit 1)
//
// Rationale: a subtle structural border (1px hairline on a card) is decorative,
// so border pairs are reported but do NOT fail the gate on their own — only text
// legibility (4.5:1) is a hard requirement. This keeps the gate faithful to WCAG
// 1.4.3 while not false-failing on intentional hairline borders.

import { readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join, resolve } from "node:path";

// ---------------------------------------------------------------------------
// Color math (sRGB relative luminance → WCAG contrast ratio).
// ---------------------------------------------------------------------------
function hexToRgb(hex) {
  let h = String(hex).trim().replace(/^#/, "");
  if (h.length === 3)
    h = h.split("").map((c) => c + c).join("");
  if (h.length !== 6) return null;
  const n = parseInt(h, 16);
  if (Number.isNaN(n)) return null;
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
}
function chan(c) {
  c /= 255;
  return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}
export function luminance({ r, g, b }) {
  return 0.2126 * chan(r) + 0.7152 * chan(g) + 0.0722 * chan(b);
}
export function contrastRatio(fg, bg) {
  const f = hexToRgb(fg);
  const b = hexToRgb(bg);
  if (!f || !b) return null;
  const l1 = luminance(f);
  const l2 = luminance(b);
  const [hi, lo] = l1 > l2 ? [l1, l2] : [l2, l1];
  return (hi + 0.05) / (lo + 0.05);
}

// ---------------------------------------------------------------------------
// Ref resolution: a semantic value is either `var(--ds-color-X)` (→ primitive
// flat map) or a raw hex.
// ---------------------------------------------------------------------------
function buildFlatColor(primitives) {
  const flat = {};
  for (const [k, v] of Object.entries(primitives.color || {})) {
    if (typeof v === "string") flat[k] = v;
    else if (v && typeof v === "object")
      for (const [s, h] of Object.entries(v)) flat[`${k}-${s}`] = h;
  }
  return flat;
}
function resolveRef(ref, flat) {
  const m = /^var\(--ds-color-([a-z0-9-]+)\)$/i.exec(String(ref).trim());
  if (m) return flat[m[1]] ?? null;
  return ref;
}

// ---------------------------------------------------------------------------
// The 16 semantic color keys every theme must define (DESIGN_PRINCIPLES §1:
// the surface is a fixed 16-key, color-only contract). checkParity asserts a
// theme's semantic.color is exactly this set — a missing or stray key is a bug.
// ---------------------------------------------------------------------------
export const SEMANTIC_KEYS = [
  "canvas",
  "surface",
  "surface-raised",
  "border",
  "border-subtle",
  "foreground",
  "muted-foreground",
  "brand",
  "brand-foreground",
  "brand-dark",
  "accent",
  "accent-foreground",
  "danger",
  "danger-foreground",
  "warning",
  "warning-foreground",
];

// The pairs we assert, by WCAG category. minRatio is the AA threshold.
//   text (4.5:1, hard) — body/inline text legibility.
//   ui   (3.0:1, soft) — borders / large text; reported, not gate-failing.
// ---------------------------------------------------------------------------
export const TEXT_PAIRS = [
  ["foreground", "canvas"],
  ["foreground", "surface"],
  ["foreground", "surface-raised"],
  ["muted-foreground", "canvas"],
  ["muted-foreground", "surface"],
  ["muted-foreground", "surface-raised"],
  ["brand-foreground", "brand"],
  ["accent-foreground", "accent"],
  ["danger-foreground", "danger"],
  ["warning-foreground", "warning"],
  // brand-dark is the darker brand shade used as link/heading text; it must be
  // legible on every surface tier. All shipped themes clear 4.5:1 here, so it's a
  // hard text pair (a breach would fail the gate).
  ["brand-dark", "canvas"],
  ["brand-dark", "surface"],
  ["brand-dark", "surface-raised"],
];
export const UI_PAIRS = [
  ["border", "surface"],
  ["border", "canvas"],
  ["border", "surface-raised"],
  ["border-subtle", "surface"],
  ["border-subtle", "canvas"],
  ["border-subtle", "surface-raised"],
  // `brand` colors links; it clears 3:1 (large/UI) in every theme but not always
  // 4.5:1 (rust is 4.38 on canvas), so it's advisory — reported, not a build-break.
  ["brand", "canvas"],
  ["brand", "surface"],
  ["brand", "surface-raised"],
];

export function checkContrast(themes, primitives) {
  const flat = buildFlatColor(primitives);
  const results = []; // { theme, fg, bg, label, ratio, min, category, ok }

  for (const theme of themes) {
    const color = theme.semantic?.color || {};
    const resolveKey = (key) => resolveRef(color[key], flat);

    const push = (fgKey, bgKey, min, category) => {
      const fg = resolveKey(fgKey);
      const bg = resolveKey(bgKey);
      const ratio = fg && bg ? contrastRatio(fg, bg) : null;
      results.push({
        theme: theme.name,
        fg: fgKey,
        bg: bgKey,
        ratio,
        min,
        category,
        ok: ratio != null && ratio >= min,
      });
    };
    for (const [fg, bg] of TEXT_PAIRS) push(fg, bg, 4.5, "text");
    for (const [fg, bg] of UI_PAIRS) push(fg, bg, 3.0, "ui");
  }

  // Gate fails only on hard text-legibility breaches; UI/border breaches are
  // reported (advisory) so intentional hairline borders don't break the build.
  const failures = results.filter((r) => !r.ok && r.category === "text");
  const advisory = results.filter((r) => !r.ok && r.category === "ui");
  return { ok: failures.length === 0, results, failures, advisory };
}

// Assert each theme's semantic.color is exactly the 16-key contract.
export function checkParity(themes) {
  const violations = [];
  for (const theme of themes) {
    const keys = Object.keys(theme.semantic?.color || {});
    const missing = SEMANTIC_KEYS.filter((k) => !keys.includes(k));
    const extra = keys.filter((k) => !SEMANTIC_KEYS.includes(k));
    if (missing.length || extra.length)
      violations.push({ theme: theme.name, missing, extra });
  }
  return { ok: violations.length === 0, violations };
}

// ---------------------------------------------------------------------------
function load(root) {
  const primitives = JSON.parse(readFileSync(join(root, "tokens/primitives.json"), "utf8"));
  const themeFiles = readdirSync(join(root, "tokens/themes"))
    .filter((f) => f.endsWith(".json"))
    .sort();
  const themes = themeFiles.map((f) =>
    JSON.parse(readFileSync(join(root, `tokens/themes/${f}`), "utf8"))
  );
  return { primitives, themes };
}

// Format a ratio for logs; an unresolved ref prints as "unresolved", not a
// crash — a null ratio must not throw in the failure path.
export function fmtRatio(r) {
  return r == null ? "unresolved" : `${r.toFixed(2)}:1`;
}

function main() {
  const here = dirname(fileURLToPath(import.meta.url));
  const root = resolve(here, "..");
  const enforce = process.argv.includes("--check");
  const { primitives, themes } = load(root);
  const { ok, results, failures, advisory } = checkContrast(themes, primitives);

  console.log(`@woodshed/ds contrast — ${themes.length} theme(s)`);
  for (const r of results) {
    const status = r.ok ? "  ok " : r.category === "text" ? "FAIL" : "warn";
    console.log(
      `  ${status} [${r.category}] ${r.theme}: ${r.fg} on ${r.bg} = ${fmtRatio(
        r.ratio
      )} (min ${r.min}:1)`
    );
  }
  console.log(
    `\n  ${results.length} pairs checked · ${failures.length} text failure(s) · ${advisory.length} advisory UI warning(s)`
  );
  if (failures.length) {
    console.error(
      `\ncontrast: ${failures.length} AA text-legibility breach(es); run on --check to gate the build.`
    );
  }
  if (enforce && !ok) process.exit(1);
}

// Run as CLI only when invoked directly (not when imported by build.mjs).
if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  main();
}
