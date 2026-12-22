# Guia de uso – Central de Gestão de Compras e Suprimentos

> Este guia também está dentro do sistema, no menu **Gestão → Guia de uso** (ou no ícone **?** do topo).
> Arquivo gerado por `npm run guia` a partir de `client/src/lib/guide.js`; edite lá para mudar os dois.

## Índice

- [Primeiros passos](#primeiros-passos)
- [Perfis de acesso](#perfis-de-acesso)
- [Minha central do dia](#minha-central-do-dia)
- [Tarefas](#tarefas)
- [Alteração de prazo](#alteracao-de-prazo)
- [Quadro Kanban](#quadro-kanban)
- [Diário de bordo e "Encerrar meu dia"](#diario-de-bordo-e-encerrar-meu-dia)
- [Pedidos de compras e follow-up](#pedidos-de-compras-e-follow-up)
- [Locações de equipamentos](#locacoes-de-equipamentos)
- [Contratação de serviços](#contratacao-de-servicos)
- [Fretes e envios](#fretes-e-envios)
- [Notas fiscais e CT-e](#notas-fiscais-e-ct-e)
- [Exportar PDF e Excel](#exportar-pdf-e-excel)
- [Calendário e agenda](#calendario-e-agenda)
- [Notificações](#notificacoes)
- [Painel do coordenador (Dashboard)](#painel-do-coordenador-dashboard) _(Coordenador)_
- [Equipe e usuários](#equipe-e-usuarios) _(Coordenador)_
- [Desempenho e metas](#desempenho-e-metas)
- [Projetos e obras](#projetos-e-obras)
- [Relatórios gerenciais](#relatorios-gerenciais) _(Coordenador)_
- [Configurações](#configuracoes) _(Coordenador)_
- [Rotina sugerida](#rotina-sugerida)

## Primeiros passos

A Central de Gestão organiza a rotina do departamento de Compras e Suprimentos: tarefas, pedidos, locações, contratações, fretes e documentos fiscais, com histórico de tudo o que acontece.

1. Entre com seu e-mail e senha. No primeiro acesso do sistema, a tela pede o cadastro do coordenador/administrador.
2. O menu lateral tem três grupos: Rotina (seu dia a dia), Processos (pedidos, locações, serviços, fretes e notas) e Gestão (equipe, desempenho, projetos, relatórios e configurações).
3. No topo ficam a pesquisa global (atalho Ctrl+K), o botão "Nova tarefa", o sino de notificações, o modo claro/escuro e o seu perfil (alterar senha e sair).
4. Cores ajudam a ler a tela: vermelho = atrasado ou crítico, amarelo = vencendo ou atenção, verde = em dia ou concluído, cinza = sem atualização.

> 💡 No celular, o menu abre pelo ícone ☰ no canto superior esquerdo.

## Perfis de acesso

Existem dois perfis. O coordenador define o perfil de cada pessoa em Equipe e usuários.

1. Colaborador: vê suas tarefas, cria tarefas para si, atualiza o que está sob sua responsabilidade, registra diário de bordo e follow-ups, anexa documentos, solicita alteração de prazo e vê o próprio desempenho. Consulta todos os processos do departamento, mas só altera os seus.
2. Coordenador/Administrador: vê tudo, cria e redistribui tarefas para qualquer pessoa, aprova prazos, acompanha diários e indicadores, gerencia usuários, metas, categorias, alertas, relatórios, backup e auditoria.

## Minha central do dia

Tela: `/dia`

É a tela para começar o dia. Reúne tudo o que precisa da sua atenção hoje.

1. Veja no topo os contadores: atrasadas, vencem hoje, follow-ups do dia, atividades programadas e alertas dos seus processos.
2. Clique em uma tarefa para abrir o detalhe e atualizar o status.
3. Em "Follow-ups programados", use "Registrar contato" para lançar o retorno do fornecedor sem sair da tela.
4. Marque as atividades programadas como feitas clicando na caixa ao lado.
5. Use "Programar atividade" para agendar ligações, cobranças, cotações etc.

> 💡 O coordenador pode escolher outro colaborador no seletor do topo para ver a central dele.

## Tarefas

Tela: `/tarefas`

Toda demanda vira uma tarefa com número automático (TAR-00001), responsável, prazo, prioridade e histórico.

1. Clique em "Nova tarefa" (no topo de qualquer tela). Só o título é obrigatório; informe prazo, prioridade, categoria, projeto, fornecedor e nº do pedido quando houver.
2. Ao escolher prazo e categoria, o sistema sugere uma prioridade (clique na sugestão para aplicar).
3. Em "Minhas tarefas" use os filtros (atrasadas, vencem hoje, sem atualização, status, prioridade, projeto) e clique nos títulos das colunas para ordenar.
4. No detalhe da tarefa: mude o status, clique em "Concluir", comente, anexe arquivos, crie subtarefas, relacione outras tarefas e veja o histórico completo.
5. Recorrência: escolha diária, semanal, quinzenal ou mensal; ao concluir, a próxima é criada automaticamente.
6. O sistema calcula sozinho: dias desde a abertura, dias restantes, dias de atraso, tempo de execução e percentual de conclusão (pelas subtarefas, quando houver).

> 💡 Concluir registra a data e a hora automaticamente. Não existe tarefa concluída sem data de conclusão.
> 💡 Para cancelar, informe o motivo. Tarefas canceladas não prejudicam seus indicadores.

## Alteração de prazo

Prazos nunca são apagados: toda mudança fica registrada com o motivo, e o prazo original continua visível.

1. Colaborador: no detalhe da tarefa, clique em "Solicitar alteração de prazo", informe a nova data e o motivo. O coordenador recebe uma notificação.
2. Coordenador: aprova ou recusa a solicitação no próprio detalhe da tarefa, ou altera o prazo diretamente informando o motivo.
3. Se você criou a tarefa para si mesmo, pode alterar o prazo direto, sempre com motivo.
4. A aba "Prazos" mostra todas as alterações: data, de, para, motivo e quem alterou.

## Quadro Kanban

Tela: `/kanban`

Mostra as tarefas em colunas por status: A fazer, Em andamento, Aguardando fornecedor, Aguardando aprovação, Aguardando terceiros, Em validação, Concluído e Cancelado.

1. Arraste o cartão para outra coluna para mudar o status.
2. A cor da borda do cartão indica a prioridade; a etiqueta mostra o prazo ou os dias de atraso.
3. Filtre por pessoa, projeto, prioridade, categoria ou digite no campo "Filtrar cartões".
4. Concluídas há mais de 14 dias e canceladas ficam ocultas; use "Mostrar todas" para vê-las.

> 💡 No celular, abra o cartão e troque o status pelo seletor do detalhe.

## Diário de bordo e "Encerrar meu dia"

Tela: `/diario`

Seu registro diário de trabalho, em três áreas: A) tarefas pendentes, B) atividades a executar, C) registro do dia.

1. Em B, clique em "Programar" para agendar atividades (ligações, propostas, follow-ups, cobranças, análises, emissões, conferências).
2. Em C, registre o que foi feito, o que ficou pendente, o motivo, problemas e próximas providências. Clique em "Salvar registro".
3. No fim do expediente, clique em "Encerrar meu dia": o sistema gera um resumo com tarefas concluídas, follow-ups registrados, pendências e a programação do próximo dia útil.
4. Marque a opção para levar as atividades não realizadas para o próximo dia útil.
5. Na aba "Linha do tempo", consulte qualquer data anterior.

> 💡 O coordenador escolhe o colaborador no seletor do topo e vê os diários de toda a equipe na linha do tempo.

## Pedidos de compras e follow-up

Tela: `/processos/pedidos`

Acompanhe cada pedido da cotação à entrega e ao lançamento da nota.

1. Clique em "Novo" e preencha número, projeto, fornecedor, valor e previsão de entrega. Deixe marcada a "rotina automática de follow-up" e escolha a frequência (ex.: a cada 7 dias).
2. No pedido, clique em "Registrar follow-up": data do contato, pessoa, informação recebida, nova previsão de entrega (se mudou) e próxima data de acompanhamento.
3. Mude o status clicando nas etapas na parte de cima do pedido (Em cotação → … → Entregue).
4. A aba "Histórico de previsões" guarda todas as datas anteriores e o motivo de cada mudança.
5. Os cartões do topo da lista filtram: entregas atrasadas, entregas próximas, sem atualização e follow-ups pendentes.

> 💡 Alterar a previsão de entrega pelo botão "Editar" pede o motivo.
> 💡 Quando uma nota fiscal é vinculada ao pedido, o status da NF no pedido é atualizado sozinho.

## Locações de equipamentos

Tela: `/processos/locacoes`

Controle de equipamentos locados, vencimentos, prorrogações e valor comprometido.

1. Cadastre contrato, equipamento, fornecedor, obra, datas, valor (mensal, semanal ou diário) e quantidade.
2. Para prorrogar, clique no botão "Registrar…" do topo do registro, escolha o tipo "Prorrogação" e informe a nova data de devolução; a anterior fica no histórico.
3. Alterar o valor pede motivo e entra no "Histórico de valores".
4. Veja a aba "Calendário de locações" para enxergar os períodos em barras: verde em dia, amarelo vencendo, vermelho devolução atrasada.
5. Os cartões mostram locações ativas, equipamentos e o valor mensal comprometido.

## Contratação de serviços

Tela: `/processos/servicos`

Acompanhe a contratação em 10 etapas: solicitação, prospecção, propostas, equalização, aprovação, negociação, contratação, execução, medição e encerramento.

1. Cadastre o serviço, a obra, o responsável e a previsão de contratação.
2. Avance as etapas clicando nelas no topo do registro.
3. Registre medições no botão "Registrar…" do topo do registro, escolhendo o tipo "Medição" e informando o valor medido.
4. Informe o vencimento do contrato para receber alerta antes do fim.

## Fretes e envios

Tela: `/processos/fretes`

Coletas, transportes e entregas, com transportadora, NF, CT-e e rastreio.

1. Cadastre a solicitação com transportadora, origem, destino, material e datas previstas.
2. Para avarias, atrasos ou problemas, clique em "Registrar…" e escolha o tipo "Ocorrência"; o coordenador é avisado.
3. Informe nova previsão de entrega no próprio registro de ocorrência ou atualização.
4. Vincule o frete ao pedido de compra para cruzar as informações.

## Notas fiscais e CT-e

Tela: `/processos/fiscal`

Central de NF-e, NFS-e, CT-e, MDF-e, XML e DANFE, do recebimento ao lançamento no ERP.

1. Cadastre tipo, número, série, chave de acesso, fornecedor, valor, datas e o pedido de compra relacionado (a lista sugere os pedidos do mesmo fornecedor).
2. Anexe o XML e o PDF da DANFE na aba "Anexos".
3. Avance o status: recebido, em conferência, divergência, aguardando lançamento, lançado no ERP. Ao marcar "Lançado no ERP", a data de lançamento é registrada sozinha.
4. Os alertas mostram: recebida e não lançada, pendente de conferência, divergência, CT-e sem frete, nota sem pedido e documentos sem atualização.

> 💡 O cartão "Tempo médio receb.→ERP" mostra quantos dias, em média, as notas levam do recebimento ao lançamento.

## Exportar PDF e Excel

Todas as telas de processos (pedidos, locações, serviços, fretes e notas) exportam.

1. Aplique os filtros desejados na lista e clique em "PDF" ou "Excel" no topo: sai exatamente o que está filtrado.
2. Dentro de um registro, o botão "PDF" gera a ficha completa com acompanhamentos e histórico de previsões.
3. Coordenadores têm ainda a tela Relatórios, com 11 relatórios gerenciais.

## Calendário e agenda

Tela: `/calendario`

Junta prazos de tarefas, entregas, follow-ups, vencimentos de locação, contratações, coletas, pendências fiscais, atividades programadas e reuniões.

1. Alterne entre Dia, Semana e Mês; use as setas e o botão "Hoje".
2. Clique nas etiquetas coloridas da legenda para mostrar ou esconder uma categoria.
3. Clique em um item para abrir o processo correspondente.
4. Use "Compromisso" para agendar reuniões.

> 💡 Ponto vermelho = item atrasado. Itens riscados = concluídos.

## Notificações

Tela: `/notificacoes`

O sistema verifica a cada 15 minutos e avisa automaticamente.

1. Você recebe aviso de: nova tarefa atribuída, prazo próximo, atraso, mudança de responsável ou de prazo, novo comentário, pedido sem atualização, entrega próxima, locação vencendo, pendência fiscal e frete com ocorrência.
2. Clique na notificação para abrir o item. Use "Marcar todas como lidas" para limpar.

> 💡 Hoje os avisos aparecem dentro do sistema. E-mail e Microsoft Teams têm a estrutura preparada para uma próxima etapa.

## Painel do coordenador (Dashboard)

_Perfil: Coordenador_

Tela: `/`

Visão consolidada para encontrar gargalos em segundos.

1. Filtre por usuário, departamento, projeto, categoria, prioridade, status e período.
2. Clique nos cartões de indicadores para abrir a lista correspondente.
3. Os gráficos mostram abertas x concluídas, status, produtividade por colaborador, atrasos por usuário, categorias e evolução mensal.
4. Em "Gargalos operacionais" veja processos parados ou com alerta, projetos com mais pendências e as tarefas mais atrasadas.

## Equipe e usuários

_Perfil: Coordenador_

Tela: `/equipe`

Cadastro de colaboradores e visão de carga de trabalho.

1. Clique em "Novo usuário": nome, e-mail (login), cargo, departamento, perfil, senha inicial, cor/foto e projetos vinculados.
2. Use o lápis para editar, redefinir senha ou inativar. Usuários inativos não entram mais, mas o histórico deles é mantido.
3. Clique em um colaborador para ver o desempenho dele.
4. Para redistribuir trabalho, abra a tarefa e use "Transferir".

## Desempenho e metas

Tela: `/desempenho`

Indicadores por colaborador e da equipe. O colaborador vê apenas os próprios números.

1. Escolha o período: dia, semana, mês, trimestre, ano ou personalizado.
2. A tabela mostra atribuídas, concluídas, pendentes, atrasadas, no prazo, fora do prazo, % de conclusão, % de prazo, tempo médio, atividades e itens sem atualização.
3. O ranking pode ser ordenado por índice composto, prazo, conclusão, volume ponderado, concluídas ou atividades.
4. Coordenador: cadastre metas (ex.: 90% no prazo) para a equipe ou para uma pessoa e acompanhe o valor atual.

> 💡 O índice composto não mede só quantidade: considera prazo, conclusão, volume ponderado por prioridade e complexidade, atrasos e carga em execução.
> 💡 Tarefas canceladas, duplicadas ou retiradas não prejudicam o colaborador.

## Projetos e obras

Tela: `/projetos`

Cada obra tem um painel com tudo o que está ligado a ela.

1. Coordenador: cadastre a obra com código, cliente, responsável e compradores vinculados.
2. No painel da obra veja tarefas abertas, pedidos, locações, serviços, fretes, documentos fiscais, indicadores de prazo e histórico.
3. Vincule tarefas e processos à obra no campo "Projeto ou obra" de cada cadastro.

## Relatórios gerenciais

_Perfil: Coordenador_

Tela: `/relatorios`

11 relatórios com filtros e exportação em Excel e PDF.

1. Escolha o relatório, o período e os filtros (colaborador, projeto, categoria, prioridade).
2. Clique em "Gerar" para ver na tela, ou em "Exportar Excel" / "Exportar PDF".

## Configurações

_Perfil: Coordenador_

Tela: `/configuracoes`

Parâmetros do sistema. Fornecedores e transportadoras podem ser cadastrados por todos.

1. Fornecedores e transportadoras: cadastro com CNPJ, contato e código no ERP.
2. Categorias e prioridades: nomes, cores, complexidade e peso usados nos indicadores.
3. Alertas: quantos dias de antecedência para cada aviso (vencimentos, itens sem atualização, NF não lançada).
4. Integrações: situação do ERP Sankhya e dos canais de e-mail/Teams.
5. Backup: o sistema faz um backup diário automático; você pode gerar e baixar um backup a qualquer momento.
6. Auditoria: consulte quem alterou o quê e quando, filtrando por usuário, tipo e período.

## Rotina sugerida

Um roteiro simples para tirar o máximo do sistema.

1. Comprador, ao chegar: abra "Minha central do dia", resolva atrasadas e vencimentos de hoje, faça os follow-ups programados.
2. Durante o dia: registre cada contato com fornecedor no próprio pedido, frete ou locação; atualize o status das tarefas no Kanban.
3. Ao sair: preencha o diário de bordo e clique em "Encerrar meu dia".
4. Coordenador, diariamente: veja o Dashboard (gargalos), aprove solicitações de prazo e confira as notificações.
5. Coordenador, semanalmente: Desempenho, pedidos sem atualização, NFs não lançadas e locações vencendo.
