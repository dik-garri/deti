#!/bin/sh
# Конвертирует картинку из Gemini в images/<id>.jpg (1500 px по ширине, JPEG).
# Использование: tools/import-image.sh <файл> <id>
set -e
cd "$(dirname "$0")/.."
src="$1"; id="$2"
[ -f "$src" ] && [ -n "$id" ] || { echo "usage: $0 <file> <id>"; exit 1; }
sips -s format jpeg -s formatOptions 72 --resampleWidth 1500 "$src" --out "images/$id.jpg" >/dev/null
echo "images/$id.jpg $(wc -c < "images/$id.jpg" | tr -d ' ') bytes"
