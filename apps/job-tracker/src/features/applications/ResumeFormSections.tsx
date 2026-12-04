import { TextField } from '@mui/material';
import type { ComponentType } from 'react';
import type { FormFeedback } from '../../app/useDocumentDraft';
import { AccordionSection } from '../../components/AccordionSection/AccordionSection';
import { BasicsEditor } from '../../components/EntryEditors/BasicsEditor';
import { CertificationEditor } from '../../components/EntryEditors/CertificationEditor';
import { EducationEditor } from '../../components/EntryEditors/EducationEditor';
import { ExperienceEditor } from '../../components/EntryEditors/ExperienceEditor';
import { LanguageEditor } from '../../components/EntryEditors/LanguageEditor';
import { ProjectEditor } from '../../components/EntryEditors/ProjectEditor';
import { SkillGroupsEditor } from '../../components/EntryEditors/SkillGroupsEditor';
import { useTranslation } from '../../i18n/Provider';
import type { ResumeDocument } from '../../services/types/resume';

export interface ResumeDraft {
  doc: ResumeDocument;
  setDoc: React.Dispatch<React.SetStateAction<ResumeDocument>>;
  setBaseline: (baseline: ResumeDocument) => void;
  setFeedback: React.Dispatch<React.SetStateAction<FormFeedback | null>>;
  set: <K extends keyof ResumeDocument>(
    key: K,
    value: ResumeDocument[K],
  ) => void;
  bind: <K extends keyof ResumeDocument>(
    key: K,
  ) => (value: ResumeDocument[K]) => void;
}

function SummaryTextField({
  draft,
  locked,
}: {
  draft: ResumeDraft;
  locked: boolean;
}) {
  const { messages } = useTranslation();
  const t = messages.resumes.sections;
  return (
    <AccordionSection title={t.summary}>
      <TextField
        label={t.summary}
        value={draft.doc.summary}
        onChange={(e) => {
          draft.set('summary', e.target.value);
        }}
        required
        multiline
        rows={4}
        fullWidth
        disabled={locked}
        slotProps={{ htmlInput: { maxLength: 2000 } }}
        data-agent-id="text-field-summary"
      />
    </AccordionSection>
  );
}

interface EditorAccordionProps<V> {
  title: string;
  value: V;
  onChange: (value: V) => void;
  disabled: boolean;
  Editor: ComponentType<{
    value: V;
    onChange: (value: V) => void;
    disabled?: boolean | undefined;
  }>;
  defaultExpanded?: boolean | undefined;
  'data-agent-id'?: string | undefined;
}

function EditorAccordion<V>({
  title,
  value,
  onChange,
  disabled,
  Editor,
  defaultExpanded,
  'data-agent-id': agentId,
}: EditorAccordionProps<V>) {
  return (
    <AccordionSection title={title} defaultExpanded={defaultExpanded}>
      <Editor
        value={value}
        onChange={onChange}
        disabled={disabled}
        data-agent-id={agentId ?? 'editor'}
      />
    </AccordionSection>
  );
}

interface ResumeSectionEditorProps<V> {
  value: V;
  onChange: (value: V) => void;
  disabled?: boolean | undefined;
}

function makeResumeSection<K extends keyof ResumeDocument>(
  key: K,
  Editor: ComponentType<ResumeSectionEditorProps<ResumeDocument[K]>>,
) {
  return function ResumeSection({
    title,
    defaultExpanded,
    draft,
    locked,
  }: {
    title: string;
    defaultExpanded?: boolean | undefined;
    draft: ResumeDraft;
    locked: boolean;
  }) {
    return (
      <EditorAccordion
        title={title}
        defaultExpanded={defaultExpanded}
        value={draft.doc[key]}
        onChange={draft.bind(key)}
        disabled={locked}
        Editor={Editor}
        data-agent-id="editor-accordion-title"
      />
    );
  };
}

const BasicsSection = makeResumeSection('basics', BasicsEditor);
const ExperienceSection = makeResumeSection('experience', ExperienceEditor);
const ProjectsSection = makeResumeSection('projects', ProjectEditor);
const SkillGroupsSection = makeResumeSection('skillGroups', SkillGroupsEditor);
const EducationSection = makeResumeSection('education', EducationEditor);
const CertificationsSection = makeResumeSection(
  'certifications',
  CertificationEditor,
);
const LanguagesSection = makeResumeSection('languages', LanguageEditor);

export function ResumeDocSections({
  draft,
  locked,
}: {
  draft: ResumeDraft;
  locked: boolean;
}) {
  const { messages } = useTranslation();
  const t = messages.resumes.sections;
  const sections = [
    { Section: ExperienceSection, title: t.experience },
    { Section: ProjectsSection, title: t.projects },
    { Section: SkillGroupsSection, title: t.skillGroups },
    { Section: EducationSection, title: t.education },
    { Section: CertificationsSection, title: t.certifications },
    { Section: LanguagesSection, title: t.languages },
  ];
  return (
    <>
      <BasicsSection
        title={t.basics}
        defaultExpanded
        draft={draft}
        locked={locked}
      />
      <SummaryTextField draft={draft} locked={locked} />
      {sections.map(({ Section, title }) => (
        <Section key={title} title={title} draft={draft} locked={locked} />
      ))}
    </>
  );
}
