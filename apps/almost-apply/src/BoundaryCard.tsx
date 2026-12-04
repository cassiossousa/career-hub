import {
  Alert,
  Box,
  Button,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import type { BoundaryDraft, BoundarySiteState } from './lib/boundaryOptions';
import type { Status } from './lib/optionsSaves';

function sourceLabel(source: BoundarySiteState['source']): string {
  if (source === 'override') return 'Custom spec saved.';
  if (source === 'default') return 'Using the built-in spec.';
  return 'No boundary defined - autofill is blocked for this site.';
}

function BoundaryFields({
  siteId,
  draft,
  onDraft,
}: {
  siteId: string;
  draft: BoundaryDraft;
  onDraft: (draft: BoundaryDraft) => void;
}) {
  return (
    <>
      <TextField
        label="Submit control selector (CSS)"
        value={draft.selector}
        onChange={(e) => {
          onDraft({ ...draft, selector: e.target.value });
        }}
        placeholder="button[type=submit]"
        fullWidth
        margin="dense"
        helperText="Optional. CSS selector matching the element that submits the application."
        data-agent-id={`boundary-selector-${siteId}`}
      />
      <TextField
        label="Submit control label pattern (regex)"
        value={draft.labelPattern}
        onChange={(e) => {
          onDraft({ ...draft, labelPattern: e.target.value });
        }}
        placeholder="submit application|enviar candidatura"
        fullWidth
        margin="dense"
        helperText="Optional. Regex matched against the control's text. At least one matcher is required; both empty disables autofill for this site."
        data-agent-id={`boundary-pattern-${siteId}`}
      />
    </>
  );
}

function BoundaryActions({
  siteId,
  onSave,
  onReset,
}: {
  siteId: string;
  onSave: () => void;
  onReset: () => void;
}) {
  return (
    <Stack direction="row" spacing={1} sx={{ mt: 1 }}>
      <Button
        variant="contained"
        size="small"
        onClick={onSave}
        data-agent-id={`boundary-save-${siteId}`}
      >
        Save boundary
      </Button>
      <Button
        variant="text"
        size="small"
        onClick={onReset}
        data-agent-id={`boundary-reset-${siteId}`}
      >
        Reset to default
      </Button>
    </Stack>
  );
}

export function BoundaryCard({
  state,
  draft,
  status,
  onDraft,
  onSave,
  onReset,
}: {
  state: BoundarySiteState;
  draft: BoundaryDraft;
  status: Status | null;
  onDraft: (draft: BoundaryDraft) => void;
  onSave: () => void;
  onReset: () => void;
}) {
  const siteId = state.entry.siteId;
  return (
    <Box
      sx={{
        border: 1,
        borderColor: 'divider',
        borderRadius: 1,
        p: 2,
      }}
    >
      <Typography variant="subtitle1" component="h3">
        {state.entry.name}
      </Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
        {sourceLabel(state.source)}
      </Typography>
      <BoundaryFields siteId={siteId} draft={draft} onDraft={onDraft} />
      <BoundaryActions siteId={siteId} onSave={onSave} onReset={onReset} />
      {status && (
        <Alert severity={status.severity} sx={{ mt: 1 }}>
          {status.text}
        </Alert>
      )}
    </Box>
  );
}
