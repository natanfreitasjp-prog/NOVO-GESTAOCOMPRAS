# Central de Gestão — Compras e Suprimentos

Plataforma web para gestão de tarefas, equipes e processos do departamento de Compras e Suprimentos:
dashboard, central do dia, Kanban, diário de bordo, pedidos com follow-up, locações, contratação de serviços,
fretes, documentos fiscais, projetos/obras, calendário, desempenho, relatórios (Excel/PDF), notificações,
auditoria completa e permissões por perfil.

**Tecnologia:** Node.js (Express) + SQLite (better-sqlite3) no servidor; React + Vite + Tailwind + Recharts na interface.
Sem serviços externos: roda em qualquer computador ou servidor com Node.js 20+.

## Usar pelo navegador (sem instalar)

Veja [CODESPACES.md](CODESPACES.md): abre no GitHub Codespaces com um clique.

**Guia de uso:** [GUIA-DE-USO.md](GUIA-DE-USO.md) (também disponível dentro do sistema em Gestão → Guia de uso).

## Como rodar no computador

```bash
npm install
npm run build      # compila a interface
npm start          # http://localhost:3001
```

No primeiro acesso a tela pede o cadastro do **coordenador/administrador**. O banco de produção (`data/central.db`)
começa **vazio** — nenhum dado fictício é misturado aos registros reais.

### Ambiente de demonstração (separado)

```bash
npm run build
npm run demo       # recria data/demo.db com dados fictícios e sobe em http://localhost:3001
```

O ambiente de demonstração usa outro arquivo de banco e exibe uma faixa amarela
"AMBIENTE DE DEMONSTRAÇÃO" em todas as telas e nos relatórios exportados.
Acessos: `coordenador@demo.local` (coordenador) ou `ana@demo.local`, `bruno@demo.local`, `carla@demo.local`,
`diego@demo.local` (colaboradores) — senha `demo1234`.

### Desenvolvimento

```bash
npm run dev        # API em :3001 (recarrega ao salvar) + interface em http://localhost:5173
```

## Configuração

Copie `.env.example` para `.env`. Principais variáveis: `PORT`, `TZ` (padrão America/Sao_Paulo), `JWT_SECRET`,
`COOKIE_SECURE=1` atrás de HTTPS, `DATA_DIR`, `MAX_UPLOAD_MB`.

## Módulos

| Módulo | Destaques |
|---|---|
| Dashboard geral | 14 indicadores clicáveis, 7 gráficos, filtros (usuário, departamento, projeto, categoria, prioridade, status, período), painel de gargalos |
| Minha central do dia | Atrasadas, vencendo hoje, follow-ups do dia, atividades programadas, alertas dos processos, próximos 7 dias |
| Tarefas / Kanban | 8 colunas com arrastar-e-soltar, número automático (TAR-00001), subtarefas, recorrência, tarefas relacionadas, comentários, anexos, transferência, histórico; cálculo automático de dias decorridos, restantes, atraso, tempo de execução e % de conclusão |
| Diário de bordo | Pendências, atividades a executar, registro diário, linha do tempo, consulta por data, visão do coordenador e botão **Encerrar meu dia** (resumo consolidado + programação do próximo dia útil) |
| Pedidos de compras | Status de aprovação/entrega/NF, follow-ups com nova previsão e próxima data, rotina automática de follow-up, histórico de previsões, pedidos sem atualização/atrasados |
| Locações | Prorrogações, histórico de valores, calendário visual (linha do tempo), equipamentos ativos e valor mensal comprometido |
| Contratação de serviços | 10 etapas, medições, contratos vencendo |
| Fretes e envios | Ocorrências, alteração de previsão, vínculo com pedido e CT-e |
| Notas fiscais e CT-e | 10 status, alertas (recebida e não lançada, divergência, CT-e sem frete, NF sem pedido, sem atualização), tempo médio recebimento→ERP, atualização automática do status da NF no pedido |
| Projetos e obras | Painel consolidado por projeto com todos os processos, tarefas e histórico |
| Calendário | Dia/semana/mês, cores por categoria, clique abre o processo, compromissos e reuniões |
| Desempenho | Tabela comparativa, ranking por indicador, índice composto (prazo, conclusão, volume ponderado por prioridade × complexidade, atraso e carga), metas, filtros dia/semana/mês/trimestre/ano |
| Relatórios | 11 relatórios com filtros, exportação Excel e PDF |
| Notificações | Alertas automáticos a cada 15 minutos, com antecedência configurável |
| Configurações | Fornecedores/transportadoras, categorias, prioridades e pesos, alertas, integrações, backup e auditoria |

## Regras de negócio implementadas

- Toda alteração grava usuário, data/hora, campo, valor anterior e novo (`audit_log`).
- Alterações de prazo/previsão exigem motivo e ficam em `date_changes`; o prazo original nunca é apagado.
- Colaborador solicita alteração de prazo; o coordenador aprova ou recusa.
- Concluir uma tarefa registra data e hora automaticamente; não existe tarefa concluída sem data efetiva.
- "Atrasada" é um status de acompanhamento calculado, que não substitui o status operacional.
- Tarefas canceladas, duplicadas ou retiradas do usuário não entram nos indicadores.
- Colaborador vê e atualiza o que está sob sua responsabilidade; coordenador vê tudo, redistribui, gerencia usuários e relatórios.
- Sugestão automática de prioridade com base no prazo e na criticidade da categoria.

## Segurança e dados

- Senhas com bcrypt, sessão JWT em cookie httpOnly, limite de tentativas de login.
- Anexos em `data/uploads`, backup diário automático em `data/backups` (30 mais recentes) e backup manual em Configurações → Backup ou `npm run backup`.
- Para produção, publique atrás de HTTPS (Nginx/IIS/Caddy) com `COOKIE_SECURE=1`.

## Integrações (preparadas, não simuladas)

- **ERP Sankhya**: `server/integrations/sankhya.js`. Preencha as variáveis `SANKHYA_*` no `.env` e use
  Configurações → Integrações → Testar conexão. Hoje somente o teste de autenticação está implementado; as consultas de
  pedidos, parceiros e notas são pontos de extensão. Confirme endpoints e cabeçalhos na documentação oficial
  (developer.sankhya.com.br) antes de ativar.
- **E-mail e Microsoft Teams**: `server/integrations/channels.js` concentra o envio; os canais aparecem como "estrutura preparada" até serem implementados.

## Estrutura

```
server/
  index.js            servidor Express
  schema.sql          esquema do banco
  modules.js          definição dos módulos de processo (campos, status, alertas) — base para novos módulos
  routes/             API REST
  services/           cálculos, automações, notificações, auditoria, backup
  integrations/       Sankhya e canais de notificação
  scripts/            demonstração e backup
client/src/
  pages/              telas
  components/         layout, formulários, tabelas, gráficos
```

Para criar um novo módulo de processo, adicione a tabela em `schema.sql` e uma entrada em `modules.js`:
a API, a listagem, os filtros, o formulário, o detalhe, o histórico e os alertas passam a funcionar automaticamente.
