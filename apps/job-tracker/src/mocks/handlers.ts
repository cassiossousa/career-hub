// MSW handler composition root - domain handler arrays live in the
// sibling mock*.ts modules; ordering preserves the original single-file
// sequence (literal segments before :id params where they shared a shape).
import { HttpResponse, http } from 'msw/http';
import { applicationHandlers } from './mockApplications';
import { applyHandlers } from './mockApplyRoutes';
import { contactHandlers } from './mockContacts';
import { coverLetterHandlers } from './mockCoverLetter';
import { factHandlers } from './mockFacts';
import { ingestionHandlers } from './mockIngestion';
import { interviewHandlers } from './mockInterviews';
import { jobAnnotationHandlers } from './mockJobAnnotations';
import { jobStatsHandlers } from './mockJobStats';
import { jobCollectionHandlers, jobItemHandlers } from './mockJobs';
import {
  matchApplicationHandlers,
  matchJobHandlers,
  matchRankHandlers,
} from './mockMatch';
import { offerHandlers } from './mockOffers';
import { portfolioHandlers } from './mockPortfolio';
import { applicationResumeHandlers, resumeHandlers } from './mockResumes';
import { salaryBenchmarkHandlers } from './mockSalaryBenchmark';
import { skillGroupHandlers } from './mockSkillGroups';
import { skillHandlers } from './mockSkills';

export const handlers = [
  ...ingestionHandlers,
  ...jobStatsHandlers,
  ...jobCollectionHandlers,
  ...matchJobHandlers,
  ...jobItemHandlers,
  ...jobAnnotationHandlers,
  ...applicationHandlers,
  ...matchApplicationHandlers,
  ...salaryBenchmarkHandlers,
  ...applicationResumeHandlers,
  ...interviewHandlers,
  ...contactHandlers,
  ...offerHandlers,
  ...coverLetterHandlers,
  ...matchRankHandlers,
  ...resumeHandlers,
  ...portfolioHandlers,
  ...skillHandlers,
  ...factHandlers,
  ...skillGroupHandlers,
  ...applyHandlers,
];

// Appended last by the browser worker in production builds only: any /api/*
// request without a real handler fails as a network error, so the public demo
// can never reach the backend. First-match wins, so real handlers take
// precedence.
export const unhandledApiGuard = http.all('/api/*', () => HttpResponse.error());
