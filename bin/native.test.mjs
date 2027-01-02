// @woodshed/ds — unit tests for the native (CSS-free) token target.
//
// Runs the real build against the live token source, then asserts on the
// built dist/js/tokens.native.js:
//   * every theme defines exactly the 16 semantic color keys, resolved to
//     raw hex (an unresolved ref fails the build — see build.mjs)
//   * the output is CSS-free: no var(--ds-*) refs anywhere (RN can't resolve)
//   * radius / spacing / fontSize / fontWeight are plain numbers
//   * the rosemary legacy 11-value mapping is expressible from
//     primitiveTokens.color and its hex is exactly the frozen baseline
//     (zero-visual-drift contract for the rosemary lib/theme.js rewrite)
//   * theme() lookup + unknown-theme error path

import { test, before } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join, resolve } from "node:path";
import { SEMANTIC_KEYS } from "./contrast.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, "..");
const HEX = /^#[0-9a-f]{6}$/i;

// Frozen baseline: the 11 colors rosemary's lib/theme.js shipped today
// (rosemary legacy name -> [primitive key, hex]). The rosemary rewrite must
// produce exactly these values; if a primitive value drifts, this test (and
// rosemary's own zero-drift test) catches it.
const ROSEMARY_LEGACY = {
  bg:         ["canvas-100",     "#f6f8f5"],
  card:       ["surface-50",     "#ffffff"],
  border:     ["border-100",     "#e2e8dd"],
  text:       ["foreground-800", "#1c2b23"],
  muted:      ["foreground-400", "#6b7d72"],
  primary:    ["green-600",      "#2f6f4f"],
  primaryText:["on-900",         "#ffffff"],
  frost:      ["frost-600",      "#3f7fbf"],
  urgent:     ["rust-600",       "#c0522f"],
  warnBg:     ["amber-bg",       "#fdf3e7"],
  warnText:   ["amber-600",      "#8a5a1a"],
};

let native;
let sourceText;

before(async () => {
  execFileSync(process.execPath, [join("bin", "build.mjs")], {
    cwd: root,
    stdio: "pipe",
  });
  native = await import(join(root, "dist", "js", "tokens.native.js"));
  sourceText = readFileSync(join(root, "dist", "js", "tokens.native.js"), "utf8");
});

test("every theme resolves all 16 semantic color keys to raw hex", () => {
  const names = Object.keys(native.themes).sort();
  assert.ok(names.length >= 4, "expected at least 4 themes");
  for (const name of names) {
    const keys = Object.keys(native.themes[name].color).sort();
    assert.deepEqual(keys, [...SEMANTIC_KEYS].sort(), `theme '${name}' key set`);
    for (const [key, value] of Object.entries(native.themes[name].color)) {
      assert.match(value, HEX, `theme '${name}' color '${key}' must be resolved hex`);
    }
  }
});

test("woodshed-green is the default and its resolved hex matches the source refs", () => {
  assert.equal(native.defaultTheme, "woodshed-green");
  const primitives = JSON.parse(
    readFileSync(join(root, "tokens", "primitives.json"), "utf8")
  );
  const themeFile = JSON.parse(
    readFileSync(join(root, "tokens", "themes", "woodshed-green.json"), "utf8")
  );
  const color = native.themes["woodshed-green"].color;
  for (const [key, ref] of Object.entries(themeFile.semantic.color)) {
    const m = /^var\(--ds-color-([a-z0-9-]+)\)$/i.exec(ref);
    assert.ok(m, `source ref '${ref}' should be a var()`);
    assert.equal(color[key], primitives.color[m[1]]);
  }
});

test("spacing / radius / font scales are plain numbers", () => {
  const numericScales = [
    ["radius", { sm: 8, md: 12, lg: 16 }],
    ["spacing", { md: 16, lg: 24 }],
    ["fontSize", { md: 16, lg: 18 }],
    ["fontWeight", { medium: 500, semibold: 600 }],
  ];
  for (const [scale, sample] of numericScales) {
    assert.ok(native[scale], `native.${scale} exists`);
    for (const [k, v] of Object.entries(native[scale])) {
      assert.equal(typeof v, "number", `${scale}.${k} is a number`);
      assert.ok(Number.isFinite(v), `${scale}.${k} is finite`);
    }
    for (const [k, expected] of Object.entries(sample)) {
      assert.equal(native[scale][k], expected, `${scale}.${k}`);
    }
  }
  assert.equal(native.radius.full, 9999, "radius.full");
  // Rosemary's numeric contract (its spacing/radius values must exist in the
  // DS scale so the adapter can source them without hardcoding).
  for (const v of [4, 8, 12, 16, 24]) assert.ok(Object.values(native.spacing).includes(v), `spacing ${v}`);
  for (const v of [8, 12, 16]) assert.ok(Object.values(native.radius).includes(v), `radius ${v}`);
});

test("output is CSS-free (no var() refs, RN-safe)", () => {
  assert.doesNotMatch(sourceText, /var\(--/);
  assert.doesNotMatch(sourceText, /#[0-9a-f]{6}\s*;\s*}/i, "no CSS declaration syntax");
});

test("rosemary legacy 11 colors are expressible from primitiveTokens (zero-drift baseline)", () => {
  const color = native.primitiveTokens.color;
  for (const [legacy, [key, hex]] of Object.entries(ROSEMARY_LEGACY)) {
    assert.equal(color[key], hex, `primitive '${key}' (rosemary '${legacy}')`);
    assert.match(color[key], HEX);
  }
});

test("theme() lookup and unknown-theme error", () => {
  assert.equal(native.theme(native.defaultTheme).name, native.defaultTheme);
  const other = Object.keys(native.themes).find((n) => n !== native.defaultTheme);
  assert.equal(native.theme(other).name, other);
  assert.throws(() => native.theme("no-such-theme"), /unknown theme/);
});
