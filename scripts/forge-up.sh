#!/bin/bash
# forge-up.sh: idempotent bring-up + health enforcement for server + tunnel.
cd ~/forge || exit 1
# Server: start only if :3100 is down AND no build is running (build OOMs with a server alongside).
if ! curl -s -o /dev/null -m 4 http://localhost:3100/api/v1/health; then
  if ! pgrep -f "next build" > /dev/null && [ -f .next/BUILD_ID ]; then
    setsid nohup npx next start -p 3100 > /tmp/start.log 2>&1 < /dev/null & disown
    echo "$(date) server relaunched" >> /tmp/forge-up.log
  fi
fi
# Tunnel: relaunch if no lt client, OR if the public URL health-check fails (stale client).
healthy=0
if pgrep -f "node_modules/.bin/lt" > /dev/null; then
  code=$(curl -s -o /dev/null -w "%{http_code}" -m 10 https://sdex-forge.loca.lt/api/v1/health)
  if [ "$code" = "200" ]; then healthy=1; fi
fi
if [ "$healthy" = "0" ]; then
  for p in $(pgrep -f "node_modules/.bin/lt"); do kill -9 $p 2>/dev/null; done
  sleep 1
  setsid nohup npx -y localtunnel --port 3100 --subdomain sdex-forge > /tmp/lt.log 2>&1 < /dev/null & disown
  echo "$(date) lt relaunched (health restart)" >> /tmp/forge-up.log
fi
