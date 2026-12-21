#!/usr/bin/env bash
# Roda sempre que o Codespace é aberto: sobe o sistema real (3001) e a demonstração (3002).
cd "$(dirname "$0")/.."
mkdir -p /tmp/central
[ -d node_modules/express ] && [ -f client/dist/index.html ] || bash .devcontainer/preparar.sh

if [ -n "$CODESPACE_NAME" ]; then
  D="${GITHUB_CODESPACES_PORT_FORWARDING_DOMAIN:-app.github.dev}"
  REAL="https://${CODESPACE_NAME}-3001.${D}"; DEMO="https://${CODESPACE_NAME}-3002.${D}"
else
  REAL="http://localhost:3001"; DEMO="http://localhost:3002"
fi

# Demonstração: banco próprio (data/demo.db), criado só na primeira vez
if ! curl -s -o /dev/null http://localhost:3002/api/health; then
  [ -f data/demo.db ] || node server/scripts/seed-demo.js > /tmp/central/seed.log 2>&1
  APP_ENV=demo PORT=3002 nohup node server/index.js > /tmp/central/demo.log 2>&1 &
fi
if ! curl -s -o /dev/null http://localhost:3001/api/health; then
  PORT=3001 nohup node server/index.js > /tmp/central/real.log 2>&1 &
fi
sleep 2
echo ""
echo "=============================================================="
echo " Sistema REAL:     $REAL"
echo "   (no primeiro acesso, cadastre o coordenador na própria tela)"
echo " DEMONSTRAÇÃO:     $DEMO"
echo "   coordenador@demo.local / demo1234  (faixa amarela, dados fictícios)"
echo " Para atualizar após mudanças no código:  bash .devcontainer/atualizar.sh"
echo "=============================================================="
# Mantém o terminal aberto mostrando os registros (pode fechar a qualquer momento)
exec tail -n 0 -F /tmp/central/real.log /tmp/central/demo.log
