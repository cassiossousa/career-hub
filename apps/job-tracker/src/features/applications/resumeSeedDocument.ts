import { toPortfolioLanguage } from '../../services/resumePreview';
import type { PortfolioContent } from '../../services/types/portfolio';
import type { Resume, ResumeDocument } from '../../services/types/resume';
import type { Locale } from '../../types/locale';

export function isResumeLocked(
  applicationStatus: string,
  resume: Resume | null,
): boolean {
  return applicationStatus !== 'saved' || resume?.submittedAt != null;
}

function orEmpty<T>(value: T[] | null | undefined): T[] {
  return value ?? [];
}

function resumeToDocument(resume: Resume): ResumeDocument {
  return {
    locale: resume.locale,
    summary: resume.summary,
    basics: resume.basics,
    experience: orEmpty(resume.experience),
    education: orEmpty(resume.education),
    certifications: orEmpty(resume.certifications),
    languages: orEmpty(resume.languages),
    projects: orEmpty(resume.projects),
    skillGroups: orEmpty(resume.skillGroups),
    schemaVersion: resume.schemaVersion,
  };
}

function portfolioBasics(content: PortfolioContent | undefined) {
  return content?.basics ?? { fullName: '', links: [] };
}

function portfolioSummary(
  content: PortfolioContent | undefined,
  basics: ReturnType<typeof portfolioBasics>,
): string {
  if (content?.summary !== undefined && content.summary.trim() !== '') {
    return content.summary;
  }
  return basics.headline ?? '';
}

function seededLanguages(
  content: PortfolioContent | undefined,
  locale: string,
) {
  return orEmpty(content?.languages).map((entry) =>
    toPortfolioLanguage(entry, locale),
  );
}

function seedDocumentFromPortfolio(
  documents: Record<string, PortfolioContent>,
  locale: string,
): ResumeDocument {
  const content = documents[locale] ?? Object.values(documents)[0];
  const basics = portfolioBasics(content);
  return {
    locale,
    summary: portfolioSummary(content, basics),
    basics,
    experience: orEmpty(content?.experience),
    skillGroups: orEmpty(content?.skillGroups),
    projects: orEmpty(content?.projects),
    education: [],
    certifications: [],
    languages: seededLanguages(content, locale),
  };
}

export function initialResumeDocument(
  resume: Resume | null,
  draftDocument: ResumeDocument | null,
  documents: Record<string, PortfolioContent>,
  locale: Locale,
): ResumeDocument {
  if (draftDocument !== null) return draftDocument;
  if (resume !== null) return resumeToDocument(resume);
  return seedDocumentFromPortfolio(documents, locale);
}
