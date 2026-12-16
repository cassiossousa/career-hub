// Mutable MSW mock database - single source of truth shared by every
// domain handler module. Entities are JSON-safe seeds; handlers mutate
// them in place, so resetMockData deep-copies fresh seeds on every test
// setup (and once at module load for demo mode).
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
import type { Job, JobNote } from '../services/types/job';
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
import { seedJobNotes } from './seeds/seedJobNotes';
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
  jobNotes: JobNote[];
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
  nextJobNoteId: number;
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

// Handlers mutate entities in place (Object.assign, field writes), so a
// shallow array copy would leak mutations into the shared seed objects and
// across tests. Seeds are JSON-safe - ISO strings, no Dates or Maps.
const freshSeed = <T>(seed: T): T => JSON.parse(JSON.stringify(seed)) as T;

function buildDb(): MockDb {
  return {
    jobs: freshSeed(seedJobs),
    jobNotes: freshSeed(seedJobNotes),
    applications: freshSeed(seedApplications),
    portfolio: freshSeed(seedPortfolio),
    resumes: freshSeed([seedResume, seedResumeDraft]),
    skills: freshSeed(seedSkills),
    ingestionRuns: freshSeed(seedIngestionRuns),
    interviews: freshSeed(seedInterviews),
    contacts: freshSeed(seedContacts),
    applicationContacts: freshSeed(seedApplicationContacts),
    offers: freshSeed(seedOffers),
    coverLetters: freshSeed(seedCoverLetters),
    profileFacts: freshSeed(seedProfileFacts),
    applyRuns: freshSeed(seedApplyRuns),
    skillGroupLabels: freshSeed(seedSkillGroupLabels),
    skillGroups: freshSeed(seedSkillGroups),
    applyArtifactTexts: new Map<string, { contentType: string; text: string }>(
      Object.entries(seedApplyArtifacts),
    ),
    applicationEvents: new Map<number, ApplicationEvent[]>(),
    nextJobId: 100,
    nextJobNoteId: 100,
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
}

export const mockDb: MockDb = buildDb();

/** @internal Rebuilds the in-memory mock DB from the seed fixtures; specs reset state through it. */
export function resetMockData() {
  Object.assign(mockDb, buildDb());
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
