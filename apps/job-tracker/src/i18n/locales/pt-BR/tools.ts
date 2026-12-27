import type {
  ApplyAnswerSource,
  ApplyRunStatus,
} from '@/services/types/applyRun';
import type { FactCategory, FactSensitivity } from '@/services/types/facts';
import type { IngestionRunStatus } from '@/services/types/ingestion';

export const tools = {
  skills: {
    title: 'Habilidades',
    description:
      'Gerencie o catálogo de habilidades, grupos e rótulos usados em matching e currículos.',
    skillColumn: 'Habilidade',
    groupColumn: 'Grupo',
    addSkill: 'Adicionar habilidade',
    empty: 'Nenhuma habilidade ainda - adicione a primeira.',
    nameRequired: 'Toda habilidade salva precisa de um nome.',
    duplicateName: 'Os nomes das habilidades devem ser únicos.',
    save: 'Salvar Habilidades',
    labelsTitle: 'Rótulos e localização',
    labelsDescription:
      'Nomes de exibição opcionais por idioma. Campos vazios usam o nome canônico.',
    entityColumn: 'Habilidade / Grupo',
    kindSkill: 'Habilidade',
    kindGroup: 'Grupo',
    saveLabels: 'Salvar Rótulos',
    tabGroups: 'Grupos',
    groupsTitle: 'Grupos de habilidades',
    groupNameColumn: 'Nome',
    groupSkillsColumn: 'Habilidades',
    addGroup: 'Adicionar grupo',
    groupsEmpty: 'Nenhum grupo ainda - adicione o primeiro.',
    groupNameRequired: 'Todo grupo salvo precisa de um nome.',
    invalidGroupName:
      'Nomes de grupo devem usar letras minúsculas, números e hífens (ex.: front-end).',
    duplicateGroup: 'Os nomes dos grupos devem ser únicos.',
    groupInUseHint: 'Remova as habilidades deste grupo antes de excluí-lo.',
    saveGroups: 'Salvar Grupos',
  },

  facts: {
    title: 'Dados de candidatura',
    description:
      'Respostas canônicas para as perguntas que empregadores fazem nos formulários de candidatura. Reutilize-as em vez de redigitar toda vez.',
    keyColumn: 'Chave',
    categoryColumn: 'Categoria',
    valueColumn: 'Resposta',
    sensitivityColumn: 'Sensibilidade',
    addFact: 'Adicionar dado',
    empty: 'Nenhum dado ainda - adicione a primeira resposta.',
    save: 'Salvar Dados',
    keyRequired: 'Todo dado precisa de uma chave.',
    invalidKey:
      'Chaves devem usar letras minúsculas, dígitos e sublinhados (ex.: work_authorization).',
    duplicateKey: 'As chaves dos dados devem ser únicas.',
    valueRequired: 'Todo dado precisa de uma resposta.',
    categories: {
      identity: 'Identidade',
      contact: 'Contato',
      work_authorization: 'Autorização de trabalho',
      compensation: 'Remuneração',
      logistics: 'Logística',
      links: 'Links',
      demographics: 'Dados demográficos',
      preferences: 'Preferências',
    } satisfies Record<FactCategory, string>,
    sensitivities: {
      normal: 'Normal',
      pii: 'Sensível (PII)',
    } satisfies Record<FactSensitivity, string>,
  },

  apply: {
    title: 'Fila de candidaturas',
    allStatuses: 'Todos os status',
    empty:
      'Nenhuma execução ainda - enfileire a partir de uma candidatura salva.',
    browseJobs: 'Explorar vagas',
    reviewTitle: 'Revisão de candidatura',
    notFound: 'Execução de candidatura não encontrada.',
    almostApply: 'Quase candidatura',
    almostApplying: 'Preparando...',
    status: {
      queued: 'Na fila',
      inspecting: 'Inspecionando',
      ready_for_review: 'Pronta para revisão',
      approved: 'Aprovada',
      awaiting_fill: 'Aguardando extensão',
      filling: 'Preenchendo...',
      filled: 'Preenchida - pronta para envio',
      submitted: 'Enviada',
      failed: 'Falhou',
      skipped: 'Ignorada',
      needs_human: 'Requer humano',
    } satisfies Record<ApplyRunStatus, string>,
    providers: {
      greenhouse: 'Greenhouse',
      lever: 'Lever',
      ashby: 'Ashby',
      workable: 'Workable',
      smartrecruiters: 'SmartRecruiters',
      solides: 'Sólides',
      generic: 'Genérico',
      unknown: 'ATS desconhecido',
    },
    sources: {
      fact: 'Dado',
      resume: 'Currículo',
      job: 'Vaga',
      cover_letter: 'Carta de apresentação',
      ai: 'Rascunho de IA',
      template: 'Rascunho de modelo',
      manual: 'Manual',
      none: 'Sem resposta',
    } satisfies Record<ApplyAnswerSource, string>,
    columns: {
      job: 'Vaga',
      company: 'Empresa',
      provider: 'ATS',
      status: 'Status',
      updated: 'Atualizado',
      attempt: 'Tentativa',
    },
    review: {
      answersTitle: 'Formulário de candidatura',
      artifactsTitle: 'Anexos',
      required: 'Obrigatório',
      optional: 'Opcional',
      uncategorized: 'Geral',
      noFields: 'Nenhum campo de formulário foi extraído nesta execução.',
      approve: 'Aprovar',
      markSubmitted: 'Marcar como enviada',
      reject: 'Rejeitar',
      saveAnswers: 'Salvar respostas',
      redraft: 'Gerar novos rascunhos de IA',
      redraftField: 'Gerar novo rascunho desta resposta',
      copy: 'Copiar',
      copied: 'Copiado',
      retry: 'Tentar novamente',
      fillManually: 'Preencher manualmente',
      runError: 'Erro da execução',
      result: 'Resultado',
      submittedAt: 'Enviado em',
      latestRun: 'Última execução automática',
      viewRun: 'Revisar execução',
      approveHint:
        'Aprovar confirma suas respostas - você ainda envia a candidatura no site do empregador.',
      approvedHint:
        'Envie a candidatura no site do empregador e depois marque como enviada aqui.',
      genericNotice:
        'Não foi possível ler o formulário do empregador - esta é uma lista genérica. Copie cada resposta para a candidatura real e marque como enviada.',
      tailoringTitle: 'Sugestões de adequação',
      tailoringHint:
        'Sobreposição de palavras-chave entre esta vaga e o currículo enviado. Enfatize os termos correspondentes e revise os requisitos não atendidos antes de aprovar.',
      fillWithExtension: 'Preencher com extensão',
      fillWithExtensionHint:
        'Entrega esta execução à extensão Almost Apply, que preenche o formulário do empregador no seu navegador logado e para antes do envio.',
      extensionInstallHint:
        'Instale a extensão Almost Apply para preencher esta candidatura automaticamente - ela para antes do botão de envio.',
      openApplication: 'Abrir candidatura',
      applyAgent: 'Preencher com agente',
      applyAgentHint:
        'Abre o apply-agent local, que preenche o formulário do empregador em uma janela real do Chrome e para antes do envio. Inicie com `npm run agent` no repositório career-hub.',
      awaitingFillHint:
        'Aguardando a extensão Almost Apply - abra a candidatura e inicie o preenchimento no popup da extensão.',
      fillingHint: 'A extensão está preenchendo o formulário de candidatura...',
      filledHint:
        'O formulário foi preenchido - revise no site do empregador, envie você mesmo e depois marque como enviada aqui.',
    },
  },

  settings: {
    title: 'Configurações',
    description: 'Preferências do aplicativo armazenadas no servidor.',
    filtersTitle: 'Filtros de vagas do perfil',
    filtersDescription:
      'Vagas que correspondem a estas regras são marcadas como compatíveis com seu perfil na ingestão.',
    levels: 'Níveis',
    areas: 'Áreas',
    locations: 'Localizações',
    locationsHint:
      'Termos separados por vírgula comparados com a localização das vagas.',
    remoteOnly: 'Somente remoto',
    recommendationsTitle: 'Vagas recomendadas',
    recommendationsDescription:
      'As recomendações do painel são ordenadas por compatibilidade com o portfólio. A nota mínima fica salva neste dispositivo.',
    minMatchScore: 'Nota mínima de compatibilidade',
    minMatchAny: 'Qualquer compatibilidade',
    minMatchFair: 'Compatibilidade boa ou melhor (50%+)',
    minMatchStrong: 'Compatibilidade forte (80%+)',
    noPortfolio:
      'Os filtros de perfil ficam no portfólio. Crie primeiro o documento do seu portfólio.',
    openPortfolio: 'Abrir Portfólio',
  },

  ingestion: {
    title: 'Ingestão de vagas',
    description:
      'Importe vagas das fontes conectadas e acompanhe o histórico de execuções.',
    runAll: 'Executar todas as fontes',
    running: 'Executando...',
    jobsBySource: 'Vagas por fonte',
    runsTitle: 'Execuções recentes',
    noRuns: 'Nenhuma execução de ingestão ainda.',
    noRunsForSource: 'Nenhuma execução recente para {source}.',
    showAllSources: 'Mostrar todas as fontes',
    columns: {
      started: 'Início',
      source: 'Fonte',
      status: 'Status',
      fetched: 'Buscadas',
      inserted: 'Inseridas',
      updated: 'Atualizadas',
      failed: 'Falhas',
      error: 'Erro',
    },
    status: {
      succeeded: 'Sucesso',
      partial: 'Parcial',
      failed: 'Falha',
    } satisfies Record<IngestionRunStatus, string>,
  },
};
