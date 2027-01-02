// Regenerate evidence/storybook/ PNGs from the built storybook-static via Chrome
// headless + iframe.html. Tokens are captured per theme (?theme=<name>); cards &
// ramps are captured on the default theme. Run after `npm run build-storybook`.
import { execFileSync, spawn } from "node:child_process";
import { mkdirSync, existsSync, rmSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { setTimeout as sleep } from "node:timers/promises";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const staticDir = path.join(root, "storybook-static");
const outDir = path.join(root, "evidence", "storybook");
const chrome = process.env.DS_CHROME || "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";

const THEMES = ["woodshed-green", "rust", "brass", "saxymofo"];
// id → output filename. Cards + ramps on default theme; tokens per theme.
const captures = [
  { id: "components-cards--side-by-side", file: "cards.png", theme: "woodshed-green" },
  { id: "scales-ramps--all", file: "ramps.png", theme: "woodshed-green" },
  ...THEMES.map((t) => ({ id: "tokens-palette--palette", file: `tokens-${t}.png`, theme: t })),
  // edge-state stories (§5): captured on the default theme so a reviewer can see
  // disabled / long-text without running the dev server.
  { id: "components-buttons--disabled", file: "buttons-disabled.png", theme: "woodshed-green" },
  { id: "components-buttons--long-text", file: "buttons-long-text.png", theme: "woodshed-green" },
];

// --- serve storybook-static over HTTP (file:// fails for iframe assets) ---
const port = 6131;
const server = spawn("python3", ["-m", "http.server", String(port)], {
  cwd: staticDir,
  stdio: ["ignore", "ignore", "ignore"],
  detached: false,
});
await sleep(700); // let it bind

const base = `http://127.0.0.1:${port}/iframe.html`;
mkdirSync(outDir, { recursive: true });

for (const c of captures) {
  const url = `${base}?id=${encodeURIComponent(c.id)}&theme=${encodeURIComponent(c.theme)}`;
  const png = path.join(outDir, c.file);
  try {
    execFileSync(
      chrome,
      [
        "--headless=new",
        "--disable-gpu",
        "--hide-scrollbars",
        "--force-device-scale-factor=2",
        "--window-size=1200,1600",
        `--virtual-time-budget=10000`,
        `--screenshot=${png}`,
        url,
      ],
      { stdio: ["ignore", "pipe", "pipe"], timeout: 60000 }
    );
    console.log(`[shot] ${c.file} (${c.theme}) <- ${c.id}`);
  } catch (e) {
    console.error(`[shot] FAILED ${c.file}: ${e.message}`);
  }
}

server.kill("SIGTERM");
console.log("[showcase] evidence regenerated →", path.relative(root, outDir));
