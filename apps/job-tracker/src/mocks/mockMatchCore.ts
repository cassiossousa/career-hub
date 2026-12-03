import type { Job } from '../services/types/job';
import { MATCH_ALGORITHMS, type MatchResult } from '../services/types/match';
import type {
  ExperienceBullet,
  ExperienceEntry,
  PortfolioContent,
} from '../services/types/portfolio';
import type { ResumeDocument } from '../services/types/resume';

export type SearchableDoc = PortfolioContent | ResumeDocument;

function basicsSearchParts(content: SearchableDoc): string[] {
  const basics = content.basics;
  return [
    basics.fullName,
    content.summary ?? '',
    basics.headline ?? '',
    basics.subtitle ?? '',
    ...(basics.links ?? []).map((link) => link.url),
  ];
}

function skillGroupSearchParts(content: SearchableDoc): string[] {
  const parts: string[] = [];
  for (const group of content.skillGroups ?? []) {
    parts.push(group.category, ...(group.items ?? []));
  }
  return parts;
}

function bulletSearchParts(bullet: ExperienceBullet): string[] {
  return [bullet.text, ...(bullet.skills ?? [])];
}

function experienceEntryParts(exp: ExperienceEntry): string[] {
  const parts = [exp.company, exp.role, exp.location ?? ''];
  for (const bullet of exp.bullets ?? []) {
    parts.push(...bulletSearchParts(bullet));
  }
  return parts;
}

function experienceSearchParts(content: SearchableDoc): string[] {
  return (content.experience ?? []).flatMap(experienceEntryParts);
}

function projectSearchParts(content: SearchableDoc): string[] {
  const parts: string[] = [];
  for (const project of content.projects ?? []) {
    parts.push(project.title, project.summary, ...(project.technologies ?? []));
  }
  return parts;
}

function docSearchText(content: SearchableDoc): string {
  const parts = [
    ...basicsSearchParts(content),
    ...skillGroupSearchParts(content),
    ...experienceSearchParts(content),
    ...projectSearchParts(content),
  ];
  return parts.join(' ').toLowerCase();
}

function requirementTokens(text: string): string[] {
  return text
    .toLowerCase()
    .split(/[^a-z0-9+#.]+/)
    .filter(Boolean);
}

function matchRequirement(req: Job['requirements'][number], haystack: string) {
  const matched = requirementTokens(req.text).some((token) =>
    haystack.includes(token),
  );
  return {
    text: req.text,
    weight: req.weight ?? 5,
    matched,
    score: matched ? 100 : 0,
  };
}

function weightedScore(matches: ReturnType<typeof matchRequirement>[]): number {
  const totalWeight = matches.reduce((sum, r) => sum + r.weight, 0);
  if (totalWeight === 0) return 0;
  const matchedWeight = matches
    .filter((r) => r.matched)
    .reduce((sum, r) => sum + r.weight, 0);
  return Math.round((matchedWeight / totalWeight) * 100);
}

function matchedTermTexts(
  matches: ReturnType<typeof matchRequirement>[],
  matched: boolean,
): string[] {
  return matches.filter((r) => r.matched === matched).map((r) => r.text);
}

function resolveAlgorithm(algorithm: string): MatchResult['algorithm'] {
  return (MATCH_ALGORITHMS as readonly string[]).includes(algorithm)
    ? (algorithm as MatchResult['algorithm'])
    : 'hybrid';
}

export function computeMatch(
  job: Job,
  baselineDoc: SearchableDoc,
  algorithm: string,
  baseline: MatchResult['baseline'],
): MatchResult {
  const haystack = docSearchText(baselineDoc);
  const requirementMatches = job.requirements.map((req) =>
    matchRequirement(req, haystack),
  );
  const score = weightedScore(requirementMatches);
  return {
    score,
    algorithm: resolveAlgorithm(algorithm),
    baseline,
    components: {
      keyword: score,
      tfidf: score,
      skill_coverage: score,
    },
    matchedTerms: matchedTermTexts(requirementMatches, true),
    missingTerms: matchedTermTexts(requirementMatches, false),
    requirements: requirementMatches,
  };
}
