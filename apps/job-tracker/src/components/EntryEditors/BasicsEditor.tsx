import { Stack } from '@mui/material';
import { useTranslation } from '../../i18n/Provider';
import type { PortfolioBasics } from '../../services/types/portfolio';
import { BasicsLinksEditor } from './BasicsLinksEditor';
import { type BoundFieldSpec, BoundFields } from './EntryFields';
import type { EntryUpdater } from './entryEditorShared';

interface BasicsEditorProps {
  value: PortfolioBasics;
  onChange: (basics: PortfolioBasics) => void;
  disabled?: boolean | undefined;
  'data-agent-id'?: string | undefined;
}

export function BasicsEditor({
  value,
  onChange,
  disabled,
  'data-agent-id': agentId,
}: BasicsEditorProps) {
  const { messages } = useTranslation();
  const basics = messages.resumes.basics;

  const updateBasics: EntryUpdater<PortfolioBasics> = (key, v) => {
    onChange(Object.assign({}, value, { [key]: v }));
  };

  const basicsSpecs: BoundFieldSpec<PortfolioBasics>[] = [
    { f: 'fullName', l: basics.fullName, req: true, fw: true },
    { f: 'headline', l: basics.headline, nul: true, fw: true },
    { f: 'subtitle', l: basics.subtitle, nul: true, fw: true },
    { f: 'location', l: basics.location, nul: true, fw: true },
  ];

  return (
    <Stack spacing={2} data-agent-id={agentId}>
      <BoundFields
        entry={value}
        update={updateBasics}
        specs={basicsSpecs}
        disabled={disabled}
      />
      <BasicsLinksEditor
        links={value.links ?? []}
        onLinksChange={(links) => {
          updateBasics('links', links);
        }}
        disabled={disabled}
        labels={basics}
      />
    </Stack>
  );
}
