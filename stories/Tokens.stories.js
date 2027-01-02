// Tokens / semantic palette — the 16-key color-only surface, resolved live.
import { SEMANTIC, THEMES, swatchColor } from "./_lib.js";

export default {
  title: "Tokens/Palette",
  tags: ["autodocs"],
  parameters: {
    docs: {
      description:
        "The 16-key **color-only** semantic surface. Each swatch uses `var(--ds-color-<key>)`, " +
        "so it re-themes the instant the Theme toolbar (or `?theme=`) flips `data-theme` on `<html>`. " +
        "The hex caption reads each swatch's *computed* `background-color`, so it's always the " +
        "concrete value under the active theme — not a name.",
    },
  },
};

function build() {
  const grid = document.createElement("div");
  grid.className = "grid";
  for (const k of SEMANTIC) {
    const cell = document.createElement("div");
    cell.className = "cell";
    const sw = document.createElement("div");
    sw.className = "sw";
    sw.style.background = `var(--ds-color-${k})`;
    const cap = document.createElement("div");
    cap.className = "cap";
    cap.innerHTML = `<span class="k">${k}</span><span class="hex">…</span>`;
    cell.append(sw, cap);
    grid.append(cell);
  }
  return grid;
}

export const Palette = {
  name: "Semantic palette — 16 keys",
  parameters: { docs: { description: `All ${SEMANTIC.length} keys.` } },
  render: () => {
    const grid = build();
    document.body.append(grid); // mount so computed styles resolve the active theme
    grid.querySelectorAll(".sw").forEach((sw, i) => {
      grid.querySelector(`.cell:nth-child(${i + 1}) .hex`).textContent = swatchColor(sw);
    });
    return grid;
  },
};

export const Count = {
  name: "Key count (contract = 16)",
  render: () => {
    // Mirrors the build-time parity gate (bin/contrast.mjs checkParity): every
    // auto-discovered theme must carry exactly the 16-key semantic color contract.
    // Iterate ALL themes (not just the default) and flag any shortfall with a
    // styled FAIL banner; a clean run shows a PASS banner + a per-theme table.
    const rows = THEMES.map((t) => {
      const n = Object.keys(t.semantic?.color || {}).length;
      return { name: t.name, n, ok: n === 16 };
    });
    const anyFail = rows.some((r) => !r.ok);
    const wrap = document.createElement("div");
    wrap.className = "contract";
    const banner = document.createElement("div");
    banner.className = "contract-banner" + (anyFail ? " fail" : " ok");
    banner.textContent = anyFail
      ? `FAIL — ${rows.filter((r) => !r.ok).length} theme(s) off the 16-key contract`
      : `PASS — all ${rows.length} theme(s) carry 16 semantic color keys`;
    const table = document.createElement("div");
    table.className = "contract-table";
    for (const r of rows) {
      const cell = document.createElement("div");
      cell.className = "contract-row" + (r.ok ? "" : " fail");
      // textContent, not innerHTML: theme names come from repo JSON (no markup),
      // but keep the contract table free of any HTML-injection surface.
      const k = document.createElement("span");
      k.className = "k";
      k.textContent = r.name;
      const v = document.createElement("span");
      v.className = "v";
      v.textContent = `${r.n}${r.ok ? "" : " ✗"}`;
      cell.append(k, v);
      table.append(cell);
    }
    wrap.append(banner, table);
    return wrap;
  },
};
