import type { PluralMessage } from '@career-hub/i18n';
import type {
  ApplicationEventKind,
  ApplicationStatus,
} from '../../services/types/application';
import type {
  InterviewMode,
  InterviewOutcome,
} from '../../services/types/interview';
import type { OfferStatus } from '../../services/types/offer';

export interface ApplicationsMessages {
  applications: {
    title: string;
    noApplications: string;
    status: Record<ApplicationStatus, string>;
    appliedAt: string;
    statusChangedAt: string;
    notes: string;
    advanceTo: string;
    advanceConfirmTitle: string;
    advanceConfirmBody: string;
    reasonLabel: string;
    viewTable: string;
    viewList: string;
    viewBoard: string;
    selectAll: string;
    selectRow: string;
    moveTo: string;
    selectedCount: PluralMessage;
    bulkAdvanceLabel: PluralMessage;
    moveSelected: string;
    exportCsv: string;
    exportJson: string;
    statusLabel: string;
    jobColumn: string;
    jobFallback: string;
    company: string;
    followUp: string;
    viewApplication: string;
    filterAll: string;
    followUpDue: string;
    followUpUpcoming: string;
    markStaleNoResponse: string;
    quietDays: PluralMessage;
  };

  applicationHub: {
    tabs: {
      overview: string;
      resume: string;
      coverLetter: string;
      interviews: string;
      contacts: string;
      offers: string;
      activity: string;
    };
    overview: {
      company: string;
      appliedAt: string;
      statusChangedAt: string;
      followUp: string;
      followUpHint: string;
      notes: string;
      save: string;
    };
    coverLetter: {
      empty: string;
      locale: string;
      subject: string;
      body: string;
      save: string;
      delete: string;
      bodyRequired: string;
    };
    interviews: {
      empty: string;
      add: string;
      scheduledAt: string;
      duration: string;
      minutes: string;
      mode: string;
      outcome: string;
      roundLabel: string;
      location: string;
      notes: string;
      delete: string;
      modes: Record<InterviewMode, string>;
      outcomes: Record<InterviewOutcome, string>;
    };
    contacts: {
      empty: string;
      name: string;
      role: string;
      email: string;
      company: string;
      primary: string;
      linkExisting: string;
      createNew: string;
      attach: string;
      detach: string;
      save: string;
      nameRequired: string;
    };
    offers: {
      empty: string;
      add: string;
      currency: string;
      salaryMin: string;
      salaryMax: string;
      equity: string;
      benefits: string;
      status: string;
      decidedAt: string;
      notes: string;
      delete: string;
      statuses: Record<OfferStatus, string>;
      currencyRequired: string;
    };
    activity: {
      empty: string;
      kinds: Record<ApplicationEventKind, string>;
    };
  };
}
