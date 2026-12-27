import type { Locale } from '@/types/locale';

export const core = {
  navigation: {
    dashboard: 'Painel',
    jobs: 'Vagas',
    applications: 'Candidaturas',
    portfolio: 'Portfólio',
    skills: 'Habilidades',
    facts: 'Dados de candidatura',
    apply: 'Candidatar',
    settings: 'Configurações',
    ingestion: 'Ingestão',
    switchToEnglish: 'EN - Mudar para Inglês',
    switchToPortuguese: 'PT - Mudar para Português',
    addJob: 'Adicionar Vaga',
    menu: 'Abrir menu de navegação',
    mainNav: 'Navegação principal',
    skipToContent: 'Pular para o conteúdo',
    mockData: 'Dados simulados',
    mockDataOn: 'Ativado - dados falsos',
    mockDataOff: 'Desativado - API real',
    switchToDarkMode: 'Mudar para modo escuro',
    switchToLightMode: 'Mudar para modo claro',
    groups: {
      overview: 'Visão geral',
      pipeline: 'Pipeline',
      content: 'Conteúdo',
      system: 'Sistema',
    },
    breadcrumbs: 'Trilha de navegação',
    guestUser: 'Convidado',
    account: 'Conta',
    signOut: 'Sair',
    demoModeNote: 'Modo demo - os dados ficam apenas neste navegador',
  },

  dashboard: {
    title: 'Painel de Rastreamento de Vagas',
    totalJobs: 'Total de Vagas',
    jobsToday: 'Vagas Hoje',
    jobsThisWeek: 'Vagas Esta Semana',
    jobsThisMonth: 'Vagas Este Mês',
    activeApplications: 'Candidaturas ativas',
    filterBar: {
      level: 'Nível',
      location: 'Localização',
      area: 'Área',
      remoteOnly: 'Apenas Remoto',
      maxAgeDays: 'Idade Máxima (dias)',
      search: 'Buscar',
      reset: 'Limpar',
      useProfileFilters: 'Usar Filtros do Perfil',
      allOption: 'Todas',
      ageOptions: {
        oneDay: '24 horas',
        sevenDays: '7 dias',
        thirtyDays: '30 dias',
        ninetyDays: '90 dias',
      },
    },
    recommendations: {
      title: 'Vagas Recomendadas',
      noRecommendations: 'Nenhuma vaga recomendada no momento.',
      noStrongMatches:
        'Nenhuma vaga atinge sua nota mínima de compatibilidade ainda. Reduza-a em Configurações ou volte após novas vagas.',
      viewAll: 'Ver todas as vagas',
    },
    pipeline: {
      title: 'Pipeline de Candidaturas',
      noApplications: 'Nenhuma candidatura ainda',
    },
    followUps: {
      title: 'Follow-ups pendentes',
      empty: 'Nenhum follow-up pendente. Tudo quieto.',
      viewAll: 'Ver todas as candidaturas',
    },
  },

  common: {
    loading: 'Carregando...',
    saving: 'Salvando...',
    saved: 'Salvo',
    error: 'Ocorreu um erro.',
    notFound: 'Página não encontrada.',
    retry: 'Tentar novamente',
    save: 'Salvar',
    cancel: 'Cancelar',
    close: 'Fechar',
    collapse: 'Recolher',
    delete: 'Excluir',
    add: 'Adicionar',
    edit: 'Editar',
    view: 'Visualizar',
    back: 'Voltar',
    next: 'Próximo',
    deleteItem: 'Excluir {item}',
    moveUp: 'Mover para cima',
    moveDown: 'Mover para baixo',
    undo: 'Desfazer',
    discardTitle: 'Descartar alterações?',
    discardBody:
      'Você tem alterações não salvas. Se sair agora, elas serão perdidas.',
    discardConfirm: 'Descartar',
    locales: {
      en: 'Inglês',
      'pt-BR': 'Português',
    } satisfies Record<Locale, string>,
    errors: {
      unauthorized:
        'A API rejeitou a requisição - a chave de API está ausente ou é inválida. Verifique a configuração de ambiente local.',
      unreachable:
        'Não foi possível alcançar o servidor da API. Verifique se ele está em execução.',
    },
  },

  commandPalette: {
    openLabel: 'Abrir paleta de comandos',
    dialogLabel: 'Paleta de comandos',
    placeholder: 'Buscar vagas, candidaturas e páginas…',
    groups: {
      pages: 'Páginas',
      actions: 'Ações',
      jobs: 'Vagas',
      applications: 'Candidaturas',
    },
    noResults: 'Nenhum resultado encontrado.',
  },

  onboarding: {
    dialogLabel: 'Bem-vindo ao Job Tracker',
    skip: 'Pular',
    next: 'Próximo',
    getStarted: 'Começar',
    stepLabel: 'Etapa {current} de {total}',
    steps: {
      welcome: {
        title: 'Acompanhe sua busca de emprego em um só lugar',
        body: 'O Job Tracker mantém suas vagas, candidaturas e envios organizados para que nada passe despercebido.',
      },
      pipeline: {
        title: 'Da vaga à oferta',
        body: 'Salve vagas, avance candidaturas pelo seu funil e registre entrevistas e follow-ups ao longo do caminho.',
      },
      apply: {
        title: 'Candidate-se com confiança',
        body: 'Gere respostas personalizadas para cada candidatura, revise antes de enviar e acompanhe cada envio.',
      },
    },
  },
};
