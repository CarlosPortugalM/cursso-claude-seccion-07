#!/usr/bin/env bash
# PostToolUse hook: formatea con Prettier y aplica eslint --fix al archivo editado.
# Modo silencioso: nunca bloquea ni devuelve salida a Claude.

project_dir="${CLAUDE_PROJECT_DIR:-$(pwd)}"
file=$(jq -r '.tool_input.file_path // empty' 2>/dev/null)

[ -z "$file" ] && exit 0
[ -f "$file" ] || exit 0
case "$file" in
  "$project_dir"/*) ;;
  *) exit 0 ;;
esac

cd "$project_dir" || exit 0

# Limpieza de espacios en blanco (solo archivos de texto):
# - quita espacios/tabs al final de cada línea (salvo en Markdown, donde marcan salto de línea)
# - colapsa varias líneas en blanco seguidas en una sola
# - quita líneas en blanco al inicio y al final del archivo
if grep -Iq . "$file" 2>/dev/null; then
  case "$file" in
    *.md|*.mdx) strip_trailing=0 ;;
    *) strip_trailing=1 ;;
  esac
  STRIP_TRAILING=$strip_trailing perl -0777 -i -pe '
    s/[ \t]+$//mg if $ENV{STRIP_TRAILING};
    s/^[ \t]+$//mg;
    s/\n{3,}/\n\n/g;
    s/\A\n+//;
    s/\n*\z/\n/;
  ' "$file" 2>/dev/null
fi

npx --no-install prettier --write --ignore-unknown "$file" >/dev/null 2>&1

case "$file" in
  *.js|*.jsx|*.ts|*.tsx|*.mjs|*.cjs)
    npx --no-install eslint --fix --no-warn-ignored "$file" >/dev/null 2>&1
    ;;
esac

exit 0
