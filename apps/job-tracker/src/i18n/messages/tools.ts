import type {
  ApplyAnswerSource,
  ApplyProvider,
  ApplyRunStatus,
} from '../../services/types/applyRun';
import type { FactCategory, FactSensitivity } from '../../services/types/facts';
import type { IngestionRunStatus } from '../../services/types/ingestion';

export interface ToolsMessages {
  skills: {
    title: string;
    skillColumn: string;
    groupColumn: string;
    addSkill: string;
    empty: string;
    nameRequired: string;
    duplicateName: string;
    save: string;
    labelsTitle: string;
    labelsDescription: string;
    entityColumn: string;
    kindSkill: string;
    kindGroup: string;
    saveLabels: string;
    tabGroups: string;
    groupsTitle: string;
    groupNameColumn: string;
    groupSkillsColumn: string;
    addGroup: string;
    groupsEmpty: string;
    groupNameRequired: string;
    invalidGroupName: string;
    duplicateGroup: string;
    groupInUseHint: string;
    saveGroups: string;
  };

  facts: {
    title: string;
    description: string;
    keyColumn: string;
    categoryColumn: string;
    valueColumn: string;
    sensitivityColumn: string;
    addFact: string;
    empty: string;
    save: string;
    keyRequired: string;
    invalidKey: string;
    duplicateKey: string;
    valueRequired: string;
    categories: Record<FactCategory, string>;
    sensitivities: Record<FactSensitivity, string>;
  };

  apply: {
    title: string;
    allStatuses: string;
    empty: string;
    reviewTitle: string;
    notFound: string;
    almostApply: string;
    almostApplying: string;
    status: Record<ApplyRunStatus, string>;
    providers: Record<ApplyProvider, string>;
    sources: Record<ApplyAnswerSource, string>;
    columns: {
      job: string;
      company: string;
      provider: string;
      status: string;
      updated: string;
      attempt: string;
    };
    review: {
      answersTitle: string;
      artifactsTitle: string;
      required: string;
      optional: string;
      uncategorized: string;
      noFields: string;
      approve: string;
      markSubmitted: string;
      reject: string;
      saveAnswers: string;
      redraft: string;
      redraftField: string;
      copy: string;
      copied: string;
      retry: string;
      fillManually: string;
      runError: string;
      result: string;
      submittedAt: string;
      latestRun: string;
      viewRun: string;
      approveHint: string;
      approvedHint: string;
      genericNotice: string;
      tailoringTitle: string;
      tailoringHint: string;
      fillWithExtension: string;
      fillWithExtensionHint: string;
      openApplication: string;
      awaitingFillHint: string;
      fillingHint: string;
      filledHint: string;
    };
  };

  settings: {
    title: string;
    description: string;
    filtersTitle: string;
    filtersDescription: string;
    levels: string;
    areas: string;
    locations: string;
    locationsHint: string;
    remoteOnly: string;
    noPortfolio: string;
    openPortfolio: string;
  };

  ingestion: {
    title: string;
    runAll: string;
    running: string;
    jobsBySource: string;
    runsTitle: string;
    noRuns: string;
    noRunsForSource: string;
    showAllSources: string;
    columns: {
      started: string;
      source: string;
      status: string;
      fetched: string;
      inserted: string;
      updated: string;
      failed: string;
      error: string;
    };
    status: Record<IngestionRunStatus, string>;
  };
}
