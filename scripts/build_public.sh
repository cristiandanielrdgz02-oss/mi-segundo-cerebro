#!/usr/bin/env bash
# Genera dist/ con SOLO los archivos que la aplicación publicada necesita.
# Cloudflare Pages y el Worker mi-segundo-cerebro publican esta carpeta; todo lo
# demás del repositorio (docs/, supabase/, scripts/, pruebas, versiones HTML
# antiguas) queda fuera de la web pública. Lista explícita: añadir aquí cualquier
# recurso nuevo que la app cargue.
set -euo pipefail
cd "$(dirname "$0")/.."
OUT=dist
FILES=(
  index.html
  sw.js
  manifest.webmanifest
  manifest-test.webmanifest
  _headers
  robots.txt
  icon-192.png icon-192.svg icon-512.png icon-512.svg
  icons/icon-192.png icons/icon-192.svg icons/icon-512.png icons/icon-512.svg
)
rm -rf "$OUT"
mkdir -p "$OUT/icons"
for f in "${FILES[@]}"; do
  if [[ ! -f "$f" ]]; then echo "Falta un archivo publicado obligatorio: $f" >&2; exit 1; fi
  cp "$f" "$OUT/$f"
done
echo "dist/ generado con ${#FILES[@]} archivos públicos."
