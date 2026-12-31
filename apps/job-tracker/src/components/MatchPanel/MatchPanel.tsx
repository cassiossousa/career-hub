import { StatusChip } from '@career-hub/ui/components';
import { Button, Stack, Typography } from '@mui/material';
import { Link as RouterLink } from 'react-router-dom';
import { routePaths } from '../../app/routePaths';
import { useTranslation } from '../../i18n/Provider';
import { isApiError } from '../../services/api/client/errors';
import { useJobMatchAllAlgorithms } from '../../services/api/match';
import { matchScoreColor } from '../../services/jobMeta';
import type { MatchAlgorithm, MatchResult } from '../../services/types/match';
import { LoadingState } from '../AsyncStatus/AsyncStatus';
import { QueryErrorAlert } from '../AsyncStatus/QueryStatus';
import { MatchBreakdown } from './MatchBreakdown';

interface MatchPanelProps {
  jobId: number;
  applicationId?: number | undefined;
}

function AlgorithmScoreChip({
  algorithm,
  result,
}: {
  algorithm: MatchAlgorithm;
  result: MatchResult | undefined;
}) {
  const { messages } = useTranslation();
  const label = messages.match.algorithms[algorithm];

  if (result === undefined) {
    return <StatusChip label={label} variant="outlined" />;
  }
  return (
    <StatusChip
      label={`${label}: ${result.score}%`}
      color={matchScoreColor(result.score)}
      variant="outlined"
    />
  );
}

function PortfolioMissingNotice() {
  const { messages } = useTranslation();
  return (
    <Stack spacing={1}>
      <Typography variant="body2" color="text.secondary">
        {messages.match.portfolioRequired}
      </Typography>
      <Button
        component={RouterLink}
        to={routePaths.portfolio}
        size="small"
        variant="outlined"
        sx={{ alignSelf: 'flex-start' }}
      >
        {messages.match.setupPortfolio}
      </Button>
    </Stack>
  );
}

function MatchErrorAlerts({
  matches,
}: {
  matches: ReturnType<typeof useJobMatchAllAlgorithms>;
}) {
  const { messages } = useTranslation();
  return matches.map((match) =>
    match.isError && match.result === undefined ? (
      <QueryErrorAlert
        key={match.algorithm}
        error={match.error}
        subject={messages.match.algorithms[match.algorithm]}
      />
    ) : null,
  );
}

export function MatchPanel({ jobId, applicationId }: MatchPanelProps) {
  const { messages } = useTranslation();
  const matches = useJobMatchAllAlgorithms(jobId, { applicationId });

  const allLoading = matches.every((m) => m.isLoading);
  const allFailed = matches.every((m) => m.isError);
  const portfolioMissing =
    allFailed &&
    matches.every((m) => isApiError(m.error) && m.error.code === 'not_found');

  if (allLoading) {
    return <LoadingState label={messages.common.loading} />;
  }

  if (portfolioMissing) {
    return <PortfolioMissingNotice />;
  }

  const detail = matches.find((m) => m.algorithm === 'hybrid')?.result;

  return (
    <Stack spacing={2}>
      <Stack direction="row" sx={{ flexWrap: 'wrap', gap: 1 }}>
        {matches.map((match) => (
          <AlgorithmScoreChip
            key={match.algorithm}
            algorithm={match.algorithm}
            result={match.result}
          />
        ))}
      </Stack>
      <MatchErrorAlerts matches={matches} />
      {detail !== undefined && <MatchBreakdown result={detail} />}
    </Stack>
  );
}
