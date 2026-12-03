import AddIcon from '@mui/icons-material/Add';
import DeleteIcon from '@mui/icons-material/Delete';
import DragIndicatorIcon from '@mui/icons-material/DragIndicator';
import type { SxProps, Theme } from '@mui/material';
import {
  Autocomplete,
  Box,
  Button,
  Checkbox,
  Chip,
  FormControl,
  FormControlLabel,
  IconButton,
  InputLabel,
  MenuItem,
  Select,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import {
  type Dispatch,
  type DragEvent,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
  type SetStateAction,
  useMemo,
  useState,
} from 'react';
import { useTranslation } from '../../i18n/Provider';
import {
  useSkillGroupLabels,
  useSkillGroups,
  useSkills,
} from '../../services/api/skills';
import {
  canonicalSkillName,
  skillGroupDisplayName,
  skillNameKey,
} from '../../services/skills';
import type {
  ExperienceBullet,
  ExperienceEntry,
  LinkKind,
  PortfolioBasics,
  PortfolioLanguage,
  PortfolioLink,
  ProjectEntry,
  SkillGroup,
} from '../../services/types/portfolio';
import { LANGUAGE_NAMES, LINK_KINDS } from '../../services/types/portfolio';
import type {
  CertificationEntry,
  EducationEntry,
  LanguageEntry,
} from '../../services/types/resume';
import type { SkillGroupLabels } from '../../services/types/skills';
import type { Locale, Translation } from '../../types/i18n';

type ListScalar = string | number | null | undefined;
type EntryUpdater<T> = (
  key: keyof T & string,
  value: T[keyof T] | ListScalar,
) => void;

const fieldFlex: SxProps<Theme> = { flex: 1, minWidth: 160 };
const fieldFlexWide: SxProps<Theme> = { flex: 1, minWidth: 180 };
const fieldFlexTitle: SxProps<Theme> = { flex: 1, minWidth: 200 };
const fieldFixed: SxProps<Theme> = { minWidth: 140 };
const fieldNarrow: SxProps<Theme> = { minWidth: 120 };

export function useListKeys(length: number): string[] {
  const [keys, setKeys] = useState<string[]>(() =>
    Array.from({ length }, () => crypto.randomUUID()),
  );
  if (keys.length !== length) {
    const next = Array.from(
      { length },
      (_, index) => keys[index] ?? crypto.randomUUID(),
    );
    setKeys(next);
    return next;
  }
  return keys;
}

function textToStringList(text: string): string[] {
  return text
    .split(',')
    .map((item) => item.trim())
    .filter((item) => item.length > 0);
}

const emptyToNull = (value: string) => (value === '' ? null : value);

interface EntryFieldProps {
  label: string;
  value: ListScalar;
  onValue: (value: string) => void;
  disabled?: boolean | undefined;
  required?: boolean | undefined;
  placeholder?: string | undefined;
  type?: string | undefined;
  multiline?: boolean | undefined;
  rows?: number | undefined;
  size?: 'small' | 'medium' | undefined;
  sx?: SxProps<Theme> | undefined;
  fullWidth?: boolean | undefined;
}

function EntryField({
  label,
  value,
  onValue,
  disabled,
  required,
  placeholder,
  type,
  multiline,
  rows,
  size,
  sx,
  fullWidth,
}: EntryFieldProps) {
  return (
    <TextField
      label={label}
      value={value ?? ''}
      disabled={disabled}
      required={required}
      placeholder={placeholder}
      type={type}
      multiline={multiline}
      rows={rows}
      size={size}
      fullWidth={fullWidth}
      sx={sx}
      onChange={(e) => {
        onValue(e.target.value);
      }}
    />
  );
}

/** Field spec for BoundFields: f=entry key, l=label; req=required,
 * nul=empty string becomes null, num=nullable number input,
 * fw=fullWidth, ml=multiline, rows, ph=placeholder, sx=layout. */
interface BoundFieldSpec<T> {
  f: keyof T & string;
  l: string;
  req?: boolean | undefined;
  nul?: boolean | undefined;
  num?: boolean | undefined;
  fw?: boolean | undefined;
  ml?: boolean | undefined;
  rows?: number | undefined;
  ph?: string | undefined;
  sx?: SxProps<Theme> | undefined;
}

interface BoundFieldsProps<T> {
  entry: T;
  update: EntryUpdater<T>;
  specs: BoundFieldSpec<T>[];
  disabled?: boolean | undefined;
}

function boundFieldValue<T>(entry: T, field: keyof T & string): ListScalar {
  const raw: unknown = entry[field];
  return typeof raw === 'string' ||
    typeof raw === 'number' ||
    raw === null ||
    raw === undefined
    ? raw
    : undefined;
}

function boundFieldParsed<T extends object>(
  spec: BoundFieldSpec<T>,
  v: string,
): ListScalar {
  if (spec.num) return v === '' ? null : Number(v);
  if (spec.nul) return emptyToNull(v);
  return v;
}

interface BoundFieldProps<T extends object> {
  spec: BoundFieldSpec<T>;
  entry: T;
  update: EntryUpdater<T>;
  disabled?: boolean | undefined;
}

function BoundField<T extends object>({
  spec,
  entry,
  update,
  disabled,
}: BoundFieldProps<T>) {
  return (
    <EntryField
      key={spec.f}
      label={spec.l}
      value={boundFieldValue(entry, spec.f)}
      disabled={disabled}
      required={spec.req}
      placeholder={spec.ph}
      type={spec.num ? 'number' : undefined}
      multiline={spec.ml}
      rows={spec.rows}
      fullWidth={spec.fw}
      sx={spec.sx}
      onValue={(v) => {
        update(spec.f, boundFieldParsed(spec, v));
      }}
    />
  );
}

function BoundFields<T extends object>({
  entry,
  update,
  specs,
  disabled,
}: BoundFieldsProps<T>) {
  return (
    <>
      {specs.map((spec) => (
        <BoundField
          key={spec.f}
          spec={spec}
          entry={entry}
          update={update}
          disabled={disabled}
        />
      ))}
    </>
  );
}

interface RemoveButtonProps {
  disabled?: boolean | undefined;
  onClick: () => void;
}

function RemoveButton({ disabled, onClick }: RemoveButtonProps) {
  const { messages } = useTranslation();
  return (
    <IconButton
      aria-label={messages.common.delete}
      disabled={disabled}
      onClick={onClick}
      size="small"
    >
      <DeleteIcon fontSize="small" />
    </IconButton>
  );
}

function EntryRow({
  disabled,
  onRemove,
}: {
  disabled?: boolean | undefined;
  onRemove: () => void;
}) {
  return (
    <Stack direction="row" sx={{ justifyContent: 'flex-end' }}>
      <RemoveButton disabled={disabled} onClick={onRemove} />
    </Stack>
  );
}

interface ReorderRowDragProps {
  onDragOver: (e: DragEvent) => void;
  onDragLeave: () => void;
  onDrop: (e: DragEvent) => void;
}

interface ReorderHandleProps {
  'aria-label': string;
  disabled: boolean | undefined;
  draggable: boolean;
  onDragStart: () => void;
  onDragEnd: () => void;
  onKeyDown: (e: ReactKeyboardEvent) => void;
}

interface ReorderControls {
  isDropTarget: (index: number) => boolean;
  rowDragProps: (index: number) => ReorderRowDragProps;
  handleProps: (index: number) => ReorderHandleProps;
}

interface ReorderState {
  dragIndex: number | null;
  dropIndex: number | null;
  setDragIndex: Dispatch<SetStateAction<number | null>>;
  setDropIndex: Dispatch<SetStateAction<number | null>>;
  reset: () => void;
}

function rowDragPropsFor(
  index: number,
  state: ReorderState,
  move: (from: number, to: number) => void,
): ReorderRowDragProps {
  return {
    onDragOver: (e) => {
      e.preventDefault();
      if (state.dragIndex !== null) state.setDropIndex(index);
    },
    onDragLeave: () => {
      state.setDropIndex((current) => (current === index ? null : current));
    },
    onDrop: (e) => {
      e.preventDefault();
      if (state.dragIndex !== null) move(state.dragIndex, index);
      state.reset();
    },
  };
}

interface HandlePropsArgs {
  index: number;
  count: number;
  move: (from: number, to: number) => void;
  dragLabel: string;
  disabled: boolean | undefined;
  state: ReorderState;
}

function handleKeyMove(e: ReactKeyboardEvent, args: HandlePropsArgs) {
  const { index, count, move } = args;
  if (e.key === 'ArrowUp' && index > 0) {
    e.preventDefault();
    move(index, index - 1);
  } else if (e.key === 'ArrowDown' && index < count - 1) {
    e.preventDefault();
    move(index, index + 1);
  }
}

function handlePropsFor(args: HandlePropsArgs): ReorderHandleProps {
  const { index, dragLabel, disabled, state } = args;
  return {
    'aria-label': dragLabel,
    disabled,
    draggable: !disabled,
    onDragStart: () => {
      state.setDragIndex(index);
    },
    onDragEnd: state.reset,
    onKeyDown: (e) => {
      handleKeyMove(e, args);
    },
  };
}

function useReorderControls(
  count: number,
  move: (from: number, to: number) => void,
  dragLabel: string,
  disabled?: boolean,
): ReorderControls {
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [dropIndex, setDropIndex] = useState<number | null>(null);
  const reset = () => {
    setDragIndex(null);
    setDropIndex(null);
  };
  const state: ReorderState = {
    dragIndex,
    dropIndex,
    setDragIndex,
    setDropIndex,
    reset,
  };
  return {
    isDropTarget: (index) =>
      dropIndex === index && dragIndex !== null && dragIndex !== index,
    rowDragProps: (index) => rowDragPropsFor(index, state, move),
    handleProps: (index) =>
      handlePropsFor({ index, count, move, dragLabel, disabled, state }),
  };
}

interface ReorderableRowProps {
  index: number;
  controls: ReorderControls;
  disabled?: boolean | undefined;
  wrap?: boolean | undefined;
  onRemove: () => void;
  children: ReactNode;
}

function ReorderableRow({
  index,
  controls,
  disabled,
  wrap,
  onRemove,
  children,
}: ReorderableRowProps) {
  return (
    <Stack
      component="li"
      direction="row"
      spacing={1}
      sx={{
        flexWrap: wrap ? 'wrap' : 'nowrap',
        alignItems: 'center',
        borderRadius: 1,
        bgcolor: controls.isDropTarget(index) ? 'action.hover' : 'transparent',
      }}
      {...controls.rowDragProps(index)}
    >
      <IconButton
        {...controls.handleProps(index)}
        size="small"
        sx={{ cursor: 'grab' }}
      >
        <DragIndicatorIcon fontSize="small" />
      </IconButton>
      {children}
      <RemoveButton disabled={disabled} onClick={onRemove} />
    </Stack>
  );
}

interface AddItemButtonProps {
  label: string;
  disabled?: boolean | undefined;
  onClick: () => void;
}

function AddItemButton({ label, disabled, onClick }: AddItemButtonProps) {
  return (
    <Button
      variant="text"
      size="small"
      startIcon={<AddIcon />}
      disabled={disabled}
      onClick={onClick}
      sx={{ alignSelf: 'flex-start' }}
    >
      {label}
    </Button>
  );
}

interface DateRangeFieldsProps {
  start: string | null | undefined;
  end: string | null | undefined;
  labels: { start: string; end: string };
  startPlaceholder?: string | undefined;
  endPlaceholder?: string | undefined;
  startRequired?: boolean | undefined;
  startNullable?: boolean | undefined;
  endNullable?: boolean | undefined;
  endDisabled?: boolean | undefined;
  disabled?: boolean | undefined;
  onStart: (value: string | null) => void;
  onEnd: (value: string | null) => void;
}

function DateRangeFields({
  start,
  end,
  labels,
  startPlaceholder,
  endPlaceholder,
  startRequired,
  startNullable,
  endNullable,
  endDisabled,
  disabled,
  onStart,
  onEnd,
}: DateRangeFieldsProps) {
  return (
    <Stack direction="row" sx={{ flexWrap: 'wrap', gap: 2 }}>
      <EntryField
        label={labels.start}
        value={start}
        disabled={disabled}
        onValue={(v) => {
          onStart(startNullable ? emptyToNull(v) : v);
        }}
        placeholder={startPlaceholder}
        required={startRequired}
        sx={fieldFixed}
      />
      <EntryField
        label={labels.end}
        value={end}
        disabled={disabled || endDisabled}
        onValue={(v) => {
          onEnd(endNullable === false ? v : emptyToNull(v));
        }}
        placeholder={endPlaceholder}
        sx={fieldFixed}
      />
    </Stack>
  );
}

interface StringListEditorProps {
  label: string;
  items: string[] | undefined;
  onChange: (items: string[]) => void;
  /** Catalog names offered as autocomplete options; committed values are
   * canonicalized to the matching catalog spelling. */
  suggestions?: readonly string[] | undefined;
  /** When true and suggestions are provided, entries that match no catalog
   * name are dropped instead of committed as free text. */
  restrictToSuggestions?: boolean | undefined;
}

function canonicalizeListItems(
  source: string,
  suggestions: readonly string[] | undefined,
): string[] {
  return textToStringList(source).map((item) =>
    suggestions === undefined ? item : canonicalSkillName(item, suggestions),
  );
}

function filterToSuggestions(
  parsed: string[],
  suggestions: readonly string[] | undefined,
  restrict: boolean | undefined,
): string[] {
  if (restrict !== true || suggestions === undefined) return parsed;
  return parsed.filter((item) =>
    suggestions.some((name) => skillNameKey(name) === skillNameKey(item)),
  );
}

interface StringListChipsProps {
  items: string[] | undefined;
  onRemove: (index: number) => void;
}

function StringListChips({ items, onRemove }: StringListChipsProps) {
  const list = items ?? [];
  if (list.length === 0) return null;
  return (
    <Stack direction="row" sx={{ flexWrap: 'wrap', gap: 0.5 }}>
      {list.map((item, index) => (
        <Chip
          key={item}
          label={item}
          size="small"
          onDelete={() => {
            onRemove(index);
          }}
        />
      ))}
    </Stack>
  );
}

interface DraftKeyDownProps {
  onCommitDraft: () => void;
}

function draftKeyDown({ onCommitDraft }: DraftKeyDownProps) {
  return (e: ReactKeyboardEvent) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      onCommitDraft();
    }
  };
}

