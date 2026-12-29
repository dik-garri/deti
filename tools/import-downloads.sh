#!/bin/sh
# Забирает картинки Gemini из ~/Downloads (bk-<id>.png) в images/<id>.jpg.
# Печатает id новых. Второй аргумент — папка для превью (для проверки), необязательно.
cd "$(dirname "$0")/.." || exit 1
thumbs="$1"
for f in "$HOME"/Downloads/bk-*.png; do
  case "$f" in *" ("*) continue;; esac
  [ -f "$f" ] || continue
  id=$(basename "$f" .png); id=${id#bk-}
  if [ ! -f "images/$id.jpg" ] || [ "$f" -nt "images/$id.jpg" ]; then
    tools/import-image.sh "$f" "$id" >/dev/null && echo "$id"
    [ -n "$thumbs" ] && mkdir -p "$thumbs" && sips --resampleWidth 750 "images/$id.jpg" --out "$thumbs/$id.jpg" >/dev/null
  fi
done
