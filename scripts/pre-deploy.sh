#!/bin/bash
# FORGE pre-deploy check. Run before every deploy. Fails closed.
set -e
cd "$(dirname "$0")/.."
echo "== factory-check =="
npx tsx scripts/factory-check.ts | tail -2
echo "== tsc =="
npx tsc --noEmit
echo "== biome lint (errors only) =="
npx @biomejs/biome lint --diagnostic-level=error
echo "== osv-scanner =="
./bin/osv-scanner scan source --lockfile=package-lock.json | tail -3
echo "== next build =="
NODE_OPTIONS=--max-old-space-size=6144 npx next build
echo "PRE-DEPLOY OK"
