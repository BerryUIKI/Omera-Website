#!/usr/bin/env node
/**
 * Render the site's link card.
 *
 * The Omera Brand Identity 1.0 campaign composition: deep jade (900) ground,
 * the F1 facet in its campaign treatment (Jade 300 on Jade 900) and the
 * reverse wordmark, with the product sentence in Manrope. An Open Graph card
 * is a 1200 × 630 PNG, never an SVG and never a raw application screenshot.
 *
 *   node scripts/generate-og-card.mjs
 *
 * Writes assets/og/omera-link-card.png. Set CHROME_PATH to override the
 * browser. Nothing here is hand-drawn: the HTML imports the committed token
 * file, the self-hosted WOFF2 fonts and the committed logo artwork, so the
 * card cannot drift from the site.
 */
import { spawn } from "node:child_process";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";

const WIDTH = 1200;
const HEIGHT = 630;
const OUT_FILE = resolve("assets/og/omera-link-card.png");
const CACHE_DIR = resolve(".cache");
const HTML_FILE = join(CACHE_DIR, "omera-og-card.html");
const PROFILE = join(CACHE_DIR, "omera-og-profile");
const PORT = Number(process.env.CDP_PORT ?? 9335);

const CHROME_CANDIDATES = [
  process.env.CHROME_PATH,
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/Applications/Chromium.app/Contents/MacOS/Chromium",
  "/usr/bin/google-chrome",
  "/usr/bin/chromium",
  "/usr/bin/chromium-browser",
  "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
];

function chromeBinary() {
  const found = CHROME_CANDIDATES.find((candidate) => candidate && existsSync(candidate));
  if (!found) throw new Error("Chrome not found. Set CHROME_PATH to a Chrome or Chromium binary.");
  return found;
}

const sleep = (ms) => new Promise((done) => setTimeout(done, ms));

/** The card document. The token file is inlined verbatim so the card reads
 *  exactly the roles the site reads, and cannot drift. */
function cardHtml({ tokens, wordmarkUrl, facetUrl, fontDirUrl }) {
  return `<!DOCTYPE html>
<html lang="en" data-omera-theme="dark">
<head>
<meta charset="UTF-8" />
<style>
${tokens}
</style>
<style>
  @font-face {
    font-family: "Manrope";
    src: url("${fontDirUrl}/manrope-var.woff2") format("woff2");
    font-weight: 200 800;
    font-style: normal;
  }
  @font-face {
    font-family: "Geist";
    src: url("${fontDirUrl}/geist-var.woff2") format("woff2");
    font-weight: 100 900;
    font-style: normal;
  }
  @font-face {
    font-family: "Geist Mono";
    src: url("${fontDirUrl}/geist-mono-var.woff2") format("woff2");
    font-weight: 100 900;
    font-style: normal;
  }
  * { box-sizing: border-box; }
  html, body { margin: 0; width: ${WIDTH}px; height: ${HEIGHT}px; }
  body {
    position: relative;
    overflow: hidden;
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    padding: 64px 80px 56px;
    /* Brand Identity 1.0 campaign ground: Jade 900. */
    background: var(--omera-jade-900);
    color: var(--omera-brand-white);
    font-family: var(--om-font-sans);
    -webkit-font-smoothing: antialiased;
  }
  /* Campaign treatment: the F1 facet in Jade 300, cropped as supporting artwork.
     The mark stays whole and inside the middle 80% of the card. */
  .facet {
    position: absolute;
    right: -40px;
    top: 96px;
    width: 520px;
    height: auto;
    flex: none;
  }
  .lockup { display: block; height: 44px; width: auto; flex: none; position: relative; }
  .spacer { flex: 1 1 auto; }
  h1 {
    position: relative;
    margin: 0 0 40px;
    max-width: 15ch;
    font-family: var(--om-font-display);
    font-size: var(--om-fs-display-lg);
    line-height: var(--om-lh-display-lg);
    font-weight: var(--om-fw-display-lg);
    letter-spacing: var(--om-tracking-display-lg);
    color: var(--omera-brand-white);
  }
  .foot {
    position: relative;
    display: flex;
    align-self: stretch;
    align-items: baseline;
    justify-content: space-between;
    gap: 32px;
    padding-top: 20px;
    border-top: 1px solid var(--omera-jade-700);
  }
  .facts, .domain {
    font-family: var(--om-font-mono);
    font-size: var(--om-fs-data-sm);
    line-height: var(--om-lh-data-sm);
    font-weight: var(--om-fw-data-sm);
    letter-spacing: var(--om-tracking-data-sm);
    color: var(--omera-jade-300);
  }
  .facts { text-transform: uppercase; }
</style>
</head>
<body>
  <img class="facet" src="${facetUrl}" alt="" />
  <img class="lockup" src="${wordmarkUrl}" alt="Omera" />
  <div class="spacer"></div>
  <h1>Build on what you create.</h1>
  <div class="foot">
    <span class="facts">Windows &middot; macOS &middot; Linux</span>
    <span class="domain">omera.cuevell.com</span>
  </div>
</body>
</html>`;
}

