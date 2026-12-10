import { EmptyState } from '@career-hub/ui/components';
import {
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Typography,
} from '@mui/material';
import { useClipboard } from '../../app/useClipboard';
import { LoadingState } from '../../components/AsyncStatus/AsyncStatus';
import { QueryErrorAlert } from '../../components/AsyncStatus/QueryStatus';
import { useTranslation } from '../../i18n/Provider';
import { useApplyArtifact } from '../../services/api/applyRuns';

type ArtifactQuery = ReturnType<typeof useApplyArtifact>;

function ArtifactStatus({
  query,
  name,
  loadingLabel,
  notFoundLabel,
}: {
  query: ArtifactQuery;
  name: string;
  loadingLabel: string;
  notFoundLabel: string;
}) {
  return (
    <>
      {query.isLoading && <LoadingState label={loadingLabel} />}
      {query.isError && (
        <QueryErrorAlert
          error={query.error}
          subject={name}
          onRetry={() => void query.refetch()}
        />
      )}
      {query.data === undefined && !query.isLoading && !query.isError && (
        <EmptyState title={notFoundLabel} />
      )}
    </>
  );
}

function ArtifactContent({ query }: { query: ArtifactQuery }) {
  if (query.data === undefined) return null;
  return (
    <Typography
      component="pre"
      variant="body2"
      sx={{ whiteSpace: 'pre-wrap', fontFamily: 'monospace' }}
    >
      {query.data.text}
    </Typography>
  );
}

interface ApplyArtifactPreviewProps {
  runId: number;
  name: string;
  open: boolean;
  onClose: () => void;
}

export function ApplyArtifactPreview({
  runId,
  name,
  open,
  onClose,
}: ApplyArtifactPreviewProps) {
  const { messages } = useTranslation();
  const { copy, copied } = useClipboard();
  const artifactQuery = useApplyArtifact(runId, name, { enabled: open });

  return (
    <Dialog open={open} onClose={onClose} maxWidth="md" fullWidth>
      <DialogTitle>{name}</DialogTitle>
      <DialogContent>
        <ArtifactStatus
          query={artifactQuery}
          name={name}
          loadingLabel={messages.common.loading}
          notFoundLabel={messages.common.notFound}
        />
        <ArtifactContent query={artifactQuery} />
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} data-agent-id="button-close">
          {messages.common.close}
        </Button>
        <Button
          disabled={artifactQuery.data === undefined}
          onClick={() => {
            if (artifactQuery.data !== undefined) {
              copy(artifactQuery.data.text);
            }
          }}
          data-agent-id="button"
        >
          {copied ? messages.apply.review.copied : messages.apply.review.copy}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
