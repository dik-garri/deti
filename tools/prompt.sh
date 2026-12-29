#!/bin/sh
# Печатает промпт картинки для истории: tools/prompt.sh <id>
# Пример: tools/prompt.sh noi-1 | pbcopy
cd "$(dirname "$0")/.." || exit 1
awk -v id="$1" '
  $0 ~ "^## .*`" id "`$" { f = 1; next }
  f && /^```text$/ { p = 1; next }
  p && /^```$/ { exit }
  p { print }
' PROMPTS.md
