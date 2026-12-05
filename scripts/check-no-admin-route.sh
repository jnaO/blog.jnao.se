#!/bin/sh
# Fails when the production build in .next contains an admin route.
# Run after next build, from the repository root.
set -eu

manifests=".next/server/app-paths-manifest.json .next/app-path-routes-manifest.json"

for manifest in $manifests; do
  if [ ! -f "$manifest" ]; then
    echo "::error::$manifest is missing; run next build first"
    exit 1
  fi
done

# shellcheck disable=SC2086
if [ -e .next/server/app/admin ] || grep -qE '"/admin["/]' $manifests; then
  echo "::error::The production build contains an admin route. Admin route files must be named page.dev.tsx or route.dev.ts (ARCHITECTURE.md, Admin)."
  exit 1
fi

echo "No admin route in the production build."
