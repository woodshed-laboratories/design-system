// @woodshed/ds — shared token-ref resolution.
//
// One implementation, two consumers: the WCAG contrast gate (contrast.mjs)
// and the native build (build.mjs) resolve semantic color refs through the
// same code, so a pair the gate approves is a pair that ships.
//
//   buildFlatColor(primitives)  -> flat "name" -> value map of primitives.color
//   resolveColorRef(ref, flat)  -> strict: resolved hex, or THROW (build path)
//   tryResolveColorRef(ref, flat) -> permissive: resolved hex or null (gate
//                                     reports unresolved pairs instead of
//                                     crashing — see contrast.mjs fmtRatio)
//   toNumber(value, scale, key) -> px/number -> number, or THROW
//
// Lookups are prototype-safe (Object.hasOwn): `var(--ds-color-constructor)`
// must resolve to "missing", not to `Object`'s inherited `constructor`.

export const HEX6 = /^#[0-9a-f]{6}$/i;

export function buildFlatColor(primitives) {
  // null-prototype: a primitive named `__proto__`/`constructor` must be a
  // plain miss, not a prototype-chain hit.
  const flat = Object.create(null);
  for (const [k, v] of Object.entries(primitives.color || {})) {
    if (typeof v === "string") flat[k] = v;
    else if (v && typeof v === "object")
      for (const [s, h] of Object.entries(v)) flat[`${k}-${s}`] = h;
  }
  return flat;
}

function lookup(ref, flat) {
  const m = /^var\(--ds-color-([a-z0-9-]+)\)$/i.exec(String(ref).trim());
  if (m) {
    return Object.hasOwn(flat, m[1]) ? { ok: HEX6.test(flat[m[1]]), value: flat[m[1]] } : { ok: false, value: null };
  }
  // Raw color: accepted only as an exact 6-digit hex (3-digit and rgba() are
  // not native-safe and are rejected loudly).
  return { ok: HEX6.test(String(ref)), value: String(ref) };
}

/**
 * Strict resolution for the native build: returns the resolved 6-digit hex or
 * throws, naming the caller's context (theme + key) in the message.
 */
export function resolveColorRef(ref, flat, context = "ref") {
  const r = lookup(ref, flat);
  if (!r.ok) {
    throw new Error(
      `@woodshed/ds native build: ${context} '${String(ref)}' does not resolve to a 6-digit hex ` +
        `(expected a var(--ds-color-…) ref naming a known primitive, or a raw #rrggbb)`
    );
  }
  return r.value;
}

/**
 * Permissive resolution for the contrast gate: returns the resolved hex or
 * null so the gate can report the pair as "unresolved" rather than crash the
 * CLI's failure path (see fmtRatio in contrast.mjs).
 */
export function tryResolveColorRef(ref, flat) {
  const r = lookup(ref, flat);
  return r.ok ? r.value : null;
}

/**
 * Convert a token value to a plain number for native consumers: an `Npx`
 * string or a plain number/numeric string. Anything else (units we don't
 * understand, empty strings, booleans, null) throws, naming scale + key —
 * a silent `Number("") === 0` fallback would ship a wrong token.
 */
export function toNumber(value, scale = "scale", key = "token") {
  if (typeof value === "number") {
    if (Number.isFinite(value)) return value;
  } else if (typeof value === "string") {
    const m = /^(-?\d+(?:\.\d+)?)\s*px$/i.exec(value.trim());
    if (m) return Number(m[1]);
    if (/^-?\d+(?:\.\d+)?$/.test(value.trim())) return Number(value.trim());
  }
  throw new Error(
    `@woodshed/ds native build: ${scale} '${key}' value ${JSON.stringify(value)} ` +
      `is not a number or an Npx string`
  );
}
