import type { ProfileFact } from '../../services/types/facts';
import { daysAgo } from './seedShared';

function factSeed(
  key: string,
  category: ProfileFact['category'],
  value: string,
  sensitivity: ProfileFact['sensitivity'] = 'normal',
): ProfileFact {
  return {
    key,
    category,
    value,
    sensitivity,
    createdAt: daysAgo(30),
    updatedAt: daysAgo(1),
  };
}

export const seedProfileFacts: ProfileFact[] = [
  factSeed('full_name', 'identity', 'Ada Lovelace', 'pii'),
  factSeed('email', 'contact', 'ada@example.com', 'pii'),
  factSeed(
    'work_authorization',
    'work_authorization',
    'Authorized to work in Brazil',
  ),
  factSeed('requires_sponsorship', 'work_authorization', 'No'),
  factSeed('salary_expectation', 'compensation', 'BRL 20,000/month'),
  factSeed('work_arrangement', 'logistics', 'Remote only'),
  factSeed('linkedin_url', 'links', 'https://linkedin.com/in/ada-lovelace'),
];
