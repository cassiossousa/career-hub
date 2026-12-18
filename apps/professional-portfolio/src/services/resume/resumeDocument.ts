import type {
  ResumePdfDocument,
  ResumePdfViewerLabels,
} from '@career-hub/ui/components';
import type { Translation } from '../../types/i18n';
import type { GithubProject, SiteDocument } from '../../types/portfolioSite';
import type { WorkRole } from '../portfolio/siteMappers';

export interface PortfolioResumeDocumentInput {
  document: SiteDocument;
  roles: WorkRole[];
  projects: GithubProject[];
  messages: Translation;
}

// GitHub topics that qualify a project for the printed resume: 'featured'
// marks every portfolio-listed repo, 'resume' is the explicit opt-in.
const RESUME_PROJECT_TOPICS = ['featured', 'resume'];

function projectHighlights(project: GithubProject): string[] {
  if (project.highlights.length > 0) return project.highlights;
  return project.summary.slice(0, 3);
}

function resumeProjects(projects: GithubProject[]) {
  return projects
    .filter((project) =>
      RESUME_PROJECT_TOPICS.some((topic) => project.topics.includes(topic)),
    )
    .map((project) => ({
      title: project.title,
      technologies: project.technologies,
      repoUrl: project.repoUrl,
      demoUrl: project.demoUrl,
      highlights: projectHighlights(project),
    }));
}

// Skill-group categories arrive as catalog slugs ('database-systems');
// localized labels cover known groups and unknown slugs fall back to a
// humanized form so new catalog groups still render readably.
function skillGroupLabel(category: string, messages: Translation): string {
  const labels: Record<string, string> = messages.skills;
  return labels[category] ?? humanizeSkillCategory(category);
}

function humanizeSkillCategory(slug: string): string {
  return slug
    .split(/[-_]+/)
    .filter((word) => word.length > 0)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}

export function buildPortfolioResumePdfLabels(
  messages: Translation,
): ResumePdfViewerLabels {
  return {
    summary: messages.resume.summaryTitle,
    experience: messages.resume.experienceTitle,
    projects: messages.projects.title,
    skillGroups: messages.skills.title,
    education: messages.resume.educationTitle,
    certifications: messages.resume.certificationsTitle,
    languages: messages.resume.languagesTitle,
    repository: messages.links.github,
    demo: messages.links.demo,
  };
}

export function toPortfolioResumePdfDocument({
  document,
  roles,
  projects,
  messages,
}: PortfolioResumeDocumentInput): ResumePdfDocument {
  const { basics } = document;
  return {
    schemaVersion: 1,
    basics: {
      fullName: basics.fullName,
      headline: basics.headline,
      subtitle: basics.subtitle,
      links: basics.links.map((link) => ({
        label: link.label ?? link.url,
        url: link.url,
      })),
    },
    summary: document.summary,
    experience: roles.map((role) => ({
      company: role.company,
      role: role.title,
      location: role.location,
      period: role.period,
      bullets: role.bullets,
    })),
    projects: resumeProjects(projects),
    skillGroups: document.skillGroups.map((group) => ({
      category: skillGroupLabel(group.category, messages),
      items: group.items,
    })),
    languages: document.languages.map((language) => ({
      name: language.name,
      proficiency: language.proficiencyLabel,
    })),
  };
}
