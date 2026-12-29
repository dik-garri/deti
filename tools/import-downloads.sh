#!/bin/sh
# Забирает новые картинки Gemini из ~/Downloads (bk-<id>.png) в папку на проверку
# и убирает исходники из Downloads (в <папка>/png), чтобы имена не занимались.
# После проверки: mv <папка>/<id>.jpg images/
# Использование: tools/import-downloads.sh <папка-на-проверку>
cd "$(dirname "$0")/.." || exit 1
stage="${1:?укажите папку на проверку}"
mkdir -p "$stage/thumbs" "$stage/png"
ls -tr "$HOME"/Downloads/bk-*.png 2>/dev/null | while IFS= read -r f; do
  id=$(basename "$f" .png); id=${id#bk-}; id=${id%% (*}
  tools/import-image.sh "$f" "$id" "$stage" >/dev/null && echo "$id"
  sips --resampleWidth 750 "$stage/$id.jpg" --out "$stage/thumbs/$id.jpg" >/dev/null
  mv "$f" "$stage/png/$(basename "$f")"
done
