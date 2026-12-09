import { Button, Stack } from '@mui/material';
import { useNavigate } from 'react-router-dom';
import { routePaths } from '../../app/routePaths';
import { ApplicationStatusSelect } from '../../components/ApplicationStatusSelect/ApplicationStatusSelect';
import { useTranslation } from '../../i18n/Provider';
import type {
  Application,
  ApplicationStatus,
} from '../../services/types/application';

function NextStatusButton({
  application,
  nextStatus,
  onRequestAdvance,
}: {
  application: Application;
  nextStatus: ApplicationStatus;
  onRequestAdvance: (
    application: Application,
    target: ApplicationStatus,
  ) => void;
}) {
  const { messages } = useTranslation();
  return (
    <Button
      size="small"
      variant="text"
      onClick={() => {
        onRequestAdvance(application, nextStatus);
      }}
      data-agent-id="button"
    >
      &rarr; {messages.applications.status[nextStatus]}
    </Button>
  );
}

function ViewApplicationButton({ application }: { application: Application }) {
  const { messages } = useTranslation();
  const navigate = useNavigate();
  return (
    <Button
      size="small"
      variant="outlined"
      sx={{ marginInlineStart: 'auto' }}
      onClick={() => {
        void navigate(routePaths.applicationDetail(String(application.id)));
      }}
      data-agent-id="button-view-application"
    >
      {messages.applications.viewApplication}
    </Button>
  );
}

export function ApplicationCardActions({
  application,
  nextStatus,
  onRequestAdvance,
}: {
  application: Application;
  nextStatus: ApplicationStatus | undefined;
  onRequestAdvance: (
    application: Application,
    target: ApplicationStatus,
  ) => void;
}) {
  return (
    <Stack
      direction="row"
      sx={{ alignItems: 'center', flexWrap: 'wrap', gap: 1 }}
    >
      <ApplicationStatusSelect
        value={application.status}
        onChange={(status) => {
          onRequestAdvance(application, status);
        }}
        data-agent-id="application-status-select"
      />
      {nextStatus !== undefined && (
        <NextStatusButton
          application={application}
          nextStatus={nextStatus}
          onRequestAdvance={onRequestAdvance}
        />
      )}
      <ViewApplicationButton application={application} />
    </Stack>
  );
}
