import type { Contact } from '../../services/types/contact';
import {
  COMPANY_MERIDIAN_PAY,
  COMPANY_VETTA_BANK,
  daysAgo,
  TITLE_SENIOR_FRONTEND_ENGINEER,
} from './seedShared';

export const seedContacts: Contact[] = [
  {
    id: 1,
    name: 'Marina Alves',
    email: 'marina.alves@vetta.example.com',
    phone: '+55 11 90000-0001',
    linkedinUrl: 'https://linkedin.com/in/marina-alves',
    company: COMPANY_VETTA_BANK,
    role: 'Tech Recruiter',
    notes: 'Prefers async updates; fast responder.',
    createdAt: daysAgo(20),
    updatedAt: daysAgo(2),
  },
  {
    id: 2,
    name: 'Rafael Nunes',
    email: 'rafael.nunes@meridian.example.com',
    phone: null,
    linkedinUrl: null,
    company: COMPANY_MERIDIAN_PAY,
    role: 'Engineering Manager',
    notes: null,
    createdAt: daysAgo(12),
    updatedAt: daysAgo(1),
  },
  {
    id: 3,
    name: 'Beatriz Lima',
    email: 'beatriz.lima@vetta.example.com',
    phone: null,
    linkedinUrl: 'https://linkedin.com/in/beatriz-lima',
    company: COMPANY_VETTA_BANK,
    role: TITLE_SENIOR_FRONTEND_ENGINEER,
    notes: 'Referral contact - mentioned the team is hiring.',
    createdAt: daysAgo(8),
    updatedAt: daysAgo(8),
  },
];

/** applicationId -> contactId links; `isPrimary` marks the main contact. */
export const seedApplicationContacts: {
  applicationId: number;
  contactId: number;
  isPrimary: boolean;
}[] = [
  { applicationId: 1, contactId: 1, isPrimary: true },
  { applicationId: 1, contactId: 3, isPrimary: false },
  { applicationId: 5, contactId: 2, isPrimary: true },
  { applicationId: 9, contactId: 2, isPrimary: true },
];
