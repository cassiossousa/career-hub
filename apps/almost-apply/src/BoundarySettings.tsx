import { Alert, Box, Stack, Typography } from '@mui/material';
import { useCallback, useEffect, useState } from 'react';
import { BoundaryCard } from './BoundaryCard';
import {
  type BoundaryDraft,
  type BoundarySaveResult,
  type BoundarySiteState,
  listBoundaryStates,
  resetBoundaryDraft,
  saveBoundaryDraft,
} from './lib/boundaryOptions';
import type { Status } from './lib/optionsSaves';

function saveStatus(result: BoundarySaveResult): Status {
  return result.kind === 'saved'
    ? { severity: 'success', text: 'Boundary saved.' }
    : { severity: 'error', text: result.error };
}

function useBoundaryEditor() {
  const [states, setStates] = useState<BoundarySiteState[] | null>(null);
  // Unsaved edits only - the effective draft is overrides[siteId] ?? state.draft.
  const [drafts, setDrafts] = useState<Record<string, BoundaryDraft>>({});
  const [statuses, setStatuses] = useState<Record<string, Status>>({});

  const reload = useCallback((): void => {
    void listBoundaryStates().then(setStates);
  }, []);

  useEffect(() => {
    reload();
  }, [reload]);

  const setStatus = (siteId: string, status: Status): void => {
    setStatuses((prev) => ({ ...prev, [siteId]: status }));
  };

  const clearDraft = (siteId: string): void => {
    setDrafts((prev) =>
      Object.fromEntries(
        Object.entries(prev).filter(([key]) => key !== siteId),
      ),
    );
  };

  const save = async (siteId: string): Promise<void> => {
    const draft =
      drafts[siteId] ?? states?.find((s) => s.entry.siteId === siteId)?.draft;
    if (!draft) return;
    const result = await saveBoundaryDraft(siteId, draft);
    setStatus(siteId, saveStatus(result));
    if (result.kind === 'saved') clearDraft(siteId);
    reload();
  };

  const reset = async (siteId: string): Promise<void> => {
    await resetBoundaryDraft(siteId);
    setStatus(siteId, {
      severity: 'success',
      text: 'Reset to the built-in spec.',
    });
    clearDraft(siteId);
    reload();
  };

  const setDraft = (siteId: string, draft: BoundaryDraft): void => {
    setDrafts((prev) => ({ ...prev, [siteId]: draft }));
  };

  return { states, drafts, statuses, save, reset, setDraft };
}

export function BoundarySettings() {
  const { states, drafts, statuses, save, reset, setDraft } =
    useBoundaryEditor();
  return (
    <Box sx={{ mt: 4 }}>
      <Typography variant="h6" component="h2" sx={{ mb: 1 }}>
        Submit boundaries
      </Typography>
      <Alert severity="info" sx={{ mb: 2 }}>
        Autofill only runs on pages where the submit limit is defined and found.
        If the boundary cannot be identified, nothing is filled.
      </Alert>
      {states === null && (
        <Typography variant="body2" color="text.secondary">
          Loading...
        </Typography>
      )}
      <Stack spacing={2}>
        {(states ?? []).map((state) => {
          const siteId = state.entry.siteId;
          return (
            <BoundaryCard
              key={siteId}
              state={state}
              draft={drafts[siteId] ?? state.draft}
              status={statuses[siteId] ?? null}
              onDraft={(draft) => {
                setDraft(siteId, draft);
              }}
              onSave={() => void save(siteId)}
              onReset={() => void reset(siteId)}
            />
          );
        })}
      </Stack>
    </Box>
  );
}
