export const LOCALES = ['en', 'pt-BR'] as const;

export type Locale = (typeof LOCALES)[number];

// Define translation structure
export interface Translation {
  navigation: {
    home: string;
    footerLabel: string;
    toggleMenu: string;
    switchToEnglish: string;
    switchToPortuguese: string;
    switchToDarkMode: string;
    switchToLightMode: string;
    skipToContent: string;
  };

  links: {
    github: string;
    linkedin: string;
    demo: string;
    liveDemo: string;
  };

  home: {
    name: string;
    title: string;
    subtitle: string;
    username: string;
  };

  workExperience: {
    title: string;
    present: string;
  };

  skills: {
    title: string;
    frontend: string;
    backend: string;
    databases: string;
    distributed: string;
    cloud: string;
    testing: string;
  };

  resume: {
    title: string;
    printAction: string;
    summaryTitle: string;
    summary: string;
    experienceTitle: string;
    educationTitle: string;
    certificationsTitle: string;
    languagesTitle: string;
    languages: {
      portuguese: { name: string; proficiency: string };
      english: { name: string; proficiency: string };
    };
  };

  projects: {
    title: string;
    description: string;
    notFound: string;
    backToProjects: string;
    highlights: string;
    stars: string;
  };
}

export function defineMessages(messages: Translation) {
  return messages;
}

export function yearsSince(givenYear: number): number {
  const currentYear = new Date().getFullYear();
  return currentYear - givenYear;
}
