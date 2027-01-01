import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";

/**
 * The Omera website is built on Omera Brand Identity 1.0: every colour comes
 * through --om-* / --omera-* custom properties from assets/tokens.css, the
 * type scale and role names come from the identity handoff, fonts are
 * self-hosted WOFF2, and nothing is fetched from a CDN. These assertions
 * guard those properties on every deploy.
 */

const root = path.resolve(import.meta.dirname, "..");
const read = (file) => fs.readFileSync(path.join(root, file), "utf-8");

const SITE = "https://omera.cuevell.com/";

const LOCALES = ["en", "zh-CN", "zh-TW", "ja", "de", "fr", "es"];

/** Parse the inline STRINGS map from a page so key parity can be checked. */
function parseStrings(html) {
  const match = html.match(/const STRINGS = (\{[\s\S]*?\n    \});/);
  assert.ok(match, "the page carries an inline STRINGS map");
  // The map is a plain object literal; evaluate it in isolation.
  return Function(`"use strict"; return (${match[1]});`)();
}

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

test("the token file carries Brand Identity 1.0 roles, type and both themes", () => {
  const tokens = read("assets/tokens.css");
  // Semantic roles from tokens/colors.css, light and dark.
  for (const role of [
    "--omera-canvas",
    "--omera-surface",
    "--omera-text",
    "--omera-secondary",
    "--omera-divider",
    "--omera-boundary",
    "--omera-primary",
    "--omera-on-primary",
    "--omera-accent",
    "--omera-on-accent",
    "--omera-focus",
    "--omera-selected",
    "--omera-selected-edge",
  ]) {
    assert.match(tokens, new RegExp(`${role}:`), `missing brand role ${role}`);
  }
  assert.match(tokens, /\[data-omera-theme="dark"\]\s*\{/);
  assert.match(tokens, /\[data-omera-theme="light"\]/);
  // Type roles from tokens/type.csv.
  for (const role of ["--om-fs-display-lg", "--om-fs-heading-1", "--om-fs-body-md", "--om-fs-data-sm"]) {
    assert.match(tokens, new RegExp(`${role}:`), `missing type role ${role}`);
  }
  assert.match(tokens, /--om-font-display:\s*"Manrope"/);
  assert.match(tokens, /--om-font-sans:\s*"Geist"/);
  assert.match(tokens, /--om-font-mono:\s*"Geist Mono"/);
  // Desktop metrics from ui/desktop.json.
  assert.match(tokens, /--om-control:\s*34px/);
  assert.match(tokens, /--om-focus-offset:\s*3px/);
});

test("fonts are self-hosted and the token stylesheet is linked", () => {
  const index = read("index.html");
  assert.doesNotMatch(index, /fonts\.googleapis\.com|fonts\.gstatic\.com|cdn\.jsdelivr\.net|unpkg\.com|cdnjs/);
  assert.doesNotMatch(read("privacy.html"), /fonts\.googleapis\.com|cdn\.jsdelivr\.net/);
  const siteCss = read("assets/site.css");
  assert.match(siteCss, /@font-face[\s\S]*url\("\.\/fonts\/manrope-var\.woff2"\)/);
  assert.match(siteCss, /@font-face[\s\S]*url\("\.\/fonts\/geist-var\.woff2"\)/);
  assert.match(siteCss, /@font-face[\s\S]*url\("\.\/fonts\/geist-mono-var\.woff2"\)/);
  assert.match(index, /href="assets\/tokens\.css"/);
  assert.match(index, /href="assets\/site\.css"/);
  for (const font of ["manrope-var.woff2", "geist-var.woff2", "geist-mono-var.woff2"]) {
    assert.ok(fs.existsSync(path.join(root, "assets/fonts", font)), `missing self-hosted font ${font}`);
  }
  for (const notice of ["MANROPE-OFL.txt", "GEIST-OFL.txt", "GEIST-MONO-OFL.txt"]) {
    assert.ok(fs.existsSync(path.join(root, "licences", notice)), `missing font licence ${notice}`);
  }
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
  assert.match(index, /assets\/logos\/omera-wordmark\.svg/, "header ink wordmark");
  assert.match(index, /assets\/logos\/omera-wordmark-reverse\.svg/, "header reverse wordmark");
  assert.match(index, /assets\/logos\/omera-credit\.svg/, "footer ink credit");
  assert.match(index, /assets\/logos\/omera-credit-reverse\.svg/, "footer reverse credit");
  for (const retired of [
    "omera-primary-on-dark.svg",
    "omera-wordmark-on-dark.svg",
    "omera-app-icon.svg",
    "omera-mark-compact.svg",
    "omera-mark-mono.svg",
    "omera-mark.svg",
  ]) {
    assert.doesNotMatch(index, new RegExp(retired.replace(".", "\\.")), `site still references ${retired}`);
    assert.ok(!fs.existsSync(path.join(root, "assets/logos", retired)), `retired logo ${retired} is still published`);
  }
  assert.ok(!fs.existsSync(path.join(root, "app-icon.svg")), "the retired icon is still published");
});

test("the site carries all seven locales with identical key sets", () => {
  const strings = parseStrings(read("index.html"));
  assert.deepEqual(Object.keys(strings).sort(), [...LOCALES].sort());
  const english = Object.keys(strings.en).sort();
  for (const locale of LOCALES) {
    const keys = Object.keys(strings[locale]).sort();
    assert.deepEqual(keys, english, `locale ${locale} drifted from en`);
    for (const key of keys) {
      assert.ok(String(strings[locale][key]).trim().length > 0, `${locale}.${key} is empty`);
    }
  }
  const index = read("index.html");
  const used = new Set([...index.matchAll(/data-i18n="([^"]+)"/g)].map((m) => m[1]));
  for (const key of used) {
    assert.ok(strings.en[key], `data-i18n key ${key} has no English string`);
  }
});

test("the privacy page chrome carries all seven locales", () => {
  const strings = parseStrings(read("privacy.html"));
  assert.deepEqual(Object.keys(strings).sort(), [...LOCALES].sort());
  const english = Object.keys(strings.en).sort();
  for (const locale of LOCALES) {
    assert.deepEqual(Object.keys(strings[locale]).sort(), english, `privacy locale ${locale} drifted`);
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

test("the hero shows both appearance stills from the new identity", () => {
  const page = read("index.html");
  assert.match(page, /assets\/shots\/studio-light\.webp/, "light studio still");
  assert.match(page, /assets\/shots\/studio-dark\.webp/, "dark studio still");
  assert.match(page, /class="shot" id="studio"/);
  assert.doesNotMatch(page, /assets\/shots\/studio-dark\.svg/, "the old specimen is still referenced");
  assert.doesNotMatch(page, /assets\/shots\/studio-dark\.png/, "the old capture is still referenced");
});

test("studio stills are the approved Jade light and dark proofs", () => {
  // Copies of Omera-Brand-Identity/ui/proofs/01.webp (Jade light) and
  // 02.webp (Jade dark). Update the hashes when the proofs are regenerated.
  const expected = {
    "assets/shots/studio-light.webp": "778ffd530f759ac00f455d1fe4c916595e1aaedf",
    "assets/shots/studio-dark.webp": "bbdee3d64f9879c88160d4c461552331cf251203",
  };
  for (const [file, sha1] of Object.entries(expected)) {
    const bytes = fs.readFileSync(path.join(root, file));
    const hex = createHash("sha1").update(bytes).digest("hex");
    assert.equal(hex, sha1, `${file} drifted from the brand proof; recopy and update the pin`);
  }
});

test("light and dark appearance is resolved before paint and toggled by the header", () => {
  for (const page of ["index.html", "privacy.html"]) {
    const html = read(page);
    assert.match(html, /data-omera-theme="light"/, `${page} has no default theme scope`);
    assert.match(html, /localStorage\.getItem\("omera_site_theme"\)/, `${page} does not restore the saved theme`);
    assert.match(html, /id="themeButton"/, `${page} has no theme toggle`);
    assert.match(html, /theme-color/, `${page} has no theme-color meta`);
  }
});

test("the privacy page is current and fixed", () => {
  const privacy = read("privacy.html");
  const prose = privacy.match(/data-i18n="s3\.p1">([^<]*)</)?.[1] ?? "";
  assert.ok(prose.length > 40, "the section 2 prose is present");
  assert.doesNotMatch(prose, /\boder\b/, "the German typo slipped back into the English prose");
  assert.match(privacy, /Applies to 1\.2\.0/);
  assert.match(privacy, /omera-cli/, "privacy page does not mention the CLI/MCP");
});
