#!/usr/bin/env bash
# Roda uma vez, quando o Codespace é criado: instala as bibliotecas e compila as telas.
set -e
cd "$(dirname "$0")/.."
echo ">>> Instalando bibliotecas (1 a 2 minutos)..."
npm ci --no-audit --no-fund
echo ">>> Compilando as telas..."
npm run build
[ -f .env ] || cp .env.example .env
echo ">>> Pronto."
