import type { Resume } from '../../services/types/resume';
import { enContent } from './seedPortfolio';
import { daysAgo } from './seedShared';

export const seedResume: Resume = {
  id: 1,
  applicationId: 1,
  locale: 'en',
  summary: 'Senior Frontend Engineer with 8 years building React products.',
  basics: enContent.basics,
  experience: enContent.experience ?? [],
  education: [
    {
      institution: 'Universidade de São Paulo',
      degree: 'B.Sc. Computer Science',
      fieldOfStudy: 'Software Engineering',
      start: '2013-02',
      end: '2017-12',
      details: null,
    },
  ],
  certifications: [
    {
      name: 'AWS Certified Developer',
      issuer: 'Amazon',
      url: null,
      year: 2022,
    },
  ],
  languages: [
    { name: 'Portuguese', proficiency: 'Native' },
    { name: 'English', proficiency: 'C1' },
  ],
  projects: enContent.projects ?? [],
  skillGroups: enContent.skillGroups ?? [],
  submittedAt: null,
  createdAt: daysAgo(2),
  updatedAt: daysAgo(2),
};

// Draft resume for the 'saved' application - stays editable (not locked).
export const seedResumeDraft: Resume = {
  ...seedResume,
  id: 2,
  applicationId: 10,
  locale: 'pt-BR',
  summary: 'Engenheiro Frontend Sênior com 8 anos construindo produtos React.',
  createdAt: daysAgo(1),
  updatedAt: daysAgo(1),
};