async function fetchJson(path) {
  const response = await fetch(`http://127.0.0.1:${PORT}${path}`);
  if (!response.ok) throw new Error(`${path} -> ${response.status}`);
  return response.json();
}

function connect(wsUrl) {
  const socket = new WebSocket(wsUrl);
  const pending = new Map();
  let nextId = 0;
  socket.addEventListener("message", (message) => {
    const payload = JSON.parse(message.data);
    if (payload.id === undefined) return;
    const entry = pending.get(payload.id);
    if (!entry) return;
    pending.delete(payload.id);
    if (payload.error) entry.reject(new Error(payload.error.message));
    else entry.resolve(payload.result);
  });
  return new Promise((ready, fail) => {
    socket.addEventListener("open", () =>
      ready({
        send(method, params = {}) {
          const id = ++nextId;
          socket.send(JSON.stringify({ id, method, params }));
          return new Promise((res, rej) => pending.set(id, { resolve: res, reject: rej }));
        },
        close() { socket.close(); },
      }),
    );
    socket.addEventListener("error", () => fail(new Error(`Could not open ${wsUrl}`)));
  });
}

async function main() {
  await mkdir(CACHE_DIR, { recursive: true });
  await mkdir(resolve("assets/og"), { recursive: true });
  await rm(PROFILE, { recursive: true, force: true });

  const fonts = pathToFileURL(resolve("assets/fonts")).href;
  const wordmark = pathToFileURL(resolve("assets/logos/omera-wordmark-reverse.svg")).href;
  const facet = pathToFileURL(resolve("assets/logos/omera-symbol-night.svg")).href;
  // A missing token file is a build error, not an unstyled card.
  const tokens = await readFile(resolve("assets/tokens.css"), "utf-8");
  const html = cardHtml({ tokens, wordmarkUrl: wordmark, facetUrl: facet, fontDirUrl: fonts });
  await writeFile(HTML_FILE, html);

  const chrome = spawn(
    chromeBinary(),
    [
      "--headless=new",
      `--remote-debugging-port=${PORT}`,
      `--user-data-dir=${PROFILE}`,
      "--hide-scrollbars",
      "--force-color-profile=srgb",
      "--allow-file-access-from-files",
      "--no-first-run",
      "--no-default-browser-check",
      "about:blank",
    ],
    { stdio: "ignore" },
  );

  try {
    let pageTarget;
    for (let attempt = 0; attempt < 80 && !pageTarget; attempt += 1) {
      await sleep(250);
      try {
        const targets = await fetchJson("/json/list");
        pageTarget = targets.find((target) => target.type === "page");
      } catch {
        /* browser still starting */
      }
    }
    if (!pageTarget) throw new Error("Chrome did not expose a page target.");

    const client = await connect(pageTarget.webSocketDebuggerUrl);
    await client.send("Page.enable");
    await client.send("Emulation.setDeviceMetricsOverride", {
      width: WIDTH,
      height: HEIGHT,
      deviceScaleFactor: 1,
      mobile: false,
    });
    await client.send("Page.navigate", { url: pathToFileURL(HTML_FILE).href });
    // Fonts load off disk; 1.2 s is the same allowance the site capture uses.
    await sleep(1500);

    const { data } = await client.send("Page.captureScreenshot", {
      format: "png",
      captureBeyondViewport: false,
      fromSurface: true,
    });
    await writeFile(OUT_FILE, Buffer.from(data, "base64"));
    client.close();
    process.stdout.write(`wrote ${OUT_FILE}\n`);
  } finally {
    chrome.kill("SIGTERM");
  }
}

main().catch((error) => {
  process.stderr.write(`${error.message}\n`);
  process.exitCode = 1;
});
