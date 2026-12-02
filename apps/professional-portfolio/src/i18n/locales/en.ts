import { defineMessages, type Translation } from '../../types/i18n';

const en: Translation = {
  navigation: {
    home: 'Home',
    footerLabel: 'Footer navigation',
    skipToContent: 'Skip to content',
    toggleMenu: 'Toggle menu',
    switchToEnglish: 'Switch to English',
    switchToPortuguese: 'Switch to Portuguese',
    switchToDarkMode: 'Switch to dark mode',
    switchToLightMode: 'Switch to light mode',
  },

  links: {
    github: 'GitHub',
    linkedin: 'LinkedIn',
    demo: 'Demo',
    liveDemo: 'Live Demo',
  },

  home: {
    name: 'Cássio dos Santos Sousa',
    title: 'Senior Software Engineer',
    username: 'cassiossousa',
  },

  workExperience: {
    title: 'Work Experience',
    present: 'Present',
  },

  skills: {
    title: 'Technical Skills',
    frontend: 'Frontend',
    backend: 'Backend',
    databases: 'Databases',
    distributed: 'Distributed Systems',
    cloud: 'Cloud & Infrastructure',
    testing: 'Testing & Observability',
    aiTools: 'AI Tools',
  },

  resume: {
    title: 'Resume',
    printAction: 'Print / Save as PDF',
    summaryTitle: 'Professional Summary',
    experienceTitle: 'Work Experience',
    educationTitle: 'Education',
    certificationsTitle: 'Certifications',
    languagesTitle: 'Languages',
  },

  errors: {
    contentUnavailable:
      'Content is temporarily unavailable. Please try again later.',
  },

  footer: {
    contentUpdated: 'Content last updated {date}',
  },

  projects: {
    title: 'Projects',
    notFound: 'Project not found',
    backToProjects: 'Back to projects',
    highlights: 'Highlights',
    stars: 'stars',
  },
};

export default defineMessages(en);
