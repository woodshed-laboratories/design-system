// Tokens / semantic palette — the 16-key color-only surface, resolved live.
import { SEMANTIC, swatchColor } from "./_lib.js";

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
  name: "Key count (should be 16)",
  render: () => `<p class="sb-meta">${SEMANTIC.length} semantic color keys</p>`,
};
