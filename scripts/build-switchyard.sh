#!/usr/bin/env bash
# next@16.5.0 on npm ships no Switchyard binary (only targets.json), so
# `next start --experimental-new-server` fails out of the box. This compiles
# Vercel's own Go source for the installed Next.js version into ./bin/switchyard.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
VERSION="$(node -p "require('$ROOT/node_modules/next/package.json').version")"
SRC="$(mktemp -d)/next.js"

echo "Fetching switchyard source for next@$VERSION..."
git clone --quiet --depth 1 --branch "v$VERSION" --filter=blob:none --sparse https://github.com/vercel/next.js "$SRC"
git -C "$SRC" sparse-checkout set packages/next/src/server/switchyard

mkdir -p "$ROOT/bin"
(cd "$SRC/packages/next/src/server/switchyard" && CGO_ENABLED=0 go build -trimpath -o "$ROOT/bin/switchyard" .)
rm -rf "$(dirname "$SRC")"

echo "Built $ROOT/bin/switchyard ($(du -h "$ROOT/bin/switchyard" | cut -f1))"
echo "Use: __NEXT_EXPERIMENTAL_SWITCHYARD_BINARY=$ROOT/bin/switchyard next start --experimental-new-server"
