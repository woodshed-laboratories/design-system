// @woodshed/ds — unit tests for the native (CSS-free) token target.
//
// Runs the real build against the live token source, then asserts on the
// built dist/js/tokens.native.js:
//   * every theme defines exactly the 16 semantic color keys, each resolved
//     to raw hex AND equal to an independent re-resolution of the source ref
//     through the shared resolver (the same module the contrast gate uses)
//   * the output is CSS-free: no var() refs, no unit strings (px/rem/em) in
//     any string value
//   * radius / spacing / fontSize / fontWeight are plain, finite numbers
//   * the rosemary legacy contract (11 colors + spacing/radius values) is
//     expressible from the native output with exactly the frozen values
//     (zero-visual-drift contract for the rosemary lib/theme.js rewrite)
//   * strict resolution and toNumber throw on malformed input (the
//     "fails loudly" build guarantee), naming the theme/key or scale/key
//   * fixture builds (real build.mjs in a temp copy) exit non-zero and write
//     NO dist/, covering: an unresolved ref on a text-pair key (dies at the
//     contrast gate), one on a UI-only key (reaches the strict resolver in
//     buildNative), an unknown font key, and non-numeric radius/spacing/
//     zindex values (table-driven)
//   * theme() lookup + unknown-theme error path

import { test, before } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import {
  cpSync,
  existsSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { SEMANTIC_KEYS } from "./contrast.mjs";
import {
  buildFlatColor,
  resolveColorRef,
  toNumber,
  tryResolveColorRef,
} from "./resolve.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, "..");
const HEX = /^#[0-9a-f]{6}$/i;

// Frozen baseline: the exact values rosemary's lib/theme.js ships today
// (verified against the rosemary repo on 2027-01-02: bg #f6f8f5, card
// #ffffff, border #e2e8dd, text #1c2b23, muted #6b7d72, primary #2f6f4f,
// primaryText #ffffff, frost #3f7fbf, urgent #c0522f, warnBg #fdf3e7,
// warnText #8a5a1a, spacing {xs:4,sm:8,md:12,lg:16,xl:24}, radius
// {sm:8,md:12,lg:16}). The rosemary rewrite must produce exactly these; if a
// DS primitive drifts, this test (and rosemary's own zero-drift test)
// catches it.
const ROSEMARY_LEGACY_COLORS = {
  bg:          ["canvas-100",     "#f6f8f5"],
  card:        ["surface-50",     "#ffffff"],
  border:      ["border-100",     "#e2e8dd"],
  text:        ["foreground-800", "#1c2b23"],
  muted:       ["foreground-400", "#6b7d72"],
  primary:     ["green-600",      "#2f6f4f"],
  primaryText: ["on-900",         "#ffffff"],
  frost:       ["frost-600",      "#3f7fbf"],
  urgent:      ["rust-600",       "#c0522f"],
  warnBg:      ["amber-bg",       "#fdf3e7"],
  warnText:    ["amber-600",      "#8a5a1a"],
};
const ROSEMARY_LEGACY_RADIUS = { sm: 8, md: 12, lg: 16 };
// Rosemary's spacing names are shifted one step from the DS scale
// (DS: 2xs=4, xs=8, sm=12, md=16, lg=24, xl=32, 2xl=48): the rosemary
// adapter maps xs→2xs, sm→xs, md→sm, lg→md, xl→lg and keeps the values.
const ROSEMARY_LEGACY_SPACING = { xs: ["2xs", 4], sm: ["xs", 8], md: ["sm", 12], lg: ["md", 16], xl: ["lg", 24] };

let native;
let sourceText;

before(async () => {
  execFileSync(process.execPath, [join("bin", "build.mjs")], {
    cwd: root,
    stdio: "pipe",
  });
  native = await import(
    pathToFileURL(join(root, "dist", "js", "tokens.native.js")).href
  );
  sourceText = readFileSync(join(root, "dist", "js", "tokens.native.js"), "utf8");
});

test("every theme resolves all 16 semantic color keys to raw hex (re-resolved independently)", () => {
  const primitives = JSON.parse(
    readFileSync(join(root, "tokens", "primitives.json"), "utf8")
  );
  const flat = buildFlatColor(primitives);
  const themeFiles = readdirSync(join(root, "tokens", "themes"))
    .filter((f) => f.endsWith(".json"))
    .sort();
  assert.ok(themeFiles.length >= 4, "expected at least 4 themes");
  assert.equal(
    Object.keys(native.themes).length,
    themeFiles.length,
    "one built theme per theme file"
  );
  for (const f of themeFiles) {
    const themeFile = JSON.parse(readFileSync(join(root, "tokens", "themes", f), "utf8"));
    const name = themeFile.name;
    const keys = Object.keys(native.themes[name].color).sort();
    assert.deepEqual(keys, [...SEMANTIC_KEYS].sort(), `theme '${name}' key set`);
    for (const [key, value] of Object.entries(native.themes[name].color)) {
      assert.match(value, HEX, `theme '${name}' color '${key}' must be resolved hex`);
      // Independent re-resolution via the shared resolver (the same module the
      // contrast gate uses): the shipped value must equal what the source ref
      // resolves to — a wrong-but-valid ramp step would fail here.
      assert.equal(
        value,
        tryResolveColorRef(themeFile.semantic.color[key], flat),
        `theme '${name}' color '${key}' matches its source ref`
      );
    }
  }
});

test("woodshed-green is the default theme", () => {
  assert.equal(native.defaultTheme, "woodshed-green");
  assert.equal(native.theme("woodshed-green").name, "woodshed-green");
});

test("radius / spacing / fontSize / fontWeight are plain, finite numbers", () => {
  for (const scale of ["radius", "spacing", "fontSize", "fontWeight"]) {
    assert.ok(native[scale], `native.${scale} exists`);
    for (const [k, v] of Object.entries(native[scale])) {
      assert.equal(typeof v, "number", `${scale}.${k} is a number`);
      assert.ok(Number.isFinite(v), `${scale}.${k} is finite`);
    }
  }
  // Rosemary's numeric contract: the exact values its lib/theme.js ships must
  // come from the DS scales (frozen baseline — the adapter may not hardcode).
  for (const [rosemaryKey, [dsKey, v]] of Object.entries(ROSEMARY_LEGACY_SPACING))
    assert.equal(native.spacing[dsKey], v, `spacing.${rosemaryKey}→${dsKey}`);
  for (const [k, v] of Object.entries(ROSEMARY_LEGACY_RADIUS))
    assert.equal(native.radius[k], v, `radius.${k}`);
});

test("output is CSS-free (no var() refs, no unit strings in any string value)", () => {
  assert.doesNotMatch(sourceText, /var\(--/);
  // A CSS unit is a digit (with optional whitespace) immediately followed by a
  // unit token. `\bpx\b` does NOT catch "16px" (6 and p are both word chars),
  // so match the digit-then-unit shape explicitly.
  // (?![a-z]) stops the unit alternatives biting into prose ("10 charcoal",
  // "2 emerald") and longer words; the i flag catches "16PX".
  const UNIT = /\d\s*(?:px|rem|em|pt|ms|cm|mm|vh|vw|vmin|vmax|ch|ex|%)(?![a-z])|var\(|;\s*$/i;
  // Self-check: the regex must catch the exact shapes it claims to catch
  // (a unit-less \bpx\b silently missed "16px" in a prior version), and must
  // NOT fire on prose a theme description could plausibly contain.
  for (const bad of ["16px", "1.5rem", "12em", "10%", "120ms", "16PX", "var(--x)", "color: #fff;"])
    assert.match(bad, UNIT, `unit detector must match ${bad}`);
  for (const good of ["#f6f8f5", "sans", "system-ui", "16", "2 emerald", "10 charcoal"])
    assert.doesNotMatch(good, UNIT, `unit detector must not match ${good}`);
  const walk = (obj, path) => {
    for (const [k, v] of Object.entries(obj)) {
      const p = `${path}.${k}`;
      if (typeof v === "string") {
        assert.doesNotMatch(v, UNIT, `${p} must not carry CSS units or declarations`);
      } else if (v && typeof v === "object") walk(v, p);
    }
  };
  walk(native.themes, "themes");
  walk(native.primitiveTokens, "primitiveTokens");
  for (const s of ["radius", "spacing", "fontSize", "fontWeight", "fontFamilies"])
    walk(native[s], s);
  // The zindex scale (a native-shipped numeric scale the unit-walk doesn't
  // cover) must hold only finite numbers.
  for (const [k, v] of Object.entries(native.primitiveTokens.zindex)) {
    assert.equal(typeof v, "number", `zindex.${k}`);
    assert.ok(Number.isFinite(v), `zindex.${k} is finite`);
  }
});

test("rosemary legacy 11 colors are expressible from primitiveTokens.color (zero-drift baseline)", () => {
  const color = native.primitiveTokens.color;
  for (const [legacy, [key, hex]] of Object.entries(ROSEMARY_LEGACY_COLORS)) {
    assert.equal(color[key], hex, `primitive '${key}' (rosemary '${legacy}')`);
    assert.match(color[key], HEX);
  }
});

test("strict resolution and toNumber fail loudly on malformed input", () => {
  const primitives = JSON.parse(
    readFileSync(join(root, "tokens", "primitives.json"), "utf8")
  );
  const flat = buildFlatColor(primitives);
  const ctx = "theme 'x' color 'y'";
  // Unknown primitive, prototype-chain key (hasOwn guard), fallback var()
  // form, rgba(), 3-digit hex: all rejected with the caller's context.
  assert.throws(() => resolveColorRef("var(--ds-color-nope)", flat, ctx), /theme 'x' color 'y'/);
  assert.throws(() => resolveColorRef("var(--ds-color-constructor)", flat, ctx), /does not resolve/);
  assert.equal(tryResolveColorRef("var(--ds-color-constructor)", flat), null);
  assert.throws(() => resolveColorRef("var(--ds-color-brand, #fff)", flat, ctx), /does not resolve/);
  assert.throws(() => resolveColorRef("rgba(1,2,3,.4)", flat, ctx), /does not resolve/);
  assert.throws(() => resolveColorRef("#12345", flat, ctx), /does not resolve/);
  // toNumber: px / numeric strings pass; anything else throws, naming scale+key.
  assert.equal(toNumber("16px"), 16);
  assert.equal(toNumber("400", "s", "k"), 400);
  assert.throws(() => toNumber("1.5rem", "spacing", "weird"), /spacing 'weird'/);
  assert.throws(() => toNumber("", "spacing", "empty"), /is not a number/);
  assert.throws(() => toNumber(null, "radius", "full"), /radius 'full'/);
  assert.throws(() => toNumber(true, "font", "weight-bold"), /font 'weight-bold'/);
});

test("buildFlatColor is a null-prototype map (no inherited keys)", () => {
  const flat = buildFlatColor({ color: { foo: "#112233" } });
  assert.equal(Object.getPrototypeOf(flat), null);
  assert.equal("constructor" in flat, false, "prototype keys must be plain misses");
  assert.throws(() => resolveColorRef("var(--ds-color-constructor)", flat, "ctx"), /does not resolve/);
});

// Each case gets a fresh copy of bin/ + tokens/, applies one mutation, runs
// the real build and returns stderr — so these exercise the exact call sites
// in build.mjs (not hand-typed unit calls). beforeCleanup runs inside the
// temp dir (before it is removed), so it can assert on the build's
// side effects — e.g. that no dist/ was written at all.
function runFixture(mutate, beforeCleanup) {
  const tmp = mkdtempSync(join(tmpdir(), "ds-native-fixture-"));
  try {
    cpSync(join(root, "bin"), join(tmp, "bin"), { recursive: true });
    cpSync(join(root, "tokens"), join(tmp, "tokens"), { recursive: true });
    mutate(join(tmp, "tokens"));
    let stderr = "";
    assert.throws(
      () =>
        execFileSync(process.execPath, [join(tmp, "bin", "build.mjs")], {
          stdio: "pipe",
        }),
      (e) => {
        stderr = String(e.stderr || "");
        return true;
      }
    );
    beforeCleanup?.(tmp);
    return stderr;
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
}
// A failed build must not leave a (partially updated) dist/ behind — the
// build-then-write ordering in build.mjs is what makes this true.
const noDist = (tmp) =>
  assert.ok(!existsSync(join(tmp, "dist")), "failure must not write a partial dist/");

test("an unresolved ref on a text-pair key fails at the contrast gate (before any write)", () => {
  const stderr = runFixture((dir) => {
    const tf = join(dir, "themes", "brass.json");
    const t = JSON.parse(readFileSync(tf, "utf8"));
      t.semantic.color.brand = "var(--ds-color-no-such-primitive)";
    writeFileSync(tf, JSON.stringify(t, null, 2));
  }, noDist);
  assert.match(stderr, /brass/, "failure output must name the offending theme");
  // `brand` is a text pair (brand-foreground on brand), so the gate itself is
  // what fires — document that, so this test isn't mistaken for the strict
  // resolver path (covered by the border fixture below).
  assert.match(stderr, /unresolved|FAIL/i, "gate failure (unresolved text pair)");
});

test("an unresolved ref on a UI-only key passes the gate and throws in buildNative", () => {
  // `border` appears only in UI pairs (advisory), so the gate passes and the
  // STRICT resolver in buildNative is what must fail — the path the previous
  // fixture never reached.
  const stderr = runFixture((dir) => {
    const tf = join(dir, "themes", "brass.json");
    const t = JSON.parse(readFileSync(tf, "utf8"));
    t.semantic.color.border = "var(--ds-color-no-such-primitive)";
    writeFileSync(tf, JSON.stringify(t, null, 2));
  }, noDist);
  assert.match(stderr, /brass/, "must name the theme");
  assert.match(stderr, /border/, "must name the key");
  assert.match(stderr, /does not resolve/, "must be the strict resolver, not the gate");
});

test("an unknown font key fails the build, naming the key", () => {
  const stderr = runFixture((dir) => {
    const pf = join(dir, "primitives.json");
    const p = JSON.parse(readFileSync(pf, "utf8"));
    p.font["line-height-md"] = "1.5";
    writeFileSync(pf, JSON.stringify(p, null, 2));
  }, noDist);
  assert.match(stderr, /unknown font key 'line-height-md'/);
});

// All three numeric scales table-driven: a typo in ANY of the scale-name
// literals at the build.mjs call site (e.g. "spacing" passed where
// "radius" is) would print the wrong scale and fail exactly one row here.
for (const [scale, key] of [
  ["radius", "sm"],
  ["spacing", "xs"],
  ["zindex", "base"],
]) {
  test(`a non-numeric ${scale}.${key} value fails the build, naming scale and key`, () => {
    const stderr = runFixture((dir) => {
      const pf = join(dir, "primitives.json");
      const p = JSON.parse(readFileSync(pf, "utf8"));
      p[scale][key] = "1.5rem";
      writeFileSync(pf, JSON.stringify(p, null, 2));
    }, noDist);
    assert.match(stderr, new RegExp(`${scale} '${key}'`), "error must name the real scale, not [object Object]");
    assert.match(stderr, /1\.5rem/, "error must show the offending value");
  });
}

test("theme() lookup and unknown-theme error", () => {
  assert.equal(native.theme(native.defaultTheme).name, native.defaultTheme);
  const other = Object.keys(native.themes).find((n) => n !== native.defaultTheme);
  assert.equal(native.theme(other).name, other);
  assert.throws(() => native.theme("no-such-theme"), /unknown theme/);
});
