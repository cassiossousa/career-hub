// Mutable MSW mock database - single source of truth shared by every
// domain handler module. Entities are JSON-safe seeds; handlers mutate
// them in place, so resetMockData deep-copies on every test setup.
import type {
  Application,
  ApplicationEvent,
} from '../services/types/application';
import type { ApplyRun } from '../services/types/applyRun';
import type { Contact } from '../services/types/contact';
import type { CoverLetter } from '../services/types/coverLetter';
import type { ProfileFact } from '../services/types/facts';
import type { IngestionRun } from '../services/types/ingestion';
import type { Interview } from '../services/types/interview';
import type { Job } from '../services/types/job';
import type { Offer } from '../services/types/offer';
import type { Portfolio } from '../services/types/portfolio';
import type { Resume } from '../services/types/resume';
import type {
  Skill,
  SkillGroupDefinition,
  SkillGroupLabels,
} from '../services/types/skills';
import { eventsForApplication } from './seeds/applicationEvents';
import { seedApplications } from './seeds/seedApplications';
import { seedApplyArtifacts, seedApplyRuns } from './seeds/seedApplyRuns';
import { seedApplicationContacts, seedContacts } from './seeds/seedContacts';
import { seedCoverLetters } from './seeds/seedCoverLetters';
import { seedIngestionRuns } from './seeds/seedIngestionRuns';
import { seedInterviews } from './seeds/seedInterviews';
import { seedJobs } from './seeds/seedJobs';
import { seedOffers } from './seeds/seedOffers';
import { seedPortfolio } from './seeds/seedPortfolio';
import { seedProfileFacts } from './seeds/seedProfileFacts';
import { seedResume, seedResumeDraft } from './seeds/seedResume';
import {
  seedSkillGroupLabels,
  seedSkillGroups,
  seedSkills,
} from './seeds/seedSkills';

export interface MockDb {
  jobs: Job[];
  applications: Application[];
  portfolio: Portfolio | null;
  resumes: Resume[];
  skills: Skill[];
  ingestionRuns: IngestionRun[];
  interviews: Interview[];
  contacts: Contact[];
  applicationContacts: {
    applicationId: number;
    contactId: number;
    isPrimary: boolean;
  }[];
  offers: Offer[];
  coverLetters: CoverLetter[];
  profileFacts: ProfileFact[];
  applyRuns: ApplyRun[];
  skillGroupLabels: SkillGroupLabels[];
  skillGroups: SkillGroupDefinition[];
  applyArtifactTexts: Map<string, { contentType: string; text: string }>;
  applicationEvents: Map<number, ApplicationEvent[]>;
  nextJobId: number;
  nextApplicationId: number;
  nextResumeId: number;
  nextSkillId: number;
  nextIngestionRunId: number;
  nextInterviewId: number;
  nextContactId: number;
  nextOfferId: number;
  nextCoverLetterId: number;
  nextEventId: number;
  nextApplyRunId: number;
  redraftSeq: number;
}

export const mockDb: MockDb = {
  jobs: [...seedJobs],
  applications: [...seedApplications],
  portfolio: { ...seedPortfolio },
  resumes: [seedResume, seedResumeDraft],
  skills: [...seedSkills],
  ingestionRuns: [...seedIngestionRuns],
  interviews: [...seedInterviews],
  contacts: [...seedContacts],
  applicationContacts: [...seedApplicationContacts],
  offers: [...seedOffers],
  coverLetters: [...seedCoverLetters],
  profileFacts: [...seedProfileFacts],
  applyRuns: [...seedApplyRuns],
  skillGroupLabels: seedSkillGroupLabels.map((entry) => ({
    ...entry,
    labels: { ...entry.labels },
  })),
  skillGroups: seedSkillGroups.map((group) => ({ ...group })),
  applyArtifactTexts: new Map<string, { contentType: string; text: string }>(
    Object.entries(seedApplyArtifacts),
  ),
  applicationEvents: new Map<number, ApplicationEvent[]>(),
  nextJobId: 100,
  nextApplicationId: 100,
  nextResumeId: 100,
  nextSkillId: 100,
  nextIngestionRunId: 100,
  nextInterviewId: 100,
  nextContactId: 100,
  nextOfferId: 100,
  nextCoverLetterId: 100,
  nextEventId: 1000,
  nextApplyRunId: 100,
  redraftSeq: 0,
};

// Handlers mutate entities in place (Object.assign, field writes), so a
// shallow array copy would leak mutations into the shared seed objects and
// across tests. Seeds are JSON-safe - ISO strings, no Dates or Maps.
const freshSeed = <T>(seed: T): T => JSON.parse(JSON.stringify(seed)) as T;

/** @public - exported for specs/e2e; used internally. */
export function resetMockData() {
  mockDb.jobs = freshSeed(seedJobs);
  mockDb.applications = freshSeed(seedApplications);
  mockDb.portfolio = freshSeed(seedPortfolio);
  mockDb.resumes = freshSeed([seedResume, seedResumeDraft]);
  mockDb.skills = freshSeed(seedSkills);
  mockDb.ingestionRuns = freshSeed(seedIngestionRuns);
  mockDb.interviews = freshSeed(seedInterviews);
  mockDb.contacts = freshSeed(seedContacts);
  mockDb.applicationContacts = freshSeed(seedApplicationContacts);
  mockDb.offers = freshSeed(seedOffers);
  mockDb.coverLetters = freshSeed(seedCoverLetters);
  mockDb.profileFacts = freshSeed(seedProfileFacts);
  mockDb.applyRuns = freshSeed(seedApplyRuns);
  mockDb.redraftSeq = 0;
  mockDb.applyArtifactTexts.clear();
  for (const [key, value] of Object.entries(seedApplyArtifacts)) {
    mockDb.applyArtifactTexts.set(key, value);
  }
  mockDb.nextApplyRunId = 100;
  mockDb.applicationEvents.clear();
  mockDb.nextIngestionRunId = 100;
  mockDb.skillGroupLabels = seedSkillGroupLabels.map((entry) => ({
    ...entry,
    labels: { ...entry.labels },
  }));
  mockDb.skillGroups = seedSkillGroups.map((group) => ({ ...group }));
  mockDb.nextJobId = 100;
  mockDb.nextApplicationId = 100;
  mockDb.nextResumeId = 100;
  mockDb.nextSkillId = 100;
  mockDb.nextInterviewId = 100;
  mockDb.nextContactId = 100;
  mockDb.nextOfferId = 100;
  mockDb.nextCoverLetterId = 100;
  mockDb.nextEventId = 1000;
}

export function eventsForApp(applicationId: number): ApplicationEvent[] {
  const cached = mockDb.applicationEvents.get(applicationId);
  if (cached !== undefined) return cached;
  const app = mockDb.applications.find((a) => a.id === applicationId);
  const events =
    app === undefined ? [] : eventsForApplication(app, applicationId * 100);
  mockDb.applicationEvents.set(applicationId, events);
  return events;
}

export function pushAppEvent(
  applicationId: number,
  kind: ApplicationEvent['kind'],
  payload: Record<string, unknown>,
) {
  const events = eventsForApp(applicationId);
  events.push({
    id: mockDb.nextEventId++,
    kind,
    payload,
    createdAt: new Date().toISOString(),
  });
}
