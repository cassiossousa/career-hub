import type { Locale } from '@/types/locale';

export const core = {
  navigation: {
    dashboard: 'Dashboard',
    jobs: 'Job openings',
    applications: 'Applications',
    portfolio: 'Portfolio',
    skills: 'Skills',
    facts: 'Application facts',
    apply: 'Apply',
    settings: 'Settings',
    ingestion: 'Ingestion',
    switchToEnglish: 'EN - Switch to English',
    switchToPortuguese: 'PT - Switch to Portuguese',
    addJob: 'Add Job',
    menu: 'Open navigation menu',
    mainNav: 'Main navigation',
    skipToContent: 'Skip to content',
    mockData: 'Mock data',
    mockDataOn: 'On - fake data',
    mockDataOff: 'Off - real API',
    switchToDarkMode: 'Switch to dark mode',
    switchToLightMode: 'Switch to light mode',
    groups: {
      overview: 'Overview',
      pipeline: 'Pipeline',
      content: 'Content',
      system: 'System',
    },
    breadcrumbs: 'Breadcrumb',
    guestUser: 'Guest',
    account: 'Account',
    signOut: 'Sign out',
    demoModeNote: 'Demo mode - data stays in this browser',
  },

  dashboard: {
    title: 'Job Tracker Dashboard',
    totalJobs: 'Total Jobs',
    jobsToday: 'Jobs Today',
    jobsThisWeek: 'Jobs This Week',
    jobsThisMonth: 'Jobs This Month',
    activeApplications: 'Active applications',
    filterBar: {
      level: 'Level',
      location: 'Location',
      area: 'Area',
      remoteOnly: 'Remote Only',
      maxAgeDays: 'Max Age (days)',
      search: 'Search',
      reset: 'Reset',
      useProfileFilters: 'Use Profile Filters',
      allOption: 'All',
      ageOptions: {
        oneDay: '24 hours',
        sevenDays: '7 days',
        thirtyDays: '30 days',
        ninetyDays: '90 days',
      },
    },
    recommendations: {
      title: 'Recommended Jobs',
      noRecommendations: 'No recommended jobs at the moment.',
      noStrongMatches:
        'No jobs clear your minimum match score yet. Lower it in Settings or check back after new postings.',
      viewAll: 'View all jobs',
    },
    pipeline: {
      title: 'Application Pipeline',
      noApplications: 'No applications yet',
    },
    followUps: {
      title: 'Follow-ups due',
      empty: 'No follow-ups due. Nice and quiet.',
      viewAll: 'View all applications',
    },
  },

  common: {
    loading: 'Loading...',
    saving: 'Saving...',
    saved: 'Saved',
    error: 'An error occurred.',
    notFound: 'Page not found.',
    retry: 'Retry',
    save: 'Save',
    cancel: 'Cancel',
    close: 'Close',
    collapse: 'Collapse',
    delete: 'Delete',
    add: 'Add',
    edit: 'Edit',
    view: 'View',
    back: 'Back',
    next: 'Next',
    deleteItem: 'Delete {item}',
    undo: 'Undo',
    discardTitle: 'Discard changes?',
    discardBody:
      'You have unsaved changes. If you leave now, they will be lost.',
    discardConfirm: 'Discard',
    locales: {
      en: 'English',
      'pt-BR': 'Português',
    } satisfies Record<Locale, string>,
    errors: {
      unauthorized:
        'The API rejected the request - the API key is missing or invalid. Check your local environment configuration.',
      unreachable: 'Could not reach the API server. Make sure it is running.',
    },
  },

  commandPalette: {
    openLabel: 'Open command palette',
    dialogLabel: 'Command palette',
    placeholder: 'Search jobs, applications, and pages…',
    groups: {
      pages: 'Pages',
      actions: 'Actions',
      jobs: 'Jobs',
      applications: 'Applications',
    },
    noResults: 'No results found.',
  },

  onboarding: {
    dialogLabel: 'Welcome to Job Tracker',
    skip: 'Skip',
    next: 'Next',
    getStarted: 'Get started',
    stepLabel: 'Step {current} of {total}',
    steps: {
      welcome: {
        title: 'Track your job search in one place',
        body: 'Job Tracker keeps your openings, applications, and apply runs organized so nothing slips through the cracks.',
      },
      pipeline: {
        title: 'From opening to offer',
        body: 'Save job openings, move applications through your pipeline, and log interviews and follow-ups as you go.',
      },
      apply: {
        title: 'Apply with confidence',
        body: 'Generate tailored answers for each application, review them before submitting, and track every run.',
      },
    },
  },
};
