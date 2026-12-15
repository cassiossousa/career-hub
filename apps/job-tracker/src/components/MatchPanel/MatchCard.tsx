import { Card, CardContent, Typography } from '@mui/material';
import { useTranslation } from '../../i18n/Provider';
import { MatchPanel } from './MatchPanel';

export function MatchCard({
  jobId,
  applicationId,
}: {
  jobId: number;
  applicationId: number | undefined;
}) {
  const { messages } = useTranslation();
  return (
    <Card>
      <CardContent>
        <Typography component="h2" variant="h6" gutterBottom>
          {messages.match.title}
        </Typography>
        <MatchPanel jobId={jobId} applicationId={applicationId} />
      </CardContent>
    </Card>
  );
}
