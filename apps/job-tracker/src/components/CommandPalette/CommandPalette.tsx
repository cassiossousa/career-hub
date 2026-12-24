import SearchIcon from '@mui/icons-material/Search';
import {
  Box,
  Dialog,
  InputAdornment,
  TextField,
  Typography,
} from '@mui/material';
import { useEffect, useRef } from 'react';
import { useTranslation } from '../../i18n/Provider';
import { useUIStore } from '../../store/uiStore';
import type {
  PaletteEntry,
  PaletteGroup,
  PaletteGroupId,
} from './paletteModel';
import { type PaletteSelection, useCommandPalette } from './useCommandPalette';

const PALETTE_TITLE_ID = 'command-palette-title';
const PALETTE_LISTBOX_ID = 'command-palette-listbox';

const VISUALLY_HIDDEN_SX = {
  position: 'absolute',
  width: 1,
  height: 1,
  overflow: 'hidden',
  clip: 'rect(0 0 0 0)',
  whiteSpace: 'nowrap',
} as const;

function optionDomId(entry: PaletteEntry): string {
  return `command-palette-option-${entry.id.replace(/[^a-z0-9]+/gi, '-')}`;
}

interface PaletteInputProps {
  selection: PaletteSelection;
  placeholder: string;
  label: string;
}

function PaletteInput({ selection, placeholder, label }: PaletteInputProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  return (
    <TextField
      inputRef={inputRef}
      fullWidth
      size="small"
      placeholder={placeholder}
      value={selection.query}
      onChange={(event) => {
        selection.onQueryChange(event.target.value);
      }}
      onKeyDown={selection.onKeyDown}
      data-agent-id="input-command-palette"
      slotProps={{
        htmlInput: {
          role: 'combobox',
          'aria-expanded': true,
          'aria-controls': PALETTE_LISTBOX_ID,
          'aria-activedescendant':
            selection.activeEntry === undefined
              ? undefined
              : optionDomId(selection.activeEntry),
          'aria-label': label,
        },
        input: {
          startAdornment: (
            <InputAdornment position="start">
              <SearchIcon fontSize="small" />
            </InputAdornment>
          ),
        },
      }}
    />
  );
}

interface PaletteOptionProps {
  entry: PaletteEntry;
  selected: boolean;
  onSelect: (entry: PaletteEntry) => void;
}

function PaletteOption({ entry, selected, onSelect }: PaletteOptionProps) {
  return (
    <Box
      role="option"
      id={optionDomId(entry)}
      aria-selected={selected}
      tabIndex={-1}
      onClick={() => {
        onSelect(entry);
      }}
      data-agent-id={`palette-option-${entry.id}`}
      sx={{
        px: 1.5,
        py: 0.75,
        cursor: 'pointer',
        borderRadius: 1,
        bgcolor: selected ? 'action.selected' : 'transparent',
        '&:hover': { bgcolor: 'action.hover' },
      }}
    >
      <Typography variant="body2" noWrap>
        {entry.label}
      </Typography>
      {entry.detail !== null && (
        <Typography
          component="div"
          variant="caption"
          color="text.secondary"
          noWrap
        >
          {entry.detail}
        </Typography>
      )}
    </Box>
  );
}

interface PaletteGroupBlockProps {
  group: PaletteGroup;
  label: string;
  activeEntry: PaletteEntry | undefined;
  onSelect: (entry: PaletteEntry) => void;
}

function PaletteGroupBlock({
  group,
  label,
  activeEntry,
  onSelect,
}: PaletteGroupBlockProps) {
  return (
    <Box component="div">
      <Typography
        component="div"
        variant="overline"
        sx={{
          display: 'block',
          px: 1.5,
          pt: 1.5,
          pb: 0.5,
          color: 'text.secondary',
        }}
      >
        {label}
      </Typography>
      {group.entries.map((entry) => (
        <PaletteOption
          key={entry.id}
          entry={entry}
          selected={entry.id === activeEntry?.id}
          onSelect={onSelect}
        />
      ))}
    </Box>
  );
}

interface PaletteResultsProps {
  groups: PaletteGroup[];
  activeEntry: PaletteEntry | undefined;
  labels: Record<PaletteGroupId, string>;
  emptyText: string;
  onSelect: (entry: PaletteEntry) => void;
}

function PaletteResults({
  groups,
  activeEntry,
  labels,
  emptyText,
  onSelect,
}: PaletteResultsProps) {
  if (groups.length === 0) {
    return (
      <Typography
        color="text.secondary"
        sx={{ px: 1.5, py: 2, textAlign: 'center' }}
      >
        {emptyText}
      </Typography>
    );
  }
  return (
    <Box
      id={PALETTE_LISTBOX_ID}
      role="listbox"
      aria-labelledby={PALETTE_TITLE_ID}
      sx={{ maxHeight: 360, overflowY: 'auto' }}
    >
      {groups.map((group) => (
        <PaletteGroupBlock
          key={group.id}
          group={group}
          label={labels[group.id]}
          activeEntry={activeEntry}
          onSelect={onSelect}
        />
      ))}
    </Box>
  );
}

export function CommandPalette() {
  const { messages } = useTranslation();
  const closePalette = useUIStore((state) => state.closeCommandPalette);
  const selection = useCommandPalette();

  return (
    <Dialog
      open
      onClose={closePalette}
      fullWidth
      maxWidth="sm"
      aria-labelledby={PALETTE_TITLE_ID}
    >
      <Typography id={PALETTE_TITLE_ID} sx={VISUALLY_HIDDEN_SX}>
        {messages.commandPalette.dialogLabel}
      </Typography>
      <Box sx={{ px: 2, pt: 1, pb: 2 }}>
        <PaletteInput
          selection={selection}
          placeholder={messages.commandPalette.placeholder}
          label={messages.commandPalette.dialogLabel}
        />
        <PaletteResults
          groups={selection.groups}
          activeEntry={selection.activeEntry}
          labels={messages.commandPalette.groups}
          emptyText={messages.commandPalette.noResults}
          onSelect={selection.onSelectEntry}
        />
      </Box>
    </Dialog>
  );
}
