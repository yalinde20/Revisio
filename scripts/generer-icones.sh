#!/bin/sh
# Génère les icônes de l'app (PNG, favicon) à partir de design/logo/*.svg.
# Outils : Google Chrome (rendu SVG, fond transparent) et sips (redimensionnement), tous deux sur macOS.
# Usage : sh scripts/generer-icones.sh
set -e
cd "$(dirname "$0")/.."
CHROME="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
TMP="$(mktemp -d)"
OUT=public/icons

rendre() { # $1 = svg source, $2 = png de sortie (512x512)
  printf '<!doctype html><body style="margin:0;background:transparent"><img src="file://%s/%s" width="512" height="512" style="display:block">' "$PWD" "$1" > "$TMP/page.html"
  "$CHROME" --headless=new --disable-gpu --hide-scrollbars --default-background-color=00000000 \
    --window-size=512,512 --screenshot="$2" "file://$TMP/page.html" >/dev/null 2>&1
}

rendre design/logo/logo-tuile.svg "$TMP/tuile-512.png"
rendre design/logo/logo-plein.svg "$TMP/plein-512.png"

# Icônes « any » : tuile aux coins arrondis, fond transparent
for t in 72 96 128 144 152 192 384 512; do
  sips -z $t $t "$TMP/tuile-512.png" --out "$OUT/icon-${t}x${t}.png" >/dev/null
done
# Icônes « maskable » et icône iPhone : plein cadre (le système applique son propre masque)
for t in 192 512; do
  sips -z $t $t "$TMP/plein-512.png" --out "$OUT/maskable-${t}x${t}.png" >/dev/null
done
sips -z 180 180 "$TMP/plein-512.png" --out "$OUT/apple-touch-icon.png" >/dev/null

# favicon.ico : deux PNG (32 et 48) dans un conteneur ICO
sips -z 32 32 "$TMP/tuile-512.png" --out "$TMP/f32.png" >/dev/null
sips -z 48 48 "$TMP/tuile-512.png" --out "$TMP/f48.png" >/dev/null
python3 - "$TMP" <<'PY'
import struct, sys
tmp = sys.argv[1]
images = [(32, open(f'{tmp}/f32.png', 'rb').read()), (48, open(f'{tmp}/f48.png', 'rb').read())]
header = struct.pack('<HHH', 0, 1, len(images))
offset = 6 + 16 * len(images)
entries, data = b'', b''
for size, png in images:
    entries += struct.pack('<BBBBHHII', size, size, 0, 0, 1, 32, len(png), offset + len(data))
    data += png
open('public/favicon.ico', 'wb').write(header + entries + data)
PY
rm -rf "$TMP"
echo "Icônes générées dans $OUT et public/favicon.ico"
