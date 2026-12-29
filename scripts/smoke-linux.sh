#!/usr/bin/env sh
# The Linux build serving the site as deploy.sh sends it, with the examples beside it, in Docker: each page answers,
# and every script a page names (its islands) loads.
#
#   SLUURP=../sluurp/host/dist/sluurp.exe SLUURP_BIN=../sluurp/dist/linux/sluurp sh scripts/smoke-linux.sh
set -eu
cd "$(dirname "$0")/.."
bin=${SLUURP_BIN:?SLUURP_BIN is the Linux build}
examples=${SLUURP_EXAMPLES:-../sluurp-examples}
command -v docker >/dev/null 2>&1 || PATH="$PATH:${LOCALAPPDATA:-}/Programs/DockerDesktop/resources/bin:/c/Program Files/Docker/Docker/resources/bin"
"${SLUURP:-sluurp}" build --public . --target linux-x64
cp "$(ls -t dist/*.tar.gz | head -1)" /tmp/sluurp-website.tar.gz
git -C "$examples" archive --format=tar.gz --prefix=examples/ -o /tmp/sluurp-examples.tar.gz HEAD todos/app sheet react-bits/app
host() { cygpath -w "$1" 2>/dev/null || echo "$1"; }
bindir=$(host "$(cd "$(dirname "$bin")" && pwd)")
site=$(host /tmp/sluurp-website.tar.gz)
ex=$(host /tmp/sluurp-examples.tar.gz)
export MSYS_NO_PATHCONV=1
docker run --rm -i -v "$bindir":/bin-dir -v "$site":/site.tgz -v "$ex":/examples.tgz debian:bookworm-slim sh -c '
  set -e
  apt-get update -qq >/dev/null && apt-get install -qq -y curl >/dev/null 2>&1
  mkdir -p /work/website && cd /work && tar xzf /site.tgz -C website && tar xzf /examples.tgz
  cp /bin-dir/sluurp /usr/local/bin/sluurp && chmod +x /usr/local/bin/sluurp
  sluurp --dir /work/data serve --public website --public todos=examples/todos/app --public sheet=examples/sheet/app --public react-bits=examples/react-bits/app --addr 127.0.0.1:8095 --no-hot-reload > /work/log 2>&1 &
  for i in $(seq 1 120); do curl -fs http://127.0.0.1:8095/api/health >/dev/null 2>&1 && break; sleep 1; done
  bad=0
  for page in / /docs /pricing /plugins /todos/ /sheet/ /react-bits/; do
    code=$(curl -s -o /work/page -w "%{http_code}" "http://127.0.0.1:8095$page")
    echo "$code $page"
    [ "$code" = 200 ] || bad=1
    for src in $(grep -oE "(src|href)=\"[^\"]+\.(js|mjs|css)[^\"]*\"" /work/page | sed -E "s/^(src|href)=\"//; s/\"$//" | sort -u); do
      case "$src" in http*) continue ;; /*) url="$src" ;; *) url="${page%/}/$src" ;; esac
      c=$(curl -s -o /dev/null -w "%{http_code}" "http://127.0.0.1:8095$url")
      [ "$c" = 200 ] || { echo "   $c $url"; bad=1; }
    done
  done
  grep -E "ERROR|not loaded|not bundled|could not" /work/log | cut -c1-300 || true
  if [ $bad = 1 ]; then for p in / /_islands/docs-shell.js /todos/; do echo "== $p"; curl -s "http://127.0.0.1:8095$p" | head -c 600; echo; done; echo "== log"; grep -vE " INFO " /work/log | tail -30 | cut -c1-400; fi
  exit $bad
'