interface DraftInputProps {
  suggestions: readonly string[] | undefined;
  options: string[];
  draft: string;
  addLabel: string;
  onDraftChange: (value: string) => void;
  onCommitDraft: () => void;
  onPick: (value: string) => void;
}

function DraftInput({
  suggestions,
  options,
  draft,
  addLabel,
  onDraftChange,
  onCommitDraft,
  onPick,
}: DraftInputProps) {
  const handleKeyDown = draftKeyDown({ onCommitDraft });
  if (suggestions === undefined) {
    return (
      <TextField
        size="small"
        label={addLabel}
        value={draft}
        onChange={(e) => {
          onDraftChange(e.target.value);
        }}
        onKeyDown={handleKeyDown}
        sx={{ flex: 1 }}
      />
    );
  }
  return (
    <Autocomplete
      freeSolo
      size="small"
      options={options}
      inputValue={draft}
      onInputChange={(_event, value, reason) => {
        if (reason === 'input' || reason === 'clear') onDraftChange(value);
      }}
      onChange={(_event, value) => {
        onPick(value ?? '');
      }}
      renderInput={(params) => (
        <TextField {...params} label={addLabel} onKeyDown={handleKeyDown} />
      )}
      sx={{ flex: 1 }}
    />
  );
}

interface StringListAddControlsProps {
  suggestions: readonly string[] | undefined;
  options: string[];
  draft: string;
  onDraftChange: (value: string) => void;
  onCommitDraft: () => void;
  onPick: (value: string) => void;
}

