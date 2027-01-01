import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";

/**
 * The Omera website shares the application's token layer: every colour comes
 * through --om-* custom properties, the token file is a verbatim copy of the
 * application's src/design-tokens/tokens.css, and nothing is fetched from a
 * CDN. These assertions guard those properties on every deploy.
 */

const root = path.resolve(import.meta.dirname, "..");
const read = (file) => fs.readFileSync(path.join(root, file), "utf-8");

const SITE = "https://omera.cuevell.com/";

test("the stylesheet holds no colour literal and consumes tokens only", () => {
  const siteCss = read("assets/site.css");
  assert.doesNotMatch(siteCss, /#[0-9A-Fa-f]{3,8}\b/, "site.css contains a hex colour");
  assert.doesNotMatch(siteCss, /\b(?:rgb|hsl)a?\(/, "site.css contains a functional colour");
  assert.doesNotMatch(
    siteCss,
    /:\s*(?:white|black|red|green|blue|gray|grey|silver|maroon|navy|teal|olive|purple|fuchsia|lime|aqua|yellow|orange)\b/i,
    "site.css names a CSS colour",
  );
  assert.match(siteCss, /var\(--om-[a-z0-9-]+\)/, "site.css does not consume tokens");
});

test("fonts are self-hosted and the token stylesheet is linked", () => {
  const index = read("index.html");
  assert.doesNotMatch(index, /fonts\.googleapis\.com|fonts\.gstatic\.com|cdn\.jsdelivr\.net|unpkg\.com|cdnjs/);
  assert.doesNotMatch(read("privacy.html"), /fonts\.googleapis\.com|cdn\.jsdelivr\.net/);
  const siteCss = read("assets/site.css");
  assert.match(siteCss, /@font-face[\s\S]*url\("\.\/fonts\/inter-var\.woff2"\)/);
  assert.match(siteCss, /@font-face[\s\S]*url\("\.\/fonts\/jetbrains-mono-var\.woff2"\)/);
  assert.match(index, /href="assets\/tokens\.css"/);
  assert.match(index, /href="assets\/site\.css"/);
});

test("every referenced local asset exists", () => {
  for (const page of ["index.html", "privacy.html"]) {
    const html = read(page);
    const references = [...html.matchAll(/(?:src|href)="((?!https?:|#|mailto:)[^"]+)"/g)].map((m) => m[1]);
    for (const reference of references) {
      const target = path.resolve(path.dirname(path.join(root, page)), reference);
      assert.ok(fs.existsSync(target), `${page} references a missing file: ${reference}`);
    }
  }
});

test("the identity's logo artwork is used and retired icons are gone", () => {
  const index = read("index.html");
  assert.match(index, /assets\/logos\/omera-primary-on-dark\.svg/);
  assert.match(index, /assets\/logos\/omera-wordmark-on-dark\.svg/);
  for (const retired of ["app-icon.svg", "app-icon.png", "logo.png"]) {
    assert.doesNotMatch(index, new RegExp(retired.replace(".", "\\.")), `site still references ${retired}`);
  }
  assert.ok(!fs.existsSync(path.join(root, "app-icon.svg")), "the retired icon is still published");
});

test("the site carries all seven locales", () => {
  const index = read("index.html");
  for (const locale of ["en", "zh-CN", "zh-TW", "ja", "de", "fr", "es"]) {
    const key = locale.includes("-") ? `"${locale}"` : `"?${locale}"?`;
    assert.match(index, new RegExp(`^\\s*${key}:\\s*\\{`, "m"), `missing locale ${locale}`);
  }
});

test("the site asks no third party for anything", () => {
  const index = read("index.html");
  const external = [...index.matchAll(/https?:\/\/([^/"']+)/g)].map((m) => m[1]);
  const permitted = new Set([
    "github.com",
    "api.github.com",
    "img.shields.io",
    "omera.cuevell.com",
    "schema.org",
    "www.apache.org",
  ]);
  for (const host of external) {
    assert.ok(permitted.has(host), `index.html contacts an unlisted host: ${host}`);
  }
});

test("canonical, Open Graph and JSON-LD URLs point at the live origin", () => {
  const index = read("index.html");
  assert.match(index, new RegExp(`<link rel="canonical" href="${SITE.replace(/\//g, "\\/")}"`));
  assert.match(index, new RegExp(`property="og:url" content="${SITE.replace(/\//g, "\\/")}"`));
  assert.match(index, new RegExp(`"url": "${SITE.replace(/\//g, "\\/")}"`));
  assert.doesNotMatch(index, /berryuiki\.github\.io/);
});

test("the hero shows the specimen, not the raster capture", () => {
  const page = read("index.html");
  assert.match(page, /assets\/shots\/studio-dark\.svg/, "the hero no longer points at the specimen");
  assert.match(page, /class="shot is-specimen"/, "the hero figure does not drop its own frame");
  assert.doesNotMatch(page, /assets\/shots\/studio-dark\.png/, "the hero loads the old capture");
});

test("specimens match the application's README specimens byte for byte", () => {
  // The application repository (BerryUIKI/Omera) holds the same files under
  // docs/screenshots/; a drift check there is not possible from here, so the
  // files are pinned by hash. Update the hash when the specimen is rebuilt.
  const expected = {
    "assets/shots/studio-dark.svg": "e59ae7c0ab71ff29f7cd3232be74df3d471e387a",
    "assets/shots/models-dark.svg": "1d0d59e9b3d9c9b6577734f62f77836042bcda06",
  };
  for (const [file, sha1] of Object.entries(expected)) {
    const bytes = fs.readFileSync(path.join(root, file));
    const hex = createHash("sha1").update(bytes).digest("hex");
    assert.equal(hex, sha1, `${file} drifted from the application specimen; rebuild and recopy`);
  }
});
