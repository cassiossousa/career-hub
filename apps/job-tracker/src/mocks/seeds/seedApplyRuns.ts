import type { ApplyRun } from '../../services/types/applyRun';
import { seedApplyRunsAutofill } from './applyRunsAutofill';
import { seedApplyRunsReview } from './applyRunsReview';
import { CONTENT_TYPE_TEXT_PLAIN } from './seedShared';

export const seedApplyRuns: ApplyRun[] = [
  ...seedApplyRunsReview,
  ...seedApplyRunsAutofill,
];

export const seedApplyArtifacts: Record<
  string,
  { contentType: string; text: string }
> = {
  '1:resume.txt': {
    contentType: CONTENT_TYPE_TEXT_PLAIN,
    text: 'Cassio Sousa\nSenior Frontend Engineer\n\nSUMMARY\n\nBuilds fast, accessible web apps.\n\nEXPERIENCE\n\nSenior Frontend Engineer - Vetta Bank\n- Led migration to React 19\n',
  },
  '1:cover_letter.txt': {
    contentType: CONTENT_TYPE_TEXT_PLAIN,
    text: 'Dear Waymark team,\n\nI am excited to apply for the Junior Frontend Developer role.\n\nCassio',
  },
};
