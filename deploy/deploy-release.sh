#!/usr/bin/env bash
# Receives one website release from the deploy workflow and activates it.
#
# Run as the omera-deploy user through a forced SSH command (see authorized_keys):
#   ssh omera-deploy@host deploy <release-id>
# with the release files streamed in on stdin as a gzip'd tar of the site root.
#
# The release lands in /var/www/omera-web/releases/<release-id>/, is sanity
# checked, then the `current` symlink is swapped atomically. The five most
# recent releases are kept; older ones are removed.
set -euo pipefail

ROOT=/var/www/omera-web
release="${1:-}"
case "$release" in
  [0-9]*T[0-9]*Z) ;;
  *) echo "usage: deploy <YYYYMMDDTHHMMSSZ>" >&2; exit 2;;
esac

staging="$ROOT/releases/$release"
[ -e "$staging" ] && { echo "release $release already exists" >&2; exit 1; }
mkdir -p "$staging"
trap 'rm -rf "$staging"' EXIT

tar -xzf - -C "$staging" --no-same-owner --no-same-permissions

# A broken upload must never become current: the index and its assets must be there.
[ -s "$staging/index.html" ] || { echo "upload lacks index.html" >&2; exit 1; }
[ -s "$staging/privacy.html" ] || { echo "upload lacks privacy.html" >&2; exit 1; }
[ -s "$staging/assets/site.css" ] || { echo "upload lacks assets/site.css" >&2; exit 1; }
grep -q 'https://omera.cuevell.com/' "$staging/index.html" || { echo "index.html lacks the canonical URL" >&2; exit 1; }

# AppleDouble/resource-fork and desktop junk must not be published.
find "$staging" \( -name '._*' -o -name '.DS_Store' \) -type f -delete
chmod -R u+rwX,go+rX,go-w "$staging"

ln -sfn "$staging" "$ROOT/current.next"
mv -Tf "$ROOT/current.next" "$ROOT/current"
trap - EXIT

# Keep the five latest releases.
cd "$ROOT/releases"
ls -1t | tail -n +6 | xargs -r rm -rf

echo "deployed $release -> $ROOT/current"
