#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p assets
base=https://msbross.me/app/logisearch
get(){ curl --fail --location --silent --show-error --max-time 30 "$base/$1" --output "$2"; }
get '' upstream-index.html
get assets/index-D0HUd76o.js assets/upstream-index.js
get assets/index-C1gtAoXh.css assets/index-C1gtAoXh.css
sha256sum -c adapter/upstream.sha256
for f in logo.svg pwa-192x192.svg assets/html2canvas-BIoTnTrf.js assets/index.es-CjtzqHxI.js assets/purify.es-BHEQZ2W4.js; do get "$f" "$f"; done
export base
python - <<'PY'
from pathlib import Path
import re
css=Path('assets/index-C1gtAoXh.css').read_text()
names=sorted(set(re.findall(r'url\(["\x27]?(?:\./)?([\w.-]+\.woff2?)["\x27]?\)',css)))
assert len(names)==84
Path('css-assets.txt').write_text('\n'.join(names)+'\n')
PY
xargs -P 8 -I{} sh -c 'curl -fLsS --max-time 25 "$base/assets/$1" -o "assets/$1"' _ {} < css-assets.txt
python adapter/prepare.py
node --check assets/index-logisearch-v2-gateway.js