function StringListAddControls({
  suggestions,
  options,
  draft,
  onDraftChange,
  onCommitDraft,
  onPick,
}: StringListAddControlsProps) {
  const { messages } = useTranslation();
  return (
    <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
      <DraftInput
        suggestions={suggestions}
        options={options}
        draft={draft}
        addLabel={messages.resumes.addItem}
        onDraftChange={onDraftChange}
        onCommitDraft={onCommitDraft}
        onPick={onPick}
      />
      <IconButton
        aria-label={messages.common.add}
        onClick={onCommitDraft}
        disabled={draft.trim().length === 0}
        size="small"
      >
        <AddIcon fontSize="small" />
      </IconButton>
    </Stack>
  );
}

export function StringListEditor({
  label,
  items,
  onChange,
  suggestions,
  restrictToSuggestions,
}: StringListEditorProps) {
  const [draft, setDraft] = useState('');

  const commit = (source: string) => {
    const parsed = canonicalizeListItems(source, suggestions);
    const allowed = filterToSuggestions(
      parsed,
      suggestions,
      restrictToSuggestions,
    );
    if (allowed.length === 0) return;
    const merged = [...(items ?? []), ...allowed];
    onChange([...new Set(merged)]);
    setDraft('');
  };

  const remove = (index: number) => {
    onChange((items ?? []).filter((_, i) => i !== index));
  };

  const existingKeys = new Set((items ?? []).map(skillNameKey));
  const options =
    suggestions?.filter((name) => !existingKeys.has(skillNameKey(name))) ?? [];

  const commitDraft = () => {
    commit(draft);
  };

  return (
    <Stack spacing={1}>
      <Typography variant="subtitle2">{label}</Typography>
      <StringListChips items={items} onRemove={remove} />
      <StringListAddControls
        suggestions={suggestions}
        options={options}
        draft={draft}
        onDraftChange={setDraft}
        onCommitDraft={commitDraft}
        onPick={commit}
      />
    </Stack>
  );
}

