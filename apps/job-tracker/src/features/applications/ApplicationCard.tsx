import { Card, CardContent, Stack } from '@mui/material';
import {
  daysInCurrentStatus,
  isQuietApplication,
} from '../../services/applicationStaleness';
import {
  type Application,
  type ApplicationStatus,
  NEXT_APPLICATION_STATUS,
} from '../../services/types/application';
import { ApplicationCardActions } from './ApplicationCardActions';
import { ApplicationNotes } from './ApplicationCardNotes';
import { ApplicationCardHeading } from './ApplicationCardParts';

interface ApplicationCardProps {
  application: Application;
  title: string;
  company: string | null;
  selected: boolean;
  onToggleSelect: (id: number) => void;
  onRequestAdvance: (
    application: Application,
    target: ApplicationStatus,
  ) => void;
}

export function ApplicationCard({
  application,
  title,
  company,
  selected,
  onToggleSelect,
  onRequestAdvance,
}: ApplicationCardProps) {
  const nextStatus = NEXT_APPLICATION_STATUS[application.status];
  const quietDays = isQuietApplication(application)
    ? daysInCurrentStatus(application)
    : null;

  return (
    <Card variant="outlined">
      <CardContent>
        <Stack spacing={1}>
          <ApplicationCardHeading
            application={application}
            title={title}
            company={company}
            selected={selected}
            quietDays={quietDays}
            onToggleSelect={onToggleSelect}
          />

          <ApplicationNotes application={application} />

          <ApplicationCardActions
            application={application}
            nextStatus={nextStatus}
            onRequestAdvance={onRequestAdvance}
          />
        </Stack>
      </CardContent>
    </Card>
  );
}
