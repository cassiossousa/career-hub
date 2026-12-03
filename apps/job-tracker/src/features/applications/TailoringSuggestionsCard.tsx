import { Card, CardContent, Stack, Typography } from '@mui/material';
import { useState } from 'react';
import { LoadingState } from '../../components/AsyncStatus/AsyncStatus';
import { QueryErrorAlert } from '../../components/AsyncStatus/QueryStatus';
import { useTranslation } from '../../i18n/Provider';
import {
  useTailoringSuggestions,
  useTailorResume,
} from '../../services/api/resumeTailoring';
import type { ResumeDocument } from '../../services/types/resume';
import type { TailoredResume } from '../../services/types/tailoring';
import { DraftPreviewDialog } from './DraftPreviewDialog';
import { TailoringSuggestionsContent } from './TailoringSuggestionsContent';

interface TailoringSuggestionsCardProps {
  applicationId: number;
  canTailor: boolean;
  onUseDraft: (document: ResumeDocument) => void;
}

function useTailorDraft() {
  const [draft, setDraft] = useState<TailoredResume | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const openDraft = (result: TailoredResume) => {
    setDraft(result);
    setDialogOpen(true);
  };
  const closeDialog = () => {
    setDialogOpen(false);
  };
  return { draft, dialogOpen, openDraft, closeDialog };
}

export function TailoringSuggestionsCard({
  applicationId,
  canTailor,
  onUseDraft,
}: TailoringSuggestionsCardProps) {
  const { messages } = useTranslation();
  const t = messages.resumes.tailoring;
  const suggestionsQuery = useTailoringSuggestions(applicationId);
  const tailor = useTailorResume(applicationId);
  const { draft, dialogOpen, openDraft, closeDialog } = useTailorDraft();

  const suggestions = suggestionsQuery.data;

  return (
    <Card variant="outlined">
      <CardContent>
        <Stack spacing={2}>
          <Typography variant="subtitle1" component="h2">
            {t.title}
          </Typography>
          {suggestionsQuery.isLoading ? (
            <LoadingState label={messages.common.loading} />
          ) : suggestionsQuery.isError ? (
            <QueryErrorAlert error={suggestionsQuery.error} subject={t.title} />
          ) : suggestions !== undefined ? (
            <TailoringSuggestionsContent
              suggestions={suggestions}
              canTailor={canTailor}
              tailorPending={tailor.isPending}
              tailorError={tailor.error}
              onTailor={() => {
                tailor.mutate(undefined, { onSuccess: openDraft });
              }}
            />
          ) : null}
        </Stack>
      </CardContent>
      <DraftPreviewDialog
        draft={draft}
        open={dialogOpen}
        onUseDraft={onUseDraft}
        onClose={closeDialog}
      />
    </Card>
  );
}
