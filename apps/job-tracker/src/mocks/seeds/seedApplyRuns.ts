import type { ApplyRun } from '../../services/types/applyRun';
import { seedApplyRunsBatch1 } from './applyRunsBatch1';
import { seedApplyRunsBatch2 } from './applyRunsBatch2';
import { CONTENT_TYPE_TEXT_PLAIN } from './seedShared';

export const seedApplyRuns: ApplyRun[] = [
  ...seedApplyRunsBatch1,
  ...seedApplyRunsBatch2,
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
