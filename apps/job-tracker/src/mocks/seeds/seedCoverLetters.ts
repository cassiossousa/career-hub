import type { CoverLetter } from '../../services/types/coverLetter';
import { daysAgo } from './seedShared';

export const seedCoverLetters: CoverLetter[] = [
  {
    id: 1,
    applicationId: 1,
    locale: 'en',
    subject: 'Frontend Developer - Cassio Sousa',
    bodyText:
      'Dear hiring team,\n\nI am excited to apply for the Frontend Developer role at Vetta Bank. My experience building React and TypeScript products aligns closely with your needs.\n\nBest regards,\nCassio Sousa',
    createdAt: daysAgo(2),
    updatedAt: daysAgo(2),
  },
  {
    id: 2,
    applicationId: 10,
    locale: 'pt-BR',
    subject: 'Frontend Developer - Cassio Sousa',
    bodyText:
      'Prezado(a) responsável,\n\nTenho muito interesse na vaga de Frontend Developer na Ostra Health. Minha experiência com React e TypeScript se alinha ao que vocês buscam.\n\nAtenciosamente,\nCassio Sousa',
    createdAt: daysAgo(1),
    updatedAt: daysAgo(1),
  },
];
