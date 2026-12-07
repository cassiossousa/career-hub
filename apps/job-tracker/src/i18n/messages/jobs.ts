import type { PluralMessage } from '@career-hub/i18n';
import type {
  JobArea,
  JobFilterResult,
  JobLevel,
  JobSource,
  RequirementClassification,
} from '../../services/types/job';
import type {
  MatchAlgorithm,
  MatchBaselineKind,
} from '../../services/types/match';

export interface JobsMessages {
  jobs: {
    title: string;
    noJobs: string;
    noJobsMatching: string;
    clearFilters: string;
    remote: string;
    notFound: string;
    age: {
      today: string;
      daysAgo: string;
      weeksAgo: string;
      monthsAgo: string;
    };
    filterResult: Record<JobFilterResult, string>;
    levels: Record<JobLevel, string>;
    areas: Record<JobArea, string>;
    sources: Record<JobSource, string>;
    possiblyExpired: string;
    viewPosting: string;
    viewApplication: string;
    trackedOnly: string;
    salaryRangeOnly: string;
    rankByMatch: string;
    matchScore: string;
    duplicatesTitle: string;
    saveForLater: string;
    markApplied: string;
    appliedConfirmTitle: string;
    appliedConfirmBody: string;
  };

  salaryBenchmark: {
    title: string;
    suggestedAsk: string;
    recommendedAsk: string;
    marketRange: string;
    sampleSize: PluralMessage;
    confidenceHigh: string;
    confidenceMedium: string;
    confidenceLow: string;
    confidenceNone: string;
    sources: string;
    noData: string;
    useAsFact: string;
    copyValue: string;
    copied: string;
    applySuggestion: string;
    periodAnnual: string;
    periodMonthly: string;
    periodHourly: string;
  };

  match: {
    title: string;
    score: string;
    components: string;
    matchedTerms: string;
    missingTerms: string;
    requirements: string;
    requirementMatched: string;
    requirementMissing: string;
    requirementsMet: PluralMessage;
    weightShort: string;
    scoreMeaning: string;
    moreTerms: string;
    tiers: Record<RequirementClassification, string>;
    portfolioRequired: string;
    setupPortfolio: string;
    algorithms: Record<MatchAlgorithm, string>;
    baseline: Record<MatchBaselineKind, string>;
    componentNames: Record<string, string>;
  };

  manualJobForm: {
    title: string;
    url: string;
    urlHint: string;
    jobTitle: string;
    company: string;
    location: string;
    description: string;
    salaryMin: string;
    salaryMax: string;
    remote: string;
    source: string;
    submit: string;
    submitting: string;
    salaryOrder: string;
    duplicateWarning: string;
  };
}