interface StringListInputsEditorProps {
  label: string;
  items: string[] | undefined;
  onChange: (items: string[]) => void;
  addLabel: string;
  reorderLabel: string;
  disabled?: boolean | undefined;
}

interface StringListItemRowProps {
  item: string;
  index: number;
  label: string;
  disabled: boolean | undefined;
  controls: ReorderControls;
  onRemove: () => void;
  onItemChange: (value: string) => void;
}

function StringListItemRow({
  item,
  index,
  label,
  disabled,
  controls,
  onRemove,
  onItemChange,
}: StringListItemRowProps) {
  return (
    <ReorderableRow
      index={index}
      controls={controls}
      disabled={disabled}
      onRemove={onRemove}
    >
      <TextField
        size="small"
        fullWidth
        placeholder={label}
        value={item}
        disabled={disabled}
        onChange={(e) => {
          onItemChange(e.target.value);
        }}
        slotProps={{
          htmlInput: { 'aria-label': `${label} ${index + 1}` },
        }}
      />
    </ReorderableRow>
  );
}

interface StringListRowsProps {
  list: string[];
  label: string;
  disabled: boolean | undefined;
  keys: readonly string[];
  controls: ReorderControls;
  onRemove: (index: number) => void;
  onItemChange: (index: number, value: string) => void;
}

function StringListRows({
  list,
  label,
  disabled,
  keys,
  controls,
  onRemove,
  onItemChange,
}: StringListRowsProps) {
  return (
    <Stack component="ul" spacing={1} sx={{ listStyle: 'none', m: 0, p: 0 }}>
      {list.map((item, index) => (
        <StringListItemRow
          key={keys[index]}
          item={item}
          index={index}
          label={label}
          disabled={disabled}
          controls={controls}
          onRemove={() => {
            onRemove(index);
          }}
          onItemChange={(value) => {
            onItemChange(index, value);
          }}
        />
      ))}
    </Stack>
  );
}

function StringListInputsEditor({
  label,
  items,
  onChange,
  addLabel,
  reorderLabel,
  disabled,
}: StringListInputsEditorProps) {
  const list = items ?? [];
  const keys = useListKeys(list.length);

  const move = (from: number, to: number) => {
    const item = list[from];
    if (item === undefined || from === to) return;
    const next = [...list];
    next.splice(from, 1);
    next.splice(to, 0, item);
    onChange(next);
  };
  const reorder = useReorderControls(list.length, move, reorderLabel, disabled);

  return (
    <Stack spacing={1}>
      <Typography variant="subtitle2">{label}</Typography>
      <StringListRows
        list={list}
        label={label}
        disabled={disabled}
        keys={keys}
        controls={reorder}
        onRemove={(index) => {
          onChange(list.filter((_, i) => i !== index));
        }}
        onItemChange={(index, value) => {
          onChange(list.map((entry, i) => (i === index ? value : entry)));
        }}
      />
      <AddItemButton
        label={addLabel}
        disabled={disabled}
        onClick={() => {
          onChange([...list, '']);
        }}
      />
    </Stack>
  );
}

interface EntryListProps<T> {
  items: T[] | undefined;
  createItem: () => T;
  onChange: (items: T[]) => void;
  renderItem: (
    item: T,
    update: EntryUpdater<T>,
    updateMany: (patch: Partial<T>) => void,
  ) => ReactNode;
  addLabel: string;
  disabled?: boolean | undefined;
}

interface UpdateEntryAtArgs<T extends object> {
  list: T[];
  onChange: (items: T[]) => void;
  index: number;
  key: keyof T & string;
  value: T[keyof T] | ListScalar;
}

function updateEntryAt<T extends object>({
  list,
  onChange,
  index,
  key,
  value,
}: UpdateEntryAtArgs<T>) {
  onChange(
    list.map((item, i) =>
      i === index ? Object.assign({}, item, { [key]: value }) : item,
    ),
  );
}

function updateEntryManyAt<T extends object>(
  list: T[],
  onChange: (items: T[]) => void,
  index: number,
  patch: Partial<T>,
) {
  onChange(
    list.map((item, i) =>
      i === index ? Object.assign({}, item, patch) : item,
    ),
  );
}

