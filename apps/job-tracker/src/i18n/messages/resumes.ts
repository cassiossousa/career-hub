import type { LinkKind } from '../../services/types/portfolio';
import type { TailoringGuidance } from '../../services/types/tailoring';

export interface ResumesMessages {
  resumes: {
    title: string;
    locale: string;
    seededNotice: string;
    locked: string;
    lockedError: string;
    addItem: string;
    preview: {
      title: string;
      repository: string;
      demo: string;
      downloadPdf: string;
    };
    sections: {
      basics: string;
      summary: string;
      experience: string;
      projects: string;
      skillGroups: string;
      education: string;
      certifications: string;
      languages: string;
    };
    basics: {
      fullName: string;
      headline: string;
      subtitle: string;
      location: string;
      links: string;
      linkKind: string;
      linkUrl: string;
      linkLabel: string;
      addLink: string;
      reorderLink: string;
      linkKinds: Record<LinkKind, string>;
    };
    experience: {
      add: string;
      addBullet: string;
      company: string;
      role: string;
      location: string;
      start: string;
      end: string;
      present: string;
      bullets: string;
      bulletText: string;
      skills: string;
    };
    education: {
      add: string;
      institution: string;
      degree: string;
      fieldOfStudy: string;
      start: string;
      end: string;
      details: string;
    };
    certifications: {
      add: string;
      name: string;
      issuer: string;
      url: string;
      year: string;
    };
    languages: {
      add: string;
      name: string;
      proficiency: string;
    };
    projects: {
      add: string;
      slug: string;
      title: string;
      summary: string;
      highlights: string;
      addHighlight: string;
      reorderHighlight: string;
      repoUrl: string;
      demoUrl: string;
      technologies: string;
    };
    skillGroups: {
      add: string;
      category: string;
      items: string;
    };
    tailoring: {
      title: string;
      guidance: Record<TailoringGuidance, string>;
      missingTerms: string;
      suggestedSkillTerms: string;
      unmetRequirements: string;
      tailorButton: string;
      draftTitle: string;
      draftNote: string;
      guardPassed: string;
      guardFailed: string;
      violations: string;
      useDraft: string;
      discardDraft: string;
    };
  };

  portfolio: {
    title: string;
    noDocumentForLocale: string;
    locale: string;
    sections: {
      basics: string;
      summary: string;
      experience: string;
      projects: string;
      languages: string;
    };
    languages: {
      add: string;
      language: string;
      proficiency: string;
      nameFor: string;
      proficiencyFor: string;
    };
    save: string;
  };
}
