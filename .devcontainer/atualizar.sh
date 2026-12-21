#!/usr/bin/env bash
# Baixa a versão mais nova do GitHub, recompila e reinicia (os dados são mantidos).
cd "$(dirname "$0")/.."
git pull --ff-only
npm ci --no-audit --no-fund && npm run build
pkill -f "node server/index.js"; sleep 1
bash .devcontainer/iniciar.sh
