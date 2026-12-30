#!/bin/sh
# Собирает вид «Мульт» (film/) из мастерской designs/karta-film: таблица местностей, дорога, картинки, размеры, миниатюры.
# Код вида — film/film.js и film/style.css, их скрипт не трогает. Нужен cwebp (brew install webp).
cd "$(dirname "$0")/.." || exit 1
from=designs/karta-film; to=film
cp "$from/lands.js" "$from/road.js" "$to/"
mkdir -p "$to/img"
rsync -a --delete --exclude test --exclude .DS_Store --exclude manifest.json --exclude thumb.webp "$from/img/" "$to/img/"
{ printf '// Сгенерировано tools/film.sh — размеры картинок карты.\nwindow.KARTA_SIZES = '; cat "$from/img/manifest.json"; printf ';\n'; } > "$to/sizes.js"
for h in "$to"/img/*/hero.webp; do
  d=$(dirname "$h"); [ "$d/thumb.webp" -nt "$from/${d#"$to"/}/hero.webp" ] && continue
  w=$(sips -g pixelWidth "$h" | awk '/pixelWidth/{print $2}'); t=$(sips -g pixelHeight "$h" | awk '/pixelHeight/{print $2}')
  ch=$((t * 72 / 100)); cw=$((ch * 24 / 17)) # середина кадра, 24:17
  cwebp -quiet -q 78 -crop $(((w - cw) / 2)) $((t * 6 / 100)) "$cw" "$ch" -resize 192 136 "$h" -o "$d/thumb.webp"
done
du -sh "$to"
