#!/usr/bin/env bash
# Usage: scripts/audit/lighthouse.sh <base-url> <out-dir>
# Lighthouse mobile (default preset: Moto G Power emulation, simulated slow 4G, 4x CPU slowdown).
set -u
BASE="${1:?base url}"; OUT="${2:?out dir}"
mkdir -p "$OUT"
export CHROME_PATH="${CHROME_PATH:-C:/Program Files/Google/Chrome/Application/chrome.exe}"
for p in home: products:products chat:chat contact:contact viewer:viewer about:about; do
  name="${p%%:*}"; path="${p#*:}"
  npx --yes lighthouse "$BASE/$path" --form-factor=mobile \
    --only-categories=performance,accessibility,best-practices,seo \
    --output=json --output=html --output-path="$OUT/$name" \
    --chrome-flags="--headless=new" --quiet >/dev/null 2>&1
  echo "done $name"
done