function removeEntryAt<T extends object>(
  list: T[],
  onChange: (items: T[]) => void,
  index: number,
) {
  onChange(list.filter((_, i) => i !== index));
}

interface EntryListItemProps<T extends object> {
  item: T;
  disabled: boolean | undefined;
  renderItem: EntryListProps<T>['renderItem'];
  onUpdate: (key: keyof T & string, value: T[keyof T] | ListScalar) => void;
  onUpdateMany: (patch: Partial<T>) => void;
  onRemove: () => void;
}

function EntryListItem<T extends object>({
  item,
  disabled,
  renderItem,
  onUpdate,
  onUpdateMany,
  onRemove,
}: EntryListItemProps<T>) {
  return (
    <Box
      sx={{
        p: 2,
        border: 1,
        borderColor: 'divider',
        borderRadius: 1,
      }}
    >
      <Stack spacing={1.5}>
        <EntryRow disabled={disabled} onRemove={onRemove} />
        {renderItem(item, onUpdate, onUpdateMany)}
      </Stack>
    </Box>
  );
}

function EntryList<T extends object>({
  items,
  createItem,
  onChange,
  renderItem,
  addLabel,
  disabled,
}: EntryListProps<T>) {
  const list = items ?? [];
  const keys = useListKeys(list.length);

  return (
    <Stack spacing={2}>
      {list.map((item, index) => (
        <EntryListItem
          key={keys[index]}
          item={item}
          disabled={disabled}
          renderItem={renderItem}
          onUpdate={(key, value) => {
            updateEntryAt({ list, onChange, index, key, value });
          }}
          onUpdateMany={(patch) => {
            updateEntryManyAt(list, onChange, index, patch);
          }}
          onRemove={() => {
            removeEntryAt(list, onChange, index);
          }}
        />
      ))}
      <AddItemButton
        label={addLabel}
        onClick={() => {
          onChange([...list, createItem()]);
        }}
      />
    </Stack>
  );
}

interface BasicsEditorProps {
  value: PortfolioBasics;
  onChange: (basics: PortfolioBasics) => void;
  disabled?: boolean | undefined;
}

type BasicsMessages = ReturnType<
  typeof useTranslation
>['messages']['resumes']['basics'];

interface LinkKindSelectProps {
  value: string;
  label: string;
  disabled: boolean | undefined;
  onChange: (kind: LinkKind) => void;
}

