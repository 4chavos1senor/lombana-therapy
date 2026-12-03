#!/bin/sh
# Ejecutar con Git Bash o sh desde el repositorio.
set -eu
cd "$(git rev-parse --show-toplevel)"
if git config --get core.hooksPath >/dev/null 2>&1; then
  echo "Ya existe core.hooksPath; revisar manualmente sin sobrescribir." >&2
  exit 1
fi
hook="$(git rev-parse --git-path hooks/pre-commit)"
if [ -e "$hook" ] || [ -L "$hook" ]; then
  echo "Ya existe un pre-commit; no se modifica. Revisar el hook actual." >&2
  exit 1
fi
mkdir -p "$(dirname "$hook")"
cp .githooks/pre-commit "$hook"
chmod +x "$hook"
echo "Hook local instalado. Requiere Docker iniciado."
