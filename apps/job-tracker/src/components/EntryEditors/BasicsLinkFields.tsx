import {
  FormControl,
  InputLabel,
  MenuItem,
  Select,
  Stack,
} from '@mui/material';
import type { useTranslation } from '../../i18n/Provider';
import type { LinkKind, PortfolioLink } from '../../services/types/portfolio';
import { LINK_KINDS } from '../../services/types/portfolio';
import { AddItemButton } from './EntryControls';
import { EntryField } from './EntryFields';
import { ReorderableRow, type ReorderControls } from './EntryReorder';
import {
  emptyToNull,
  fieldFixed,
  fieldFlex,
  fieldFlexWide,
} from './entryEditorShared';

interface LinkKindSelectProps {
  value: string;
  label: string;
  disabled: boolean | undefined;
  onChange: (kind: LinkKind) => void;
  'data-agent-id'?: string | undefined;
}

function LinkKindSelect({
  value,
  label,
  disabled,
  onChange,
  'data-agent-id': agentId,
}: LinkKindSelectProps) {
  return (
    <FormControl size="small" sx={fieldFixed}>
      <InputLabel>{label}</InputLabel>
      <Select
        value={value}
        label={label}
        disabled={disabled}
        onChange={(e) => {
          const kind = LINK_KINDS.find((k) => k === e.target.value);
          if (kind !== undefined) onChange(kind);
        }}
        data-agent-id={agentId}
      >
        {LINK_KINDS.map((kind) => (
          <MenuItem key={kind} value={kind}>
            {kind}
          </MenuItem>
        ))}
      </Select>
    </FormControl>
  );
}

interface BasicsLinkRowProps {
  link: PortfolioLink;
  index: number;
  labels: BasicsMessages;
  disabled: boolean | undefined;
  controls: ReorderControls;
  onUpdate: (patch: Partial<PortfolioLink>) => void;
  onRemove: () => void;
}

function BasicsLinkFields({
  link,
  labels,
  disabled,
  onUpdate,
}: Pick<BasicsLinkRowProps, 'link' | 'labels' | 'disabled' | 'onUpdate'>) {
  return (
    <>
      <EntryField
        label={labels.linkUrl}
        value={link.url}
        disabled={disabled}
        size="small"
        onValue={(v) => {
          onUpdate({ url: v });
        }}
        sx={fieldFlexWide}
      />
      <EntryField
        label={labels.linkLabel}
        value={link.label}
        disabled={disabled}
        size="small"
        onValue={(v) => {
          onUpdate({ label: emptyToNull(v) });
        }}
        sx={fieldFlex}
      />
    </>
  );
}

function BasicsLinkRow({
  link,
  index,
  labels,
  disabled,
  controls,
  onUpdate,
  onRemove,
}: BasicsLinkRowProps) {
  return (
    <ReorderableRow
      index={index}
      controls={controls}
      disabled={disabled}
      wrap
      onRemove={onRemove}
    >
      <LinkKindSelect
        value={link.kind}
        label={labels.linkKind}
        disabled={disabled}
        onChange={(kind) => {
          onUpdate({ kind });
        }}
        data-agent-id={`link-kind-select-${index}`}
      />
      <BasicsLinkFields
        link={link}
        labels={labels}
        disabled={disabled}
        onUpdate={onUpdate}
      />
    </ReorderableRow>
  );
}

type BasicsMessages = ReturnType<
  typeof useTranslation
>['messages']['resumes']['basics'];

export interface BasicsLinksEditorProps {
  links: PortfolioLink[];
  onLinksChange: (links: PortfolioLink[]) => void;
  disabled: boolean | undefined;
  labels: BasicsMessages;
}

export interface BasicsLinkRowsProps {
  links: PortfolioLink[];
  keys: readonly string[];
  labels: BasicsMessages;
  disabled: boolean | undefined;
  controls: ReorderControls;
  onUpdateLink: (index: number, patch: Partial<PortfolioLink>) => void;
  onRemoveLink: (index: number) => void;
}

export function BasicsLinkRows({
  links,
  keys,
  labels,
  disabled,
  controls,
  onUpdateLink,
  onRemoveLink,
}: BasicsLinkRowsProps) {
  return (
    <Stack component="ul" spacing={1} sx={{ listStyle: 'none', m: 0, p: 0 }}>
      {links.map((link, index) => (
        <BasicsLinkRow
          key={keys[index]}
          link={link}
          index={index}
          labels={labels}
          disabled={disabled}
          controls={controls}
          onUpdate={(patch) => {
            onUpdateLink(index, patch);
          }}
          onRemove={() => {
            onRemoveLink(index);
          }}
        />
      ))}
    </Stack>
  );
}

export function AddBasicsLinkButton({
  labels,
  disabled,
  onAdd,
}: Pick<BasicsLinksEditorProps, 'labels' | 'disabled'> & {
  onAdd: () => void;
}) {
  return (
    <AddItemButton
      label={labels.addLink}
      disabled={disabled}
      onClick={onAdd}
      data-agent-id="add-item-button-add-link"
    />
  );
}
