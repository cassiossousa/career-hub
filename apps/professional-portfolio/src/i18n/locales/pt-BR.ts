import type { Translation } from '../../types/i18n';

const pt: Translation = {
  navigation: {
    home: 'Início',
    footerLabel: 'Navegação do rodapé',
    skipToContent: 'Pular para o conteúdo',
    toggleMenu: 'Alternar menu',
    switchToEnglish: 'Mudar para inglês',
    switchToPortuguese: 'Mudar para português',
    switchToDarkMode: 'Mudar para modo escuro',
    switchToLightMode: 'Mudar para modo claro',
  },

  links: {
    github: 'GitHub',
    linkedin: 'LinkedIn',
    demo: 'Demonstração',
    liveDemo: 'Demonstração ao vivo',
  },

  home: {
    name: 'Cássio dos Santos Sousa',
    title: 'Engenheiro de Software Sênior',
    username: 'cassiossousa',
  },

  workExperience: {
    title: 'Experiência Profissional',
    present: 'Presente',
  },

  skills: {
    title: 'Competências Técnicas',
    frontend: 'Frontend',
    backend: 'Backend',
    'database-systems': 'Sistemas de Bancos de Dados',
    distributed: 'Sistemas Distribuídos',
    cloud: 'Cloud & Infraestrutura',
    testing: 'Testes & Observabilidade',
    tooling: 'Ferramentas',
    observability: 'Observabilidade',
    'ai-tools': 'Ferramentas de IA',
  },

  resume: {
    title: 'Currículo',
    printAction: 'Imprimir / Salvar como PDF',
    summaryTitle: 'Resumo Profissional',
    experienceTitle: 'Experiência Profissional',
    educationTitle: 'Formação',
    certificationsTitle: 'Certificações',
    languagesTitle: 'Idiomas',
    zoom: {
      group: 'Zoom',
      zoomIn: 'Ampliar',
      zoomOut: 'Reduzir',
      fit: 'Ajustar',
    },
    projectLayout: {
      group: 'Layout da seção de projetos',
      single: 'Coluna única',
      columns: 'Duas colunas',
    },
    margins: {
      group: 'Margens da página',
      leftMargin: 'Margem esquerda',
      rightMargin: 'Margem direita',
      topMargin: 'Margem superior',
      bottomMargin: 'Margem inferior',
      verticalGroup: 'Margens verticais da página',
      reset: 'Redefinir margens',
      menu: 'Mais opções',
    },
  },

  footer: {
    contentUpdated: 'Conteúdo atualizado pela última vez em {date}',
  },

  projects: {
    title: 'Projetos',
    notFound: 'Projeto não encontrado',
    backToProjects: 'Voltar aos projetos',
    highlights: 'Destaques',
    stars: 'estrelas',
  },
};

export const dictionary = pt;
