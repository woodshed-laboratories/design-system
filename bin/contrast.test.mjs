// @woodshed/ds — unit tests for the contrast gate (node:test).
//
// These use synthetic themes + no primitives (values are raw hex, so
// resolveRef passes them through) to exercise the gate's branches in isolation
// from the real tokens/themes/*.json:
//   * a fully-passing theme → ok, zero failures
//   * a sub-4.5:1 text pair  → hard failure (gate-breaking)
//   * a low-contrast border  → advisory only (UI pairs never break the gate)
//   * an unresolved ref      → null ratio, and it fails its text pair
//   * checkParity            → a theme off the 16-key contract is flagged
//   * real shipped themes    → checkParity + checkContrast over tokens/themes/*.json
//
// The last test runs the gate over the real theme files (the same path `npm
// test` runs via `contrast.mjs --check`), so a theme that drifts is caught by the
// suite itself, not only the CLI.

import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join, resolve } from "node:path";
import { checkContrast, checkParity, SEMANTIC_KEYS } from "./contrast.mjs";

// Every semantic key set to a high-contrast default so the baseline passes;
// each test overrides exactly the key under test.
const PASS = {
  canvas: "#ffffff",
  surface: "#ffffff",
  "surface-raised": "#ffffff",
  foreground: "#000000",
  "muted-foreground": "#333333",
  brand: "#000000",
  "brand-foreground": "#ffffff",
  "brand-dark": "#000000",
  accent: "#000000",
  "accent-foreground": "#ffffff",
  danger: "#000000",
  "danger-foreground": "#ffffff",
  warning: "#000000",
  "warning-foreground": "#ffffff",
  border: "#333333",
  "border-subtle": "#333333",
};
const mkTheme = (overrides = {}) => ({
  name: "synthetic",
  semantic: { color: { ...PASS, ...overrides } },
});
const primitives = { color: {} }; // raw-hex values need no primitive resolution

test("a fully-legible theme passes the gate", () => {
  const { ok, failures, results } = checkContrast([mkTheme()], primitives);
  assert.equal(ok, true);
  assert.equal(failures.length, 0);
  // 13 hard text pairs + 9 advisory UI pairs per theme (see TEXT_PAIRS / UI_PAIRS).
  assert.ok(results.length >= 22, "expected 13 text + 9 ui pairs per theme");
});

test("a sub-4.5:1 text pair is a hard failure", () => {
  // #808080 on white ≈ 3.99:1 — below the 4.5 text threshold.
  const { ok, failures } = checkContrast([mkTheme({ "muted-foreground": "#808080" })], primitives);
  assert.equal(ok, false);
  const hit = failures.find((f) => f.fg === "muted-foreground" && f.bg === "surface");
  assert.ok(hit, "expected a muted-foreground-on-surface text failure");
  assert.ok(hit.ratio < 4.5 && hit.ratio > 3.5, `ratio ${hit.ratio} should be ~3.99`);
});

test("a low-contrast border is advisory, not a failure", () => {
  // #cccccc on white ≈ 1.6:1 — a UI/border breach, but UI pairs never break the gate.
  const { ok, advisory } = checkContrast([mkTheme({ border: "#cccccc" })], primitives);
  assert.equal(ok, true, "UI breaches must not fail the gate");
  assert.ok(advisory.length >= 1, "expected at least one advisory UI warning");
});

test("an unresolved ref fails its text pair (and does not throw)", () => {
  const { ok, failures } = checkContrast(
    [mkTheme({ "warning-foreground": "var(--ds-color-missing)" })],
    primitives,
  );
  assert.equal(ok, false);
  const hit = failures.find((f) => f.fg === "warning-foreground");
  assert.ok(hit, "expected a failure for the unresolved warning-foreground ref");
  assert.equal(hit.ratio, null, "an unresolved ref resolves to a null ratio");
});

test("checkParity flags a theme off the 16-key contract", () => {
  const { ok, violations } = checkParity([
    mkTheme(), // good
    { name: "short", semantic: { color: { canvas: "#fff", foreground: "#000" } } }, // missing
  ]);
  assert.equal(ok, false);
  const v = violations.find((x) => x.theme === "short");
  assert.ok(v, "expected the 'short' theme to be flagged");
  assert.ok(v.missing.length > 0, "expected missing keys to be reported");
});

test("SEMANTIC_KEYS is the 16-key contract", () => {
  assert.equal(SEMANTIC_KEYS.length, 16);
  assert.equal(new Set(SEMANTIC_KEYS).size, 16, "keys must be distinct");
});

// Run the gate over the REAL shipped themes (the same code path `npm test` runs
// via `contrast.mjs --check`), so a theme that drifts off contract or below AA is
// caught by the suite itself, not only the CLI.
test("the real shipped themes pass parity + contrast", () => {
  const here = dirname(fileURLToPath(import.meta.url));
  const root = resolve(here, "..");
  const primitives = JSON.parse(readFileSync(join(root, "tokens/primitives.json"), "utf8"));
  const files = readdirSync(join(root, "tokens/themes"))
    .filter((f) => f.endsWith(".json"))
    .sort();
  assert.ok(files.length >= 4, `expected the shipped themes, found ${files.length}`);
  const themes = files.map((f) =>
    JSON.parse(readFileSync(join(root, `tokens/themes/${f}`), "utf8")),
  );
  const parity = checkParity(themes);
  assert.equal(parity.ok, true, `parity: ${JSON.stringify(parity.violations)}`);
  const { ok, failures } = checkContrast(themes, primitives);
  assert.equal(ok, true, `contrast: ${JSON.stringify(failures)}`);
});
