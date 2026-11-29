import type {
  ResumePdfDocument,
  ResumePdfViewerLabels,
} from '@career-hub/ui/components';
import type { Translation } from '../../types/i18n';
import type { Project } from '../../types/project';
import { collectSkillGroups } from '../skills';
import type { WorkRole } from '../work-experience/workModel';

export interface ResumeLanguageLabel {
  name: string;
  proficiency?: string | undefined;
}

export interface PortfolioResumeDocumentInput {
  roles: WorkRole[];
  projects: Project[];
  languages: ResumeLanguageLabel[];
  messages: Translation;
}

function projectHighlights(project: Project): string[] {
  if (project.highlights?.length) return project.highlights;
  return project.summary?.slice(0, 3) ?? [];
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
  roles,
  projects,
  languages,
  messages,
}: PortfolioResumeDocumentInput): ResumePdfDocument {
  return {
    schemaVersion: 1,
    basics: {
      fullName: messages.home.name,
      headline: messages.home.title,
      subtitle: messages.home.subtitle,
      links: [
        {
          label: messages.links.github,
          url: `https://github.com/${messages.home.username}`,
        },
        {
          label: messages.links.linkedin,
          url: `https://www.linkedin.com/in/${messages.home.username}`,
        },
      ],
    },
    summary: messages.resume.summary,
    experience: roles.map((role) => ({
      company: role.company,
      role: role.title,
      location: role.location,
      period: role.period,
      bullets: role.bullets.map((bullet) => bullet.line),
    })),
    projects: projects
      .filter((project) => project.topics?.includes('resume'))
      .map((project) => ({
        title: project.title,
        technologies: project.technologies,
        repoUrl: project.repo,
        demoUrl: project.demo,
        highlights: projectHighlights(project),
      })),
    skillGroups: collectSkillGroups(roles, projects).map((group) => ({
      category: messages.skills[group.category],
      items: group.items,
    })),
    languages: languages
      .filter((language) => language.name.trim() !== '')
      .map((language) => ({
        name: language.name,
        proficiency: language.proficiency,
      })),
  };
}
