import { resumeViewerChromeLabels } from '@career-hub/ui/components';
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
    zoom: resumeViewerChromeLabels['pt-BR'].zoom,
    projectLayout: resumeViewerChromeLabels['pt-BR'].projectLayout,
    margins: resumeViewerChromeLabels['pt-BR'].margins,
    outputMode: resumeViewerChromeLabels['pt-BR'].outputMode,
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
