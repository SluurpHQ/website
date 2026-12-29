#!/usr/bin/env sh
# The website to a server that runs Sluurp: the site as committed,
# with the todos and sheet examples it shows at /todos/ and /sheet/ (from ../sluurp-examples, or
# SLUURP_EXAMPLES), and optionally a new binary,
# then a restart. Its data is its own (/srv/sluurp/data-website), served as the system user sluurp-website.
#
#   ./deploy.sh user@server
#   SLUURP_BIN=../sluurp/dist/linux/sluurp ./deploy.sh user@server
#
# The first run also sets the server up: a systemd service, sluurp-website,
# on 127.0.0.1:8095, and a Caddy site for sluurp.org in front of it.
set -eu
host=${1:?usage: ./deploy.sh user@host}
cd "$(dirname "$0")"

examples=${SLUURP_EXAMPLES:-../sluurp-examples}

git -C "$examples" diff --quiet HEAD -- todos/app sheet react-bits/app || echo "note: uncommitted example changes are not deployed"
# The site as `sluurp build` packs it (SLUURP is the local binary): its pages, its packages for the server (Linux) and
# its migrations, tagged by time and commit.
"${SLUURP:-sluurp}" build --public . --target linux-x64
build=$(ls -t dist/*.tar.gz | head -1)
cp "$build" /tmp/sluurp-website.tar.gz
echo "deploying $(basename "$build")"
# The examples built here as committed (their dist/, made from their own packages), as an app's parts are: the
# server has neither their node_modules nor the packages their stylesheets import.
# Built again only when they changed: kept by their commit and the binary that built them.
case "${SLUURP:-sluurp}" in */*) bin=$(realpath "$SLUURP") ;; *) bin=$(command -v "${SLUURP:-sluurp}") ;; esac
key="$(git -C "$examples" log -1 --format=%H -- todos/app sheet react-bits/app) $(stat -c %Y "$bin")"
if [ "$(cat /tmp/sluurp-examples.key 2>/dev/null)" != "$key" ] || [ ! -f /tmp/sluurp-examples.tar.gz ]; then
  rm -rf /tmp/sluurp-examples-src && mkdir -p /tmp/sluurp-examples-src
  git -C "$examples" archive --format=tar HEAD todos/app sheet react-bits/app | tar x -C /tmp/sluurp-examples-src
  for part in todos/app sheet/app react-bits/app; do (cd "/tmp/sluurp-examples-src/$part" && bun install --frozen-lockfile >/dev/null); done
  (cd /tmp/sluurp-examples-src && "$bin" build --public todos=todos/app --public sheet=sheet/app --public react-bits=react-bits/app)
  tar czf /tmp/sluurp-examples.tar.gz --exclude node_modules -C /tmp/sluurp-examples-src --transform 's,^,examples/,' todos/app sheet react-bits/app
  echo "$key" >/tmp/sluurp-examples.key
else
  echo "examples unchanged: built before"
fi
# The plugins' docs (/docs/hawkeye, …), read from SluurpHQ/plugins at each plugin's newest release; the last good
# copy when GitHub is unreachable.
# The Python that runs: on Windows `python3` may be a store stub that does nothing.
PY=python3; [ "$($PY -c 'print(1)' 2>/dev/null)" = 1 ] || PY=python
$PY scripts/plugin_docs.py --tar /tmp/sluurp-plugin-docs.tar.gz
scp -q /tmp/sluurp-website.tar.gz /tmp/sluurp-examples.tar.gz /tmp/sluurp-plugin-docs.tar.gz "$host:/tmp/"
if [ -n "${SLUURP_BIN:-}" ]; then
  scp -q "$SLUURP_BIN" "$host:/tmp/sluurp.new"
fi