function LinkKindSelect({
  value,
  label,
  disabled,
  onChange,
}: LinkKindSelectProps) {
  return (
    <FormControl size="small" sx={{ minWidth: 140 }}>
      <InputLabel>{label}</InputLabel>
      <Select
        value={value}
        label={label}
        disabled={disabled}
        onChange={(e) => {
          const kind = LINK_KINDS.find((k) => k === e.target.value);
          if (kind !== undefined) onChange(kind);
        }}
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

interface BasicsLinksEditorProps {
  links: PortfolioLink[];
  onLinksChange: (links: PortfolioLink[]) => void;
  disabled: boolean | undefined;
  labels: BasicsMessages;
}

interface BasicsLinkRowsProps {
  links: PortfolioLink[];
  keys: readonly string[];
  labels: BasicsMessages;
  disabled: boolean | undefined;
  controls: ReorderControls;
  onUpdateLink: (index: number, patch: Partial<PortfolioLink>) => void;
  onRemoveLink: (index: number) => void;
}

function BasicsLinkRows({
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

function AddBasicsLinkButton({
  labels,
  disabled,
  onAdd,
}: Pick<BasicsLinksEditorProps, 'labels' | 'disabled'> & {
  onAdd: () => void;
}) {
  return (
    <AddItemButton label={labels.addLink} disabled={disabled} onClick={onAdd} />
  );
}

function useBasicsLinkOps(
  links: PortfolioLink[],
  onLinksChange: (links: PortfolioLink[]) => void,
  reorderLabel: string,
  disabled: boolean | undefined,
) {
  const updateLink = (index: number, patch: Partial<PortfolioLink>) => {
    onLinksChange(
      links.map((link, i) => (i === index ? { ...link, ...patch } : link)),
    );
  };
  const removeLink = (index: number) => {
    onLinksChange(links.filter((_, i) => i !== index));
  };
  const moveLink = (from: number, to: number) => {
    const item = links[from];
    if (item === undefined || from === to) return;
    const next = [...links];
    next.splice(from, 1);
    next.splice(to, 0, item);
    onLinksChange(next);
  };
  const reorder = useReorderControls(
    links.length,
    moveLink,
    reorderLabel,
    disabled,
  );
  return { updateLink, removeLink, reorder };
}

function BasicsLinksEditor({
  links,
  onLinksChange,
  disabled,
  labels,
}: BasicsLinksEditorProps) {
  const keys = useListKeys(links.length);
  const { updateLink, removeLink, reorder } = useBasicsLinkOps(
    links,
    onLinksChange,
    labels.reorderLink,
    disabled,
  );

  return (
    <>
      <Typography variant="subtitle2">{labels.links}</Typography>
      <BasicsLinkRows
        links={links}
        keys={keys}
        labels={labels}
        disabled={disabled}
        controls={reorder}
        onUpdateLink={updateLink}
        onRemoveLink={removeLink}
      />
      <AddBasicsLinkButton
        labels={labels}
        disabled={disabled}
        onAdd={() => {
          onLinksChange([...links, { kind: 'website', url: '', label: null }]);
        }}
      />
    </>
  );
}

export function BasicsEditor({ value, onChange, disabled }: BasicsEditorProps) {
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
    <Stack spacing={2}>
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

function useSkillCatalog() {
  const skillsQuery = useSkills();
  const skillNames = useMemo<readonly string[]>(
    () => skillsQuery.data?.skills.map((skill) => skill.name) ?? [],
    [skillsQuery.data],
  );
  return { skillNames, catalogReady: skillsQuery.data !== undefined };
}

interface ExperienceEditorProps {
  value: ExperienceEntry[] | undefined;
  onChange: (entries: ExperienceEntry[]) => void;
  disabled?: boolean | undefined;
}

type ExperienceMessages = Translation['resumes']['experience'];

interface ExperienceScheduleProps {
  entry: ExperienceEntry;
  update: EntryUpdater<ExperienceEntry>;
  updateMany: (patch: Partial<ExperienceEntry>) => void;
  disabled: boolean | undefined;
  t: ExperienceMessages;
}

interface PresentCheckboxProps {
  entry: ExperienceEntry;
  disabled: boolean | undefined;
  label: string;
  updateMany: (patch: Partial<ExperienceEntry>) => void;
}

function PresentCheckbox({
  entry,
  disabled,
  label,
  updateMany,
}: PresentCheckboxProps) {
  return (
    <FormControlLabel
      control={
        <Checkbox
          size="small"
          checked={entry.present === true}
          disabled={disabled}
          onChange={(e) => {
            updateMany(
              e.target.checked
                ? { present: true, end: null }
                : { present: false },
            );
          }}
        />
      }
      label={label}
    />
  );
}

function ExperienceSchedule({
  entry,
  update,
  updateMany,
  disabled,
  t,
}: ExperienceScheduleProps) {
  const locationSpecs: BoundFieldSpec<ExperienceEntry>[] = [
    { f: 'location', l: t.location, nul: true, sx: fieldFlex },
  ];
  return (
    <Stack direction="row" sx={{ flexWrap: 'wrap', gap: 2 }}>
      <BoundFields
        specs={locationSpecs}
        entry={entry}
        update={update}
        disabled={disabled}
      />
      <DateRangeFields
        start={entry.start}
        end={entry.end}
        labels={{ start: t.start, end: t.end }}
        startPlaceholder="YYYY-MM"
        endPlaceholder="YYYY-MM"
        startRequired
        endDisabled={entry.present === true}
        disabled={disabled}
        onStart={(v) => {
          update('start', v ?? '');
        }}
        onEnd={(v) => {
          update('end', v);
        }}
      />
      <PresentCheckbox
        entry={entry}
        disabled={disabled}
        label={t.present}
        updateMany={updateMany}
      />
    </Stack>
  );
}

interface ExperienceBulletFieldsProps {
  bullet: ExperienceBullet;
  updateBullet: EntryUpdater<ExperienceBullet>;
  disabled: boolean | undefined;
  t: ExperienceMessages;
  catalogNames: readonly string[];
  catalogReady: boolean;
}

function ExperienceBulletFields({
  bullet,
  updateBullet,
  disabled,
  t,
  catalogNames,
  catalogReady,
}: ExperienceBulletFieldsProps) {
  return (
    <>
      <BoundFields
        entry={bullet}
        update={updateBullet}
        specs={[{ f: 'text', l: t.bulletText, req: true, fw: true }]}
        disabled={disabled}
      />
      <StringListEditor
        label={t.skills}
        items={bullet.skills}
        onChange={(skills) => {
          updateBullet('skills', skills);
        }}
        suggestions={catalogNames}
        restrictToSuggestions={catalogReady}
      />
    </>
  );
}

interface ExperienceBulletsProps {
  bullets: ExperienceBullet[] | undefined;
  onBulletsChange: (bullets: ExperienceBullet[]) => void;
  disabled: boolean | undefined;
  t: ExperienceMessages;
  catalogNames: readonly string[];
  catalogReady: boolean;
}

function ExperienceBullets({
  bullets,
  onBulletsChange,
  disabled,
  t,
  catalogNames,
  catalogReady,
}: ExperienceBulletsProps) {
  return (
    <>
      <Typography variant="subtitle2">{t.bullets}</Typography>
      <EntryList<ExperienceBullet>
        items={bullets}
        createItem={() => ({ text: '', skills: [] })}
        onChange={onBulletsChange}
        addLabel={t.addBullet}
        disabled={disabled}
        renderItem={(bullet, updateBullet) => (
          <ExperienceBulletFields
            bullet={bullet}
            updateBullet={updateBullet}
            disabled={disabled}
            t={t}
            catalogNames={catalogNames}
            catalogReady={catalogReady}
          />
        )}
      />
    </>
  );
}

interface ExperienceEntryFieldsProps {
  entry: ExperienceEntry;
  update: EntryUpdater<ExperienceEntry>;
  updateMany: (patch: Partial<ExperienceEntry>) => void;
  disabled: boolean | undefined;
  t: ExperienceMessages;
  catalogNames: readonly string[];
  catalogReady: boolean;
}

function ExperienceEntryFields({
  entry,
  update,
  updateMany,
  disabled,
  t,
  catalogNames,
  catalogReady,
}: ExperienceEntryFieldsProps) {
  const primarySpecs: BoundFieldSpec<ExperienceEntry>[] = [
    { f: 'company', l: t.company, req: true, fw: true },
    { f: 'role', l: t.role, req: true, fw: true },
  ];
  return (
    <>
      <BoundFields
        entry={entry}
        update={update}
        specs={primarySpecs}
        disabled={disabled}
      />
      <ExperienceSchedule
        entry={entry}
        update={update}
        updateMany={updateMany}
        disabled={disabled}
        t={t}
      />
      <ExperienceBullets
        bullets={entry.bullets}
        onBulletsChange={(bullets) => {
          update('bullets', bullets);
        }}
        disabled={disabled}
        t={t}
        catalogNames={catalogNames}
        catalogReady={catalogReady}
      />
    </>
  );
}

export function ExperienceEditor({
  value,
  onChange,
  disabled,
}: ExperienceEditorProps) {
  const { messages } = useTranslation();
  const t = messages.resumes.experience;
  const { skillNames: catalogNames, catalogReady } = useSkillCatalog();

  return (
    <EntryList<ExperienceEntry>
      items={value}
      createItem={() => ({
        company: '',
        role: '',
        location: null,
        start: '',
        end: null,
        present: false,
        bullets: [],
      })}
      onChange={onChange}
      addLabel={t.add}
      disabled={disabled}
      renderItem={(entry, update, updateMany) => (
        <ExperienceEntryFields
          entry={entry}
          update={update}
          updateMany={updateMany}
          disabled={disabled}
          t={t}
          catalogNames={catalogNames}
          catalogReady={catalogReady}
        />
      )}
    />
  );
}

interface EducationEditorProps {
  value: EducationEntry[] | undefined;
  onChange: (entries: EducationEntry[]) => void;
  disabled?: boolean | undefined;
}

type EducationMessages = Translation['resumes']['education'];

interface EducationEntryFieldsProps {
  entry: EducationEntry;
  update: EntryUpdater<EducationEntry>;
  disabled: boolean | undefined;
  t: EducationMessages;
}

interface EducationDatesProps {
  entry: EducationEntry;
  update: EntryUpdater<EducationEntry>;
  disabled: boolean | undefined;
  t: EducationMessages;
}

function EducationDates({ entry, update, disabled, t }: EducationDatesProps) {
  return (
    <DateRangeFields
      start={entry.start}
      end={entry.end}
      labels={{ start: t.start, end: t.end }}
      startPlaceholder="YYYY-MM"
      endPlaceholder="YYYY-MM"
      startNullable
      endNullable
      disabled={disabled}
      onStart={(v) => {
        update('start', v);
      }}
      onEnd={(v) => {
        update('end', v);
      }}
    />
  );
}

function EducationEntryFields({
  entry,
  update,
  disabled,
  t,
}: EducationEntryFieldsProps) {
  const primarySpecs: BoundFieldSpec<EducationEntry>[] = [
    { f: 'institution', l: t.institution, req: true, fw: true },
    { f: 'degree', l: t.degree, req: true, fw: true },
    { f: 'fieldOfStudy', l: t.fieldOfStudy, nul: true, fw: true },
  ];
  const detailsSpecs: BoundFieldSpec<EducationEntry>[] = [
    { f: 'details', l: t.details, nul: true, ml: true, rows: 2, fw: true },
  ];
  return (
    <>
      <BoundFields
        specs={primarySpecs}
        disabled={disabled}
        entry={entry}
        update={update}
      />
      <EducationDates entry={entry} update={update} disabled={disabled} t={t} />
      <BoundFields
        entry={entry}
        update={update}
        specs={detailsSpecs}
        disabled={disabled}
      />
    </>
  );
}

export function EducationEditor({
  value,
  onChange,
  disabled,
}: EducationEditorProps) {
  const { messages } = useTranslation();
  const t = messages.resumes.education;

  return (
    <EntryList<EducationEntry>
      items={value}
      createItem={() => ({
        institution: '',
        degree: '',
        fieldOfStudy: null,
        start: null,
        end: null,
        details: null,
      })}
      onChange={onChange}
      addLabel={t.add}
      disabled={disabled}
      renderItem={(entry, update) => (
        <EducationEntryFields
          entry={entry}
          update={update}
          disabled={disabled}
          t={t}
        />
      )}
    />
  );
}

interface CertificationEditorProps {
  value: CertificationEntry[] | undefined;
  onChange: (entries: CertificationEntry[]) => void;
  disabled?: boolean | undefined;
}

type CertificationMessages = Translation['resumes']['certifications'];

interface CertificationEntryFieldsProps {
  entry: CertificationEntry;
  update: EntryUpdater<CertificationEntry>;
  disabled: boolean | undefined;
  t: CertificationMessages;
}

function CertificationEntryFields({
  entry,
  update,
  disabled,
  t,
}: CertificationEntryFieldsProps) {
  const nameSpecs: BoundFieldSpec<CertificationEntry>[] = [
    { f: 'name', l: t.name, req: true, fw: true },
  ];
  const rowSpecs: BoundFieldSpec<CertificationEntry>[] = [
    { f: 'issuer', l: t.issuer, nul: true, sx: fieldFlex },
    { f: 'url', l: t.url, nul: true, sx: fieldFlex },
  ];
  const yearSpecs: BoundFieldSpec<CertificationEntry>[] = [
    { f: 'year', l: t.year, num: true, sx: fieldNarrow },
  ];
  return (
    <>
      <BoundFields
        disabled={disabled}
        specs={nameSpecs}
        update={update}
        entry={entry}
      />
      <Stack direction="row" sx={{ flexWrap: 'wrap', gap: 2 }}>
        <BoundFields
          entry={entry}
          update={update}
          specs={rowSpecs}
          disabled={disabled}
        />
        <BoundFields
          specs={yearSpecs}
          update={update}
          entry={entry}
          disabled={disabled}
        />
      </Stack>
    </>
  );
}

export function CertificationEditor({
  value,
  onChange,
  disabled,
}: CertificationEditorProps) {
  const { messages } = useTranslation();
  const t = messages.resumes.certifications;

  return (
    <EntryList<CertificationEntry>
      items={value}
      createItem={() => ({ name: '', issuer: null, url: null, year: null })}
      onChange={onChange}
      addLabel={t.add}
      disabled={disabled}
      renderItem={(entry, update) => (
        <CertificationEntryFields
          entry={entry}
          update={update}
          disabled={disabled}
          t={t}
        />
      )}
    />
  );
}

interface LanguageEditorProps {
  value: LanguageEntry[] | undefined;
  onChange: (entries: LanguageEntry[]) => void;
  disabled?: boolean | undefined;
}

export function LanguageEditor({
  value,
  onChange,
  disabled,
}: LanguageEditorProps) {
  const { messages } = useTranslation();
  const t = messages.resumes.languages;
  const rowSpecs: BoundFieldSpec<LanguageEntry>[] = [
    { f: 'name', l: t.name, req: true, sx: fieldFlex },
    { f: 'proficiency', l: t.proficiency, nul: true, sx: fieldFlex },
  ];

  return (
    <EntryList<LanguageEntry>
      items={value}
      createItem={() => ({ name: '', proficiency: null })}
      onChange={onChange}
      addLabel={t.add}
      disabled={disabled}
      renderItem={(entry, update) => (
        <Stack direction="row" sx={{ flexWrap: 'wrap', gap: 2 }}>
          <BoundFields
            entry={entry}
            update={update}
            specs={rowSpecs}
            disabled={disabled}
          />
        </Stack>
      )}
    />
  );
}

interface ProjectEditorProps {
  value: ProjectEntry[] | undefined;
  onChange: (entries: ProjectEntry[]) => void;
  disabled?: boolean | undefined;
}

type ProjectMessages = Translation['resumes']['projects'];

interface ProjectFieldsProps {
  entry: ProjectEntry;
  update: EntryUpdater<ProjectEntry>;
  disabled: boolean | undefined;
  t: ProjectMessages;
}

function ProjectTitleSummaryFields({
  entry,
  update,
  disabled,
  t,
}: ProjectFieldsProps) {
  const titleSpecs: BoundFieldSpec<ProjectEntry>[] = [
    { f: 'slug', l: t.slug, req: true, sx: fieldFixed },
    { f: 'title', l: t.title, req: true, sx: fieldFlexTitle },
  ];
  const summarySpecs: BoundFieldSpec<ProjectEntry>[] = [
    { f: 'summary', l: t.summary, req: true, ml: true, rows: 2, fw: true },
  ];
  return (
    <>
      <Stack direction="row" sx={{ flexWrap: 'wrap', gap: 2 }}>
        <BoundFields
          entry={entry}
          update={update}
          specs={titleSpecs}
          disabled={disabled}
        />
      </Stack>
      <BoundFields
        entry={entry}
        update={update}
        specs={summarySpecs}
        disabled={disabled}
      />
    </>
  );
}

function ProjectUrlFields({ entry, update, disabled, t }: ProjectFieldsProps) {
  const urlSpecs: BoundFieldSpec<ProjectEntry>[] = [
    { f: 'repoUrl', l: t.repoUrl, nul: true, sx: fieldFlexWide },
    { f: 'demoUrl', l: t.demoUrl, nul: true, sx: fieldFlexWide },
  ];
  return (
    <Stack
      direction={{ xs: 'row', sm: 'column' }}
      sx={{ flexWrap: 'wrap', columnGap: 2, rowGap: 2 }}
    >
      <BoundFields
        entry={entry}
        update={update}
        specs={urlSpecs}
        disabled={disabled}
      />
    </Stack>
  );
}

function ProjectEntryFields(props: ProjectFieldsProps) {
  const { entry, update, disabled, t } = props;
  return (
    <>
      <ProjectTitleSummaryFields {...props} />
      <StringListInputsEditor
        label={t.highlights}
        items={entry.highlights}
        onChange={(highlights) => {
          update('highlights', highlights);
        }}
        addLabel={t.addHighlight}
        reorderLabel={t.reorderHighlight}
        disabled={disabled}
      />
      <ProjectUrlFields {...props} />
      <StringListEditor
        label={t.technologies}
        items={entry.technologies}
        onChange={(technologies) => {
          update('technologies', technologies);
        }}
      />
    </>
  );
}

export function ProjectEditor({
  value,
  onChange,
  disabled,
}: ProjectEditorProps) {
  const { messages } = useTranslation();
  const t = messages.resumes.projects;
  return (
    <EntryList<ProjectEntry>
      items={value}
      createItem={() => ({
        slug: '',
        title: '',
        summary: '',
        highlights: [],
        repoUrl: null,
        demoUrl: null,
        featured: false,
        technologies: [],
        topics: [],
        category: null,
        stars: null,
      })}
      onChange={onChange}
      addLabel={t.add}
      disabled={disabled}
      renderItem={(entry, update) => (
        <ProjectEntryFields
          entry={entry}
          update={update}
          disabled={disabled}
          t={t}
        />
      )}
    />
  );
}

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
      />
    </>
  );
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
  const groups = groupsQuery.data?.groups;
  const groupLabels = groupLabelsQuery.data?.groups ?? [];
  const groupOptions = useMemo(() => {
    const names = (groups ?? []).map((group) => group.name);
    // Keep a selectable option for legacy categories missing from the catalog.
    for (const group of value ?? []) {
      if (!names.includes(group.category)) names.push(group.category);
    }
    return names;
  }, [groups, value]);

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
    />
  );
}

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
    />
  );
}
