import { resolvePlural } from '@career-hub/i18n';
import {
  Button,
  Card,
  CardContent,
  Checkbox,
  Stack,
  Typography,
} from '@mui/material';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ApplicationStatusChip } from '../../components/ApplicationStatusChip/ApplicationStatusChip';
import { ApplicationStatusSelect } from '../../components/ApplicationStatusSelect/ApplicationStatusSelect';
import { interpolate } from '../../i18n/interpolate';
import { useTranslation } from '../../i18n/Provider';
import { useUpdateApplication } from '../../services/api/applications';
import {
  daysInCurrentStatus,
  isQuietApplication,
} from '../../services/applicationStaleness';
import {
  type Application,
  type ApplicationStatus,
  NEXT_APPLICATION_STATUS,
  TERMINAL_APPLICATION_STATUSES,
} from '../../services/types/application';
import { applicationDetailPath, JobDetailLink } from './EntityLinks';
import { NotesTextField } from './NotesTextField';

const renderedAtMs = Date.now();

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

function FollowUpCaption({ application }: { application: Application }) {
  const { messages, locale } = useTranslation();
  if (application.followUpAt == null) {
    return null;
  }
  const overdue =
    new Date(application.followUpAt).getTime() <= renderedAtMs &&
    !TERMINAL_APPLICATION_STATUSES.has(application.status);
  return (
    <Typography
      variant="caption"
      color={overdue ? 'warning.main' : 'text.secondary'}
    >
      {messages.applications.followUp}:{' '}
      {new Date(application.followUpAt).toLocaleDateString(locale)}
    </Typography>
  );
}

function QuietDaysCaption({ days }: { days: number | null }) {
  const { messages, locale } = useTranslation();
  if (days === null) {
    return null;
  }
  return (
    <Typography variant="caption" color="warning.main">
      {interpolate(
        resolvePlural(messages.applications.quietDays, days, locale),
        {
          days: String(days),
        },
      )}
    </Typography>
  );
}

function ApplicationMetaChips({
  application,
  quietDays,
}: {
  application: Application;
  quietDays: number | null;
}) {
  const { messages, locale } = useTranslation();
  return (
    <Stack direction="row" sx={{ flexWrap: 'wrap', gap: 1 }}>
      <ApplicationStatusChip status={application.status} />
      {application.appliedAt && (
        <Typography variant="caption" color="text.secondary">
          {messages.applications.appliedAt}:{' '}
          {new Date(application.appliedAt).toLocaleDateString(locale)}
        </Typography>
      )}
      <FollowUpCaption application={application} />
      <Typography variant="caption" color="text.secondary">
        {messages.applications.statusChangedAt}:{' '}
        {new Date(application.statusChangedAt).toLocaleDateString(locale)}
      </Typography>
      <QuietDaysCaption days={quietDays} />
    </Stack>
  );
}

function NotesEditForm({
  application,
  onDone,
}: {
  application: Application;
  onDone: () => void;
}) {
  const { messages } = useTranslation();
  const updateMutation = useUpdateApplication();
  const [notesDraft, setNotesDraft] = useState(application.notes ?? '');

  const saveNotes = () => {
    const trimmed = notesDraft.trim();
    updateMutation.mutate({
      id: application.id,
      data: { notes: trimmed === '' ? null : trimmed },
    });
    onDone();
  };

  const cancel = () => {
    setNotesDraft(application.notes ?? '');
    onDone();
  };

  return (
    <Stack spacing={1}>
      <NotesTextField
        minRows={2}
        label={messages.applications.notes}
        value={notesDraft}
        onChange={setNotesDraft}
      />
      <Stack direction="row" spacing={1}>
        <Button size="small" variant="contained" onClick={saveNotes}>
          {messages.common.save}
        </Button>
        <Button size="small" onClick={cancel}>
          {messages.common.cancel}
        </Button>
      </Stack>
    </Stack>
  );
}

function ApplicationNotes({ application }: { application: Application }) {
  const { messages } = useTranslation();
  const [editingNotes, setEditingNotes] = useState(false);

  if (editingNotes) {
    return (
      <NotesEditForm
        application={application}
        onDone={() => {
          setEditingNotes(false);
        }}
      />
    );
  }
  return (
    <>
      {application.notes && (
        <Typography
          variant="body2"
          color="text.secondary"
          sx={{ whiteSpace: 'pre-wrap' }}
        >
          {application.notes}
        </Typography>
      )}
      <Button
        size="small"
        sx={{ alignSelf: 'flex-start', px: 0, minWidth: 0 }}
        onClick={() => {
          setEditingNotes(true);
        }}
      >
        {application.notes ? messages.common.edit : messages.common.add}
      </Button>
    </>
  );
}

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
    >
      → {messages.applications.status[nextStatus]}
    </Button>
  );
}

function ApplicationCardActions({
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
  const { messages } = useTranslation();
  const navigate = useNavigate();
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
      />
      {nextStatus !== undefined && (
        <NextStatusButton
          application={application}
          nextStatus={nextStatus}
          onRequestAdvance={onRequestAdvance}
        />
      )}
      <Button
        size="small"
        variant="outlined"
        sx={{ marginInlineStart: 'auto' }}
        onClick={() => {
          void navigate(applicationDetailPath(application.id));
        }}
      >
        {messages.applications.viewApplication}
      </Button>
    </Stack>
  );
}

function CardJobTitle({
  application,
  title,
  company,
}: {
  application: Application;
  title: string;
  company: string | null;
}) {
  const { messages } = useTranslation();
  return (
    <>
      <Typography component="h3" variant="h6" noWrap>
        {title}
      </Typography>
      <Typography variant="body2" color="text.secondary" noWrap>
        <JobDetailLink
          jobId={application.jobId}
          variant="body2"
          color="text.secondary"
        >
          {company ??
            interpolate(messages.applications.jobFallback, {
              id: String(application.jobId),
            })}
        </JobDetailLink>
      </Typography>
    </>
  );
}

function ApplicationCardHeading({
  application,
  title,
  company,
  selected,
  quietDays,
  onToggleSelect,
}: {
  application: Application;
  title: string;
  company: string | null;
  selected: boolean;
  quietDays: number | null;
  onToggleSelect: (id: number) => void;
}) {
  return (
    <Stack direction="row" sx={{ alignItems: 'flex-start', gap: 1 }}>
      <Checkbox
        checked={selected}
        onChange={() => {
          onToggleSelect(application.id);
        }}
        slotProps={{
          input: { 'aria-label': `Select ${title}` },
        }}
        sx={{ p: 0, mt: -0.5 }}
      />
      <Stack spacing={0.5} sx={{ flex: 1, minWidth: 0 }}>
        <CardJobTitle
          application={application}
          title={title}
          company={company}
        />
        <ApplicationMetaChips application={application} quietDays={quietDays} />
      </Stack>
    </Stack>
  );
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