ssh "$host" 'set -e
  # The site runs as a system user of its own, its files under /srv/sluurp closed to the other apps, unable to see
  # anyone'"'"'s home; what it serves is unpacked as that user.
  user=sluurp-website
  id "$user" >/dev/null 2>&1 || sudo useradd --system --home-dir /srv/sluurp/home/$user --create-home --shell /usr/sbin/nologin --user-group "$user"
  sudo install -d -o "$USER" -g "$USER" -m 755 /srv/sluurp /srv/sluurp/apps /srv/sluurp/bin
  [ -d /srv/sluurp/data-website ] || sudo install -d -o "$user" -g "$user" -m 750 /srv/sluurp/data-website
  cd /srv/sluurp/apps
  sudo rm -rf website.next && sudo install -d -o "$user" -g "$user" -m 750 website.next website.next/website
  sudo -u "$user" tar xzf /tmp/sluurp-website.tar.gz -C website.next/website
  sudo -u "$user" tar xzf /tmp/sluurp-examples.tar.gz -C website.next
  sudo -u "$user" tar xzf /tmp/sluurp-plugin-docs.tar.gz -C website.next
  if [ -f /tmp/sluurp.new ]; then chmod +x /tmp/sluurp.new && mv /tmp/sluurp.new /srv/sluurp/bin/sluurp; fi
  sudo rm -rf website && sudo mv website.next website

  # The service as this script has it (put in again when it changed: a mount added), and Caddy in front of it, once.
  cat >/tmp/sluurp-website.service <<UNIT
[Unit]
Description=Sluurp website (sluurp.org)
After=network.target

[Service]
User=sluurp-website
Group=sluurp-website
WorkingDirectory=/srv/sluurp/apps/website
ExecStart=/srv/sluurp/bin/sluurp --dir /srv/sluurp/data-website serve --public website --public todos=examples/todos/app --public sheet=examples/sheet/app --public react-bits=examples/react-bits/app --addr 127.0.0.1:8095 --no-hot-reload
Restart=on-failure
RestartSec=2
LimitNOFILE=1048576

# Its own files only: nothing of anyone'"'"'s home, the system read-only, no privileges.
ProtectHome=yes
ProtectSystem=strict
ReadWritePaths=/srv/sluurp/apps/website /srv/sluurp/data-website /srv/sluurp/home/sluurp-website
PrivateTmp=yes
PrivateDevices=yes
NoNewPrivileges=yes
CapabilityBoundingSet=
AmbientCapabilities=
ProtectKernelTunables=yes
ProtectKernelModules=yes
ProtectKernelLogs=yes
ProtectControlGroups=yes
ProtectClock=yes
ProtectHostname=yes
RestrictSUIDSGID=yes
RestrictRealtime=yes
RestrictNamespaces=yes
LockPersonality=yes
RestrictAddressFamilies=AF_UNIX AF_INET AF_INET6 AF_NETLINK
UMask=0027

[Install]
WantedBy=multi-user.target
UNIT
  if ! cmp -s /tmp/sluurp-website.service /etc/systemd/system/sluurp-website.service; then
    sudo cp /tmp/sluurp-website.service /etc/systemd/system/sluurp-website.service
    sudo systemctl daemon-reload
    sudo systemctl enable sluurp-website
  fi
  if ! sudo grep -q "^sluurp.org" /etc/caddy/Caddyfile; then
    printf "\nsluurp.org {\n\tencode zstd gzip\n\treverse_proxy 127.0.0.1:8095 {\n\t\t# During a restart (a deploy), requests wait for the site for up to 10s instead of failing.\n\t\tlb_try_duration 10s\n\t\tlb_try_interval 250ms\n\t}\n}\n" | sudo tee -a /etc/caddy/Caddyfile >/dev/null
    sudo caddy validate --config /etc/caddy/Caddyfile --adapter caddyfile >/dev/null
    sudo systemctl reload caddy
  fi

  sudo systemctl restart sluurp-website
  for i in $(seq 1 30); do curl -fsS -o /dev/null http://127.0.0.1:8095/ 2>/dev/null && break; sleep 2; done
  systemctl is-active sluurp-website
  journalctl -u sluurp-website --since "-1 min" --no-pager | grep -E "ERROR" || true
  curl -fsS -o /dev/null -w "website %{http_code}\n" http://127.0.0.1:8095/'
