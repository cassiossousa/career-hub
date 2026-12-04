import { FormControl, InputLabel, MenuItem, Select } from '@mui/material';
import { useMemo } from 'react';
import { useTranslation } from '../../i18n/Provider';
import { useSkillGroupLabels, useSkillGroups } from '../../services/api/skills';
import { skillGroupDisplayName } from '../../services/skillGroups';
import type { SkillGroup } from '../../services/types/portfolio';
import type { SkillGroupLabels } from '../../services/types/skills';
import type { Translation } from '../../types/i18n';
import type { Locale } from '../../types/locale';
import { EntryList } from './EntryList';
import type { EntryUpdater } from './entryEditorShared';
import { useSkillCatalog } from './entryEditorShared';
import { StringListEditor } from './StringListEditor';

interface SkillGroupsEditorProps {
  value: SkillGroup[] | undefined;
  onChange: (groups: SkillGroup[]) => void;
  disabled?: boolean | undefined;
}

type SkillGroupMessages = Translation['resumes']['skillGroups'];

interface SkillGroupFieldsProps {
  group: SkillGroup;
  update: EntryUpdater<SkillGroup>;
  disabled: boolean | undefined;
  t: SkillGroupMessages;
  groupOptions: string[];
  groupLabels: readonly SkillGroupLabels[];
  locale: Locale;
  skillNames: readonly string[];
  catalogReady: boolean;
}

function SkillGroupFields({
  group,
  update,
  disabled,
  t,
  groupOptions,
  groupLabels,
  locale,
  skillNames,
  catalogReady,
}: SkillGroupFieldsProps) {
  return (
    <>
      <FormControl size="small" sx={{ minWidth: 180 }}>
        <InputLabel>{t.category}</InputLabel>
        <Select
          value={group.category}
          label={t.category}
          disabled={disabled}
          onChange={(e) => {
            update('category', e.target.value);
          }}
          data-agent-id="select-category"
        >
          {groupOptions.map((category) => (
            <MenuItem key={category} value={category}>
              {skillGroupDisplayName(category, groupLabels, locale)}
            </MenuItem>
          ))}
        </Select>
      </FormControl>
      <StringListEditor
        label={t.items}
        items={group.items}
        onChange={(items) => {
          update('items', items);
        }}
        suggestions={skillNames}
        restrictToSuggestions={catalogReady}
        data-agent-id="string-list-editor"
      />
    </>
  );
}

function useSkillGroupOptions(
  groups: { name: string }[] | undefined,
  value: SkillGroup[] | undefined,
) {
  return useMemo(() => {
    const names = (groups ?? []).map((group) => group.name);
    // Keep a selectable option for legacy categories missing from the catalog.
    for (const group of value ?? []) {
      if (!names.includes(group.category)) names.push(group.category);
    }
    return names;
  }, [groups, value]);
}

export function SkillGroupsEditor({
  value,
  onChange,
  disabled,
}: SkillGroupsEditorProps) {
  const { messages, locale } = useTranslation();
  const t = messages.resumes.skillGroups;
  const { skillNames, catalogReady } = useSkillCatalog();
  const groupsQuery = useSkillGroups();
  const groupLabelsQuery = useSkillGroupLabels();
  const groupLabels = groupLabelsQuery.data?.groups ?? [];
  const groupOptions = useSkillGroupOptions(groupsQuery.data?.groups, value);

  return (
    <EntryList<SkillGroup>
      items={value}
      createItem={() => ({
        category: groupOptions[0] ?? '',
        items: [],
      })}
      onChange={onChange}
      addLabel={t.add}
      disabled={disabled}
      renderItem={(group, update) => (
        <SkillGroupFields
          group={group}
          update={update}
          disabled={disabled}
          t={t}
          groupOptions={groupOptions}
          groupLabels={groupLabels}
          locale={locale}
          skillNames={skillNames}
          catalogReady={catalogReady}
        />
      )}
      data-agent-id="entry-list"
    />
  );
}
