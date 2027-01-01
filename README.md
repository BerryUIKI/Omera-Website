# Omera Website

The public website for [Omera](https://github.com/BerryUIKI/Omera) — a local
asset manager and prompt studio for AI-generated images. Served from our own
edge server at **https://omera.cuevell.com/**.

The site is plain HTML, CSS and a little vanilla JavaScript. There is no build
step: the repository root is the published site.

The look follows **Omera Brand Identity 1.0** (the brand repository's
`tokens/colors.css`, `tokens/type.csv`, `ui/desktop.json` and artwork): the
Jade palette, Manrope display / Geist text / Geist Mono data, the F1 facet and
the W6 wordmark, and a light/dark pair scoped with `data-omera-theme`.

## Layout

```
index.html            the landing page (seven locales, client-side language switch)
privacy.html          the privacy page (English prose, localized chrome)
assets/
  tokens.css          brand roles, type, space, radius, metrics and motion (the only colour literals)
  site.css            every rule, expressed through --om-* tokens only
  fonts/              self-hosted Manrope, Geist and Geist Mono (WOFF2, variable)
  logos/              Brand Identity 1.0 artwork: wordmark, credit lockup, F1 facets, icon
  shots/              studio stills: studio-light.webp and studio-dark.webp (Jade proofs)
  og/                 the 1200 × 630 link card
  favicon-16.png      16 px icon rendered from assets/logos/omera-icon.svg
  favicon-32.png      32 px icon rendered from assets/logos/omera-icon.svg
licences/             font licences (SIL OFL) for Manrope, Geist and Geist Mono
deploy/               server-side release receiver (installed on the edge, not served)
scripts/              optional asset tooling (OG link card)
tests/                site checks run by the deploy workflow
.github/workflows/    deploy workflow
```

## Editing

Change the files and open a PR. `index.html` carries all seven locales
(`en`, `zh-CN`, `zh-TW`, `ja`, `de`, `fr`, `es`) inline in its `STRINGS` map;
every visible string needs all seven. `privacy.html` carries its own chrome
strings for the same seven locales; the legal prose stays English.

Rules the tests enforce (see `tests/site.test.mjs`):

- `assets/site.css` uses no colour literal — only `var(--om-*)` from
  `assets/tokens.css`. To restyle, change the token, not the rule.
- `assets/tokens.css` is derived from Omera Brand Identity 1.0: the 26
  `--omera-*` roles in light (default) and `[data-omera-theme="dark"]`, the
  type scale from `tokens/type.csv`, the desktop metrics from
  `ui/desktop.json`, and `--om-*` aliases the stylesheet consumes. It is the
  only file on the origin allowed a colour literal. When the identity changes,
  update the tokens here and re-check the aliases.
- Fonts are self-hosted WOFF2. No CDN, no third-party requests; the page must
  keep working offline. Each family ships with its OFL notice under `licences/`.
- Canonical, Open Graph and JSON-LD URLs point at `https://omera.cuevell.com/`.
- The header and footer show the identity's wordmark and credit artwork per
  appearance: `omera-wordmark.svg` / `omera-wordmark-reverse.svg` and
  `omera-credit.svg` / `omera-credit-reverse.svg`. Retired logos
  (`omera-primary-on-dark.svg`, `omera-wordmark-on-dark.svg`,
  `omera-app-icon.svg`, `omera-mark-*.svg`) are gone; do not bring them back.
- `assets/shots/studio-light.webp` and `studio-dark.webp` are byte-identical
  copies of the brand repository's `ui/proofs/01.webp` (Jade light) and
  `02.webp` (Jade dark). The test pins their SHA-1; update the pin when the
  proofs are regenerated.
- Appearance is resolved before first paint from `localStorage`
  (`omera_site_theme`) or `prefers-color-scheme`, toggled by the header
  button, and applied to both pages. Theme-dependent artwork pairs use
  `.theme-light` / `.theme-dark`, and exactly one is shown.
- The download buttons read the latest GitHub release at load; static version
  strings in the markup track the current release (v1.2.0) and are refreshed
  by the same request. `omera-cli` archives are matched by
  `omera-cli-<version>-<platform>.zip`.

Run the checks locally:

```bash
node --test tests/*.test.mjs
```

## Link card

`scripts/generate-og-card.mjs` renders `assets/og/omera-link-card.png`
(1200 × 630) from the committed tokens, fonts and logo artwork using headless
Chrome over CDP. Re-run it after changing tokens or artwork:

```bash
node scripts/generate-og-card.mjs
```

Set `CHROME_PATH` to point at a Chrome or Chromium binary if it is not in the
default location.

## Deployment

Push to `main`. `.github/workflows/deploy.yml` runs the checks and, on success,
streams the site to the edge server as a gzip'd tar over a restricted SSH key:

```
omera-deploy@43.110.49.17 deploy <UTC timestamp>
```

The forced command `/usr/local/bin/omera-website-deploy-gateway` accepts only
`deploy <YYYYMMDDTHHMMSSZ>`, extracts the upload into
`/var/www/omera-web/releases/<timestamp>/`, sanity-checks `index.html`, removes
AppleDouble junk, atomically swaps the `current` symlink and keeps the five
latest releases. nginx (`/etc/nginx/conf.d/omera-site.conf`) serves
`/var/www/omera-web/current` for `omera.cuevell.com`; the certificate is a
Let's Encrypt cert renewed by the edge's certbot cron.

Secrets on the repository: `OMERA_DEPLOY_SSH_KEY` (private key),
`OMERA_DEPLOY_HOST` (`43.110.49.17`), `OMERA_DEPLOY_PORT` (`22`).

The edge host is owned by the `Server-Ops-Private` operations repo; the
server-side receiver source is `deploy/deploy-release.sh` in this repository.

## Provenance

The history of this repository is the `site/` subtree of `BerryUIKI/Omera`,
split out on 2027-01-02 when the website moved off GitHub Pages. Earlier
commits keep their original messages and dates. The Brand Identity 1.0 refresh
(fonts, logos, licences, tokens and the Jade studio stills) came from
`BerryUIKI/Omera-Brand-Identity`.
