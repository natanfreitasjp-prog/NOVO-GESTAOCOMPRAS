// Conteúdo do Guia de uso. É exibido na tela "Guia de uso" e também gera o GUIA-DE-USO.md (npm run guia).
// "who": 'todos' | 'colaborador' | 'coordenador'

export const GUIDE = [
  {
    id: 'primeiros-passos', title: 'Primeiros passos', who: 'todos', link: null,
    intro: 'A Central de Gestão organiza a rotina do departamento de Compras e Suprimentos: tarefas, pedidos, locações, contratações, fretes e documentos fiscais, com histórico de tudo o que acontece.',
    steps: [
      'Entre com seu e-mail e senha. No primeiro acesso do sistema, a tela pede o cadastro do coordenador/administrador.',
      'O menu lateral tem três grupos: Rotina (seu dia a dia), Processos (pedidos, locações, serviços, fretes e notas) e Gestão (equipe, desempenho, projetos, relatórios e configurações).',
      'No topo ficam a pesquisa global (atalho Ctrl+K), o botão "Nova tarefa", o sino de notificações, o modo claro/escuro e o seu perfil (alterar senha e sair).',
      'Cores ajudam a ler a tela: vermelho = atrasado ou crítico, amarelo = vencendo ou atenção, verde = em dia ou concluído, cinza = sem atualização.',
    ],
    tips: ['No celular, o menu abre pelo ícone ☰ no canto superior esquerdo.'],
  },
  {
    id: 'perfis', title: 'Perfis de acesso', who: 'todos', link: null,
    intro: 'Existem dois perfis. O coordenador define o perfil de cada pessoa em Equipe e usuários.',
    steps: [
      'Colaborador: vê suas tarefas, cria tarefas para si, atualiza o que está sob sua responsabilidade, registra diário de bordo e follow-ups, anexa documentos, solicita alteração de prazo e vê o próprio desempenho. Consulta todos os processos do departamento, mas só altera os seus.',
      'Coordenador/Administrador: vê tudo, cria e redistribui tarefas para qualquer pessoa, aprova prazos, acompanha diários e indicadores, gerencia usuários, metas, categorias, alertas, relatórios, backup e auditoria.',
    ],
  },
  {
    id: 'central-do-dia', title: 'Minha central do dia', who: 'todos', link: '/dia',
    intro: 'É a tela para começar o dia. Reúne tudo o que precisa da sua atenção hoje.',
    steps: [
      'Veja no topo os contadores: atrasadas, vencem hoje, follow-ups do dia, atividades programadas e alertas dos seus processos.',
      'Clique em uma tarefa para abrir o detalhe e atualizar o status.',
      'Em "Follow-ups programados", use "Registrar contato" para lançar o retorno do fornecedor sem sair da tela.',
      'Marque as atividades programadas como feitas clicando na caixa ao lado.',
      'Use "Programar atividade" para agendar ligações, cobranças, cotações etc.',
    ],
    tips: ['O coordenador pode escolher outro colaborador no seletor do topo para ver a central dele.'],
  },
  {
    id: 'tarefas', title: 'Tarefas', who: 'todos', link: '/tarefas',
    intro: 'Toda demanda vira uma tarefa com número automático (TAR-00001), responsável, prazo, prioridade e histórico.',
    steps: [
      'Clique em "Nova tarefa" (no topo de qualquer tela). Só o título é obrigatório; informe prazo, prioridade, categoria, projeto, fornecedor e nº do pedido quando houver.',
      'Ao escolher prazo e categoria, o sistema sugere uma prioridade (clique na sugestão para aplicar).',
      'Em "Minhas tarefas" use os filtros (atrasadas, vencem hoje, sem atualização, status, prioridade, projeto) e clique nos títulos das colunas para ordenar.',
      'No detalhe da tarefa: mude o status, clique em "Concluir", comente, anexe arquivos, crie subtarefas, relacione outras tarefas e veja o histórico completo.',
      'Recorrência: escolha diária, semanal, quinzenal ou mensal; ao concluir, a próxima é criada automaticamente.',
      'O sistema calcula sozinho: dias desde a abertura, dias restantes, dias de atraso, tempo de execução e percentual de conclusão (pelas subtarefas, quando houver).',
    ],
    tips: [
      'Concluir registra a data e a hora automaticamente. Não existe tarefa concluída sem data de conclusão.',
      'Para cancelar, informe o motivo. Tarefas canceladas não prejudicam seus indicadores.',
    ],
  },
  {
    id: 'prazos', title: 'Alteração de prazo', who: 'todos', link: null,
    intro: 'Prazos nunca são apagados: toda mudança fica registrada com o motivo, e o prazo original continua visível.',
    steps: [
      'Colaborador: no detalhe da tarefa, clique em "Solicitar alteração de prazo", informe a nova data e o motivo. O coordenador recebe uma notificação.',
      'Coordenador: aprova ou recusa a solicitação no próprio detalhe da tarefa, ou altera o prazo diretamente informando o motivo.',
      'Se você criou a tarefa para si mesmo, pode alterar o prazo direto, sempre com motivo.',
      'A aba "Prazos" mostra todas as alterações: data, de, para, motivo e quem alterou.',
    ],
  },
  {
    id: 'kanban', title: 'Quadro Kanban', who: 'todos', link: '/kanban',
    intro: 'Mostra as tarefas em colunas por status: A fazer, Em andamento, Aguardando fornecedor, Aguardando aprovação, Aguardando terceiros, Em validação, Concluído e Cancelado.',
    steps: [
      'Arraste o cartão para outra coluna para mudar o status.',
      'A cor da borda do cartão indica a prioridade; a etiqueta mostra o prazo ou os dias de atraso.',
      'Filtre por pessoa, projeto, prioridade, categoria ou digite no campo "Filtrar cartões".',
      'Concluídas há mais de 14 dias e canceladas ficam ocultas; use "Mostrar todas" para vê-las.',
    ],
    tips: ['No celular, abra o cartão e troque o status pelo seletor do detalhe.'],
  },
  {
    id: 'diario', title: 'Diário de bordo e "Encerrar meu dia"', who: 'todos', link: '/diario',
    intro: 'Seu registro diário de trabalho, em três áreas: A) tarefas pendentes, B) atividades a executar, C) registro do dia.',
    steps: [
      'Em B, clique em "Programar" para agendar atividades (ligações, propostas, follow-ups, cobranças, análises, emissões, conferências).',
      'Em C, registre o que foi feito, o que ficou pendente, o motivo, problemas e próximas providências. Clique em "Salvar registro".',
      'No fim do expediente, clique em "Encerrar meu dia": o sistema gera um resumo com tarefas concluídas, follow-ups registrados, pendências e a programação do próximo dia útil.',
      'Marque a opção para levar as atividades não realizadas para o próximo dia útil.',
      'Na aba "Linha do tempo", consulte qualquer data anterior.',
    ],
    tips: ['O coordenador escolhe o colaborador no seletor do topo e vê os diários de toda a equipe na linha do tempo.'],
  },
  {
    id: 'pedidos', title: 'Pedidos de compras e follow-up', who: 'todos', link: '/processos/pedidos',
    intro: 'Acompanhe cada pedido da cotação à entrega e ao lançamento da nota.',
    steps: [
      'Clique em "Novo" e preencha número, projeto, fornecedor, valor e previsão de entrega. Deixe marcada a "rotina automática de follow-up" e escolha a frequência (ex.: a cada 7 dias).',
      'No pedido, clique em "Registrar follow-up": data do contato, pessoa, informação recebida, nova previsão de entrega (se mudou) e próxima data de acompanhamento.',
      'Mude o status clicando nas etapas na parte de cima do pedido (Em cotação → … → Entregue).',
      'A aba "Histórico de previsões" guarda todas as datas anteriores e o motivo de cada mudança.',
      'Os cartões do topo da lista filtram: entregas atrasadas, entregas próximas, sem atualização e follow-ups pendentes.',
    ],
    tips: ['Alterar a previsão de entrega pelo botão "Editar" pede o motivo.', 'Quando uma nota fiscal é vinculada ao pedido, o status da NF no pedido é atualizado sozinho.'],
  },
  {
    id: 'locacoes', title: 'Locações de equipamentos', who: 'todos', link: '/processos/locacoes',
    intro: 'Controle de equipamentos locados, vencimentos, prorrogações e valor comprometido.',
    steps: [
      'Cadastre contrato, equipamento, fornecedor, obra, datas, valor (mensal, semanal ou diário) e quantidade.',
      'Para prorrogar, clique no botão "Registrar…" do topo do registro, escolha o tipo "Prorrogação" e informe a nova data de devolução; a anterior fica no histórico.',
      'Alterar o valor pede motivo e entra no "Histórico de valores".',
      'Veja a aba "Calendário de locações" para enxergar os períodos em barras: verde em dia, amarelo vencendo, vermelho devolução atrasada.',
      'Os cartões mostram locações ativas, equipamentos e o valor mensal comprometido.',
    ],
  },
  {
    id: 'servicos', title: 'Contratação de serviços', who: 'todos', link: '/processos/servicos',
    intro: 'Acompanhe a contratação em 10 etapas: solicitação, prospecção, propostas, equalização, aprovação, negociação, contratação, execução, medição e encerramento.',
    steps: [
      'Cadastre o serviço, a obra, o responsável e a previsão de contratação.',
      'Avance as etapas clicando nelas no topo do registro.',
      'Registre medições no botão "Registrar…" do topo do registro, escolhendo o tipo "Medição" e informando o valor medido.',
      'Informe o vencimento do contrato para receber alerta antes do fim.',
    ],
  },
  {
    id: 'fretes', title: 'Fretes e envios', who: 'todos', link: '/processos/fretes',
    intro: 'Coletas, transportes e entregas, com transportadora, NF, CT-e e rastreio.',
    steps: [
      'Cadastre a solicitação com transportadora, origem, destino, material e datas previstas.',
      'Para avarias, atrasos ou problemas, clique em "Registrar…" e escolha o tipo "Ocorrência"; o coordenador é avisado.',
      'Informe nova previsão de entrega no próprio registro de ocorrência ou atualização.',
      'Vincule o frete ao pedido de compra para cruzar as informações.',
    ],
  },
  {
    id: 'fiscal', title: 'Notas fiscais e CT-e', who: 'todos', link: '/processos/fiscal',
    intro: 'Central de NF-e, NFS-e, CT-e, MDF-e, XML e DANFE, do recebimento ao lançamento no ERP.',
    steps: [
      'Cadastre tipo, número, série, chave de acesso, fornecedor, valor, datas e o pedido de compra relacionado (a lista sugere os pedidos do mesmo fornecedor).',
      'Anexe o XML e o PDF da DANFE na aba "Anexos".',
      'Avance o status: recebido, em conferência, divergência, aguardando lançamento, lançado no ERP. Ao marcar "Lançado no ERP", a data de lançamento é registrada sozinha.',
      'Os alertas mostram: recebida e não lançada, pendente de conferência, divergência, CT-e sem frete, nota sem pedido e documentos sem atualização.',
    ],
    tips: ['O cartão "Tempo médio receb.→ERP" mostra quantos dias, em média, as notas levam do recebimento ao lançamento.'],
  },
  {
    id: 'exportar', title: 'Exportar PDF e Excel', who: 'todos', link: null,
    intro: 'Todas as telas de processos (pedidos, locações, serviços, fretes e notas) exportam.',
    steps: [
      'Aplique os filtros desejados na lista e clique em "PDF" ou "Excel" no topo: sai exatamente o que está filtrado.',
      'Dentro de um registro, o botão "PDF" gera a ficha completa com acompanhamentos e histórico de previsões.',
      'Coordenadores têm ainda a tela Relatórios, com 11 relatórios gerenciais.',
    ],
  },
  {
    id: 'calendario', title: 'Calendário e agenda', who: 'todos', link: '/calendario',
    intro: 'Junta prazos de tarefas, entregas, follow-ups, vencimentos de locação, contratações, coletas, pendências fiscais, atividades programadas e reuniões.',
    steps: [
      'Alterne entre Dia, Semana e Mês; use as setas e o botão "Hoje".',
      'Clique nas etiquetas coloridas da legenda para mostrar ou esconder uma categoria.',
      'Clique em um item para abrir o processo correspondente.',
      'Use "Compromisso" para agendar reuniões.',
    ],
    tips: ['Ponto vermelho = item atrasado. Itens riscados = concluídos.'],
  },
  {
    id: 'notificacoes', title: 'Notificações', who: 'todos', link: '/notificacoes',
    intro: 'O sistema verifica a cada 15 minutos e avisa automaticamente.',
    steps: [
      'Você recebe aviso de: nova tarefa atribuída, prazo próximo, atraso, mudança de responsável ou de prazo, novo comentário, pedido sem atualização, entrega próxima, locação vencendo, pendência fiscal e frete com ocorrência.',
      'Clique na notificação para abrir o item. Use "Marcar todas como lidas" para limpar.',
    ],
    tips: ['Hoje os avisos aparecem dentro do sistema. E-mail e Microsoft Teams têm a estrutura preparada para uma próxima etapa.'],
  },
  {
    id: 'painel-coordenador', title: 'Painel do coordenador (Dashboard)', who: 'coordenador', link: '/',
    intro: 'Visão consolidada para encontrar gargalos em segundos.',
    steps: [
      'Filtre por usuário, departamento, projeto, categoria, prioridade, status e período.',
      'Clique nos cartões de indicadores para abrir a lista correspondente.',
      'Os gráficos mostram abertas x concluídas, status, produtividade por colaborador, atrasos por usuário, categorias e evolução mensal.',
      'Em "Gargalos operacionais" veja processos parados ou com alerta, projetos com mais pendências e as tarefas mais atrasadas.',
    ],
  },
  {
    id: 'equipe', title: 'Equipe e usuários', who: 'coordenador', link: '/equipe',
    intro: 'Cadastro de colaboradores e visão de carga de trabalho.',
    steps: [
      'Clique em "Novo usuário": nome, e-mail (login), cargo, departamento, perfil, senha inicial, cor/foto e projetos vinculados.',
      'Use o lápis para editar, redefinir senha ou inativar. Usuários inativos não entram mais, mas o histórico deles é mantido.',
      'Clique em um colaborador para ver o desempenho dele.',
      'Para redistribuir trabalho, abra a tarefa e use "Transferir".',
    ],
  },
  {
    id: 'desempenho', title: 'Desempenho e metas', who: 'todos', link: '/desempenho',
    intro: 'Indicadores por colaborador e da equipe. O colaborador vê apenas os próprios números.',
    steps: [
      'Escolha o período: dia, semana, mês, trimestre, ano ou personalizado.',
      'A tabela mostra atribuídas, concluídas, pendentes, atrasadas, no prazo, fora do prazo, % de conclusão, % de prazo, tempo médio, atividades e itens sem atualização.',
      'O ranking pode ser ordenado por índice composto, prazo, conclusão, volume ponderado, concluídas ou atividades.',
      'Coordenador: cadastre metas (ex.: 90% no prazo) para a equipe ou para uma pessoa e acompanhe o valor atual.',
    ],
    tips: [
      'O índice composto não mede só quantidade: considera prazo, conclusão, volume ponderado por prioridade e complexidade, atrasos e carga em execução.',
      'Tarefas canceladas, duplicadas ou retiradas não prejudicam o colaborador.',
    ],
  },
  {
    id: 'projetos', title: 'Projetos e obras', who: 'todos', link: '/projetos',
    intro: 'Cada obra tem um painel com tudo o que está ligado a ela.',
    steps: [
      'Coordenador: cadastre a obra com código, cliente, responsável e compradores vinculados.',
      'No painel da obra veja tarefas abertas, pedidos, locações, serviços, fretes, documentos fiscais, indicadores de prazo e histórico.',
      'Vincule tarefas e processos à obra no campo "Projeto ou obra" de cada cadastro.',
    ],
  },
  {
    id: 'relatorios', title: 'Relatórios gerenciais', who: 'coordenador', link: '/relatorios',
    intro: '11 relatórios com filtros e exportação em Excel e PDF.',
    steps: [
      'Escolha o relatório, o período e os filtros (colaborador, projeto, categoria, prioridade).',
      'Clique em "Gerar" para ver na tela, ou em "Exportar Excel" / "Exportar PDF".',
    ],
  },
  {
    id: 'configuracoes', title: 'Configurações', who: 'coordenador', link: '/configuracoes',
    intro: 'Parâmetros do sistema. Fornecedores e transportadoras podem ser cadastrados por todos.',
    steps: [
      'Fornecedores e transportadoras: cadastro com CNPJ, contato e código no ERP.',
      'Categorias e prioridades: nomes, cores, complexidade e peso usados nos indicadores.',
      'Alertas: quantos dias de antecedência para cada aviso (vencimentos, itens sem atualização, NF não lançada).',
      'Integrações: situação do ERP Sankhya e dos canais de e-mail/Teams.',
      'Backup: o sistema faz um backup diário automático; você pode gerar e baixar um backup a qualquer momento.',
      'Auditoria: consulte quem alterou o quê e quando, filtrando por usuário, tipo e período.',
    ],
  },
  {
    id: 'rotina-sugerida', title: 'Rotina sugerida', who: 'todos', link: null,
    intro: 'Um roteiro simples para tirar o máximo do sistema.',
    steps: [
      'Comprador, ao chegar: abra "Minha central do dia", resolva atrasadas e vencimentos de hoje, faça os follow-ups programados.',
      'Durante o dia: registre cada contato com fornecedor no próprio pedido, frete ou locação; atualize o status das tarefas no Kanban.',
      'Ao sair: preencha o diário de bordo e clique em "Encerrar meu dia".',
      'Coordenador, diariamente: veja o Dashboard (gargalos), aprove solicitações de prazo e confira as notificações.',
      'Coordenador, semanalmente: Desempenho, pedidos sem atualização, NFs não lançadas e locações vencendo.',
    ],
  },
];

export const WHO_LABEL = { todos: 'Todos', colaborador: 'Colaborador', coordenador: 'Coordenador' };
