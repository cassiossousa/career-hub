import {
  FormControl,
  InputLabel,
  MenuItem,
  Select,
  Stack,
} from '@mui/material';
import { useTranslation } from '../../i18n/Provider';
import type { PortfolioLanguage } from '../../services/types/portfolio';
import { LANGUAGE_NAMES } from '../../services/types/portfolio';
import type { Translation } from '../../types/i18n';
import type { Locale } from '../../types/locale';
import { EntryField } from './EntryFields';
import { EntryList } from './EntryList';
import type { EntryUpdater } from './entryEditorShared';
import { fieldFixed, fieldFlex } from './entryEditorShared';

function humanizeEnum(value: string): string {
  return value.replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase());
}

interface UpdateLanguageLabelArgs {
  update: EntryUpdater<PortfolioLanguage>;
  entry: PortfolioLanguage;
  locale: Locale;
  field: 'name' | 'proficiency';
  raw: string;
}

function updateLanguageLabel({
  update,
  entry,
  locale,
  field,
  raw,
}: UpdateLanguageLabelArgs) {
  const current = entry.labels?.[locale] ?? {};
  update('labels', {
    ...entry.labels,
    [locale]: { ...current, [field]: raw === '' ? null : raw },
  });
}

interface PortfolioLanguagesEditorProps {
  value: PortfolioLanguage[] | undefined;
  onChange: (entries: PortfolioLanguage[]) => void;
  locale: Locale;
  disabled?: boolean | undefined;
  'data-agent-id'?: string | undefined;
}

type PortfolioLanguageMessages = Translation['portfolio']['languages'];

interface LanguageSelectRowProps {
  entry: PortfolioLanguage;
  update: EntryUpdater<PortfolioLanguage>;
  disabled: boolean | undefined;
  t: PortfolioLanguageMessages;
}

function LanguageSelectRow({
  entry,
  update,
  disabled,
  t,
}: LanguageSelectRowProps) {
  return (
    <Stack direction="row" sx={{ flexWrap: 'wrap', gap: 2 }}>
      <FormControl size="small" sx={fieldFixed}>
        <InputLabel>{t.language}</InputLabel>
        <Select
          value={entry.language}
          label={t.language}
          disabled={disabled}
          onChange={(e) => {
            update('language', e.target.value);
          }}
          data-agent-id="select-language"
        >
          {LANGUAGE_NAMES.map((name) => (
            <MenuItem key={name} value={name}>
              {humanizeEnum(name)}
            </MenuItem>
          ))}
        </Select>
      </FormControl>
      <EntryField
        label={t.proficiency}
        value={entry.proficiency}
        disabled={disabled}
        required
        size="small"
        sx={fieldFixed}
        onValue={(v) => {
          update('proficiency', v);
        }}
      />
    </Stack>
  );
}

interface LanguageLabelFieldsProps extends LanguageSelectRowProps {
  locale: Locale;
  localeName: string;
}

function LanguageLabelFields({
  entry,
  update,
  disabled,
  t,
  locale,
  localeName,
}: LanguageLabelFieldsProps) {
  return (
    <Stack direction="row" sx={{ flexWrap: 'wrap', gap: 2 }}>
      <EntryField
        label={t.nameFor.replace('{locale}', localeName)}
        value={entry.labels?.[locale]?.name}
        disabled={disabled}
        size="small"
        sx={fieldFlex}
        onValue={(v) => {
          updateLanguageLabel({
            update,
            entry,
            locale,
            field: 'name',
            raw: v,
          });
        }}
      />
      <EntryField
        label={t.proficiencyFor.replace('{locale}', localeName)}
        value={entry.labels?.[locale]?.proficiency}
        disabled={disabled}
        size="small"
        sx={fieldFlex}
        onValue={(v) => {
          updateLanguageLabel({
            update,
            entry,
            locale,
            field: 'proficiency',
            raw: v,
          });
        }}
      />
    </Stack>
  );
}

function PortfolioLanguageFields(props: LanguageLabelFieldsProps) {
  return (
    <>
      <LanguageSelectRow {...props} />
      <LanguageLabelFields {...props} />
    </>
  );
}

export function PortfolioLanguagesEditor({
  value,
  onChange,
  locale,
  disabled,
  'data-agent-id': agentId,
}: PortfolioLanguagesEditorProps) {
  const { messages } = useTranslation();
  const t = messages.portfolio.languages;
  const localeName = messages.common.locales[locale];

  return (
    <EntryList<PortfolioLanguage>
      items={value}
      createItem={() => ({
        language: 'english',
        proficiency: 'c1',
        labels: {},
      })}
      onChange={onChange}
      addLabel={t.add}
      disabled={disabled}
      renderItem={(entry, update) => (
        <PortfolioLanguageFields
          entry={entry}
          update={update}
          disabled={disabled}
          t={t}
          locale={locale}
          localeName={localeName}
        />
      )}
      data-agent-id={agentId ?? 'entry-list'}
    />
  );
}
