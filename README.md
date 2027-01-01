# Omera Website

The public website for [Omera](https://github.com/BerryUIKI/Omera) — a local
asset manager and prompt studio for AI-generated images. Served from our own
edge server at **https://omera.cuevell.com/**.

The site is plain HTML, CSS and a little vanilla JavaScript. There is no build
step: the repository root is the published site.

## Layout

```
index.html            the landing page (seven locales, client-side language switch)
privacy.html          the privacy page
assets/
  tokens.css          verbatim copy of the application's src/design-tokens/tokens.css
  site.css            every rule, expressed through --om-* tokens only
  fonts/              self-hosted Inter and JetBrains Mono (WOFF2)
  logos/              identity artwork
  shots/              application specimens (same files as the application README)
  og/                 the 1200 × 630 link card
licences/             font licences (OFL)
deploy/               server-side release receiver (installed on the edge, not served)
scripts/              optional asset tooling
tests/                site checks run by the deploy workflow
.github/workflows/    deploy workflow
```

## Editing

Change the files and open a PR. `index.html` carries all seven locales
(`en`, `zh-CN`, `zh-TW`, `ja`, `de`, `fr`, `es`) inline in its `STRINGS` map;
every visible string needs all seven.

Rules the tests enforce (see `tests/site.test.mjs`):

- `assets/site.css` uses no colour literal — only `var(--om-*)` from
  `assets/tokens.css`. To restyle, change the token, not the rule.
- Fonts are self-hosted WOFF2. No CDN, no third-party requests; the page must
  keep working offline.
- Canonical, Open Graph and JSON-LD URLs point at `https://omera.cuevell.com/`.
- `assets/shots/studio-dark.svg` and `models-dark.svg` are byte-identical copies
  of the application's `docs/screenshots/studio_dark.svg` / `models_dark.svg`
  (regenerate there with `node scripts/build-readme-specimen.mjs`, then copy).
  The test pins their hashes; update the pin when the specimen is rebuilt.
- `assets/tokens.css` must stay a verbatim copy of the application's
  `src/design-tokens/tokens.css`; copy it over after the application changes it.

Run the checks locally:

```bash
node --test tests/*.test.mjs
```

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
commits keep their original messages and dates.
