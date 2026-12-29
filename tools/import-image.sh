#!/bin/sh
# Конвертирует картинку из Gemini в <папка>/<id>.jpg (1500 px по ширине, JPEG).
# Использование: tools/import-image.sh <файл> <id> [папка, по умолчанию images]
set -e
cd "$(dirname "$0")/.."
src="$1"; id="$2"; out="${3:-images}"
[ -f "$src" ] && [ -n "$id" ] || { echo "usage: $0 <file> <id> [dir]"; exit 1; }
mkdir -p "$out"
sips -s format jpeg -s formatOptions 72 --resampleWidth 1500 "$src" --out "$out/$id.jpg" >/dev/null
echo "$out/$id.jpg $(wc -c < "$out/$id.jpg" | tr -d ' ') bytes"
