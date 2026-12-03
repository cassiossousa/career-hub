import type { Locale } from '../../types/locale';

export interface CoreMessages {
  navigation: {
    dashboard: string;
    jobs: string;
    applications: string;
    portfolio: string;
    skills: string;
    facts: string;
    apply: string;
    settings: string;
    ingestion: string;
    switchToEnglish: string;
    switchToPortuguese: string;
    addJob: string;
    menu: string;
    mainNav: string;
    mockData: string;
    mockDataOn: string;
    mockDataOff: string;
    switchToDarkMode: string;
    switchToLightMode: string;
    skipToContent: string;
  };

  dashboard: {
    title: string;
    totalJobs: string;
    jobsToday: string;
    jobsThisWeek: string;
    jobsThisMonth: string;
    filterBar: {
      level: string;
      location: string;
      area: string;
      remoteOnly: string;
      maxAgeDays: string;
      search: string;
      reset: string;
      useProfileFilters: string;
      allOption: string;
      ageOptions: {
        oneDay: string;
        sevenDays: string;
        thirtyDays: string;
        ninetyDays: string;
      };
    };
    recommendations: {
      title: string;
      noRecommendations: string;
      viewAll: string;
    };
    pipeline: {
      title: string;
      noApplications: string;
    };
    followUps: {
      title: string;
      empty: string;
      viewAll: string;
    };
  };

  common: {
    loading: string;
    saving: string;
    saved: string;
    error: string;
    notFound: string;
    retry: string;
    save: string;
    cancel: string;
    close: string;
    collapse: string;
    delete: string;
    add: string;
    edit: string;
    view: string;
    back: string;
    next: string;
    deleteItem: string;
    undo: string;
    discardTitle: string;
    discardBody: string;
    discardConfirm: string;
    locales: Record<Locale, string>;
    errors: {
      unauthorized: string;
      unreachable: string;
    };
  };
}
