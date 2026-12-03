import { Button, Chip, Stack, TextField, Typography } from '@mui/material';
import { useMemo, useState } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import { routePaths } from '../../app/routePaths';
import { ApplicationStatusChip } from '../../components/ApplicationStatusChip/ApplicationStatusChip';
import { ApplicationStatusSelect } from '../../components/ApplicationStatusSelect/ApplicationStatusSelect';
import { ApplyRunStatusChip } from '../../components/ApplyRunStatusChip/ApplyRunStatusChip';
import { interpolate } from '../../i18n/interpolate';
import { useTranslation } from '../../i18n/Provider';
import { useUpdateApplication } from '../../services/api/applications';
import { useLatestApplyRun } from '../../services/api/applyRuns';
import { useJobSummariesFor } from '../../services/api/jobs';
import {
  type Application,
  type ApplicationStatus,
  type ApplicationUpdate,
  TERMINAL_APPLICATION_STATUSES,
} from '../../services/types/application';
import type { ApplyRun } from '../../services/types/applyRun';
import { AdvanceApplicationDialog } from './AdvanceApplicationDialog';
import { buildAdvanceUpdate } from './applicationActions';
import { JobDetailLink } from './EntityLinks';
import { NotesTextField } from './NotesTextField';

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function toDateTimeLocal(iso: string | null): string {
  if (iso === null) return '';
  const date = new Date(iso);
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}T${pad2(date.getHours())}:${pad2(date.getMinutes())}`;
}

function useNotesFollowUpDraft(application: Application) {
  const [notesDraft, setNotesDraft] = useState(application.notes ?? '');
  const [followUpDraft, setFollowUpDraft] = useState(() =>
    toDateTimeLocal(application.followUpAt),
  );
  const [savedFlash, setSavedFlash] = useState(false);

  const draftFollowUpMs =
    followUpDraft === '' ? null : new Date(followUpDraft).getTime();
  const savedFollowUpMs =
    application.followUpAt === null
      ? null
      : new Date(application.followUpAt).getTime();
  const dirty =
    notesDraft.trim() !== (application.notes ?? '') ||
    draftFollowUpMs !== savedFollowUpMs;

  const buildUpdate = (): ApplicationUpdate => {
    const data: ApplicationUpdate = {};
    const trimmed = notesDraft.trim();
    if (trimmed !== (application.notes ?? '')) {
      data.notes = trimmed === '' ? null : trimmed;
    }
    if (draftFollowUpMs !== savedFollowUpMs) {
      data.followUpAt =
        draftFollowUpMs === null
          ? null
          : new Date(draftFollowUpMs).toISOString();
    }
    return data;
  };

  return {
    notesDraft,
    setNotesDraft,
    followUpDraft,
    setFollowUpDraft,
    savedFlash,
    dirty,
    buildUpdate,
    markSaved: () => {
      setSavedFlash(true);
    },
  };
}

function LatestRunRow({ latestRun }: { latestRun: ApplyRun }) {
  const { messages } = useTranslation();
  return (
    <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
      <Typography variant="body2" color="text.secondary">
        {messages.apply.review.latestRun}:
      </Typography>
      <ApplyRunStatusChip status={latestRun.status} />
      <RouterLink to={routePaths.applyRun(String(latestRun.id))}>
        {messages.apply.review.viewRun}
      </RouterLink>
    </Stack>
  );
}

function OverviewHeader({
  application,
  title,
  company,
  latestRun,
}: {
  application: Application;
  title: string;
  company: string | null;
  latestRun: ApplyRun | undefined;
}) {
  const { messages } = useTranslation();
  return (
    <Stack spacing={1}>
      <Typography component="h2" variant="h6">
        <JobDetailLink jobId={application.jobId}>{title}</JobDetailLink>
      </Typography>
      {company !== null && (
        <Typography variant="body2" color="text.secondary">
          {messages.applicationHub.overview.company}: {company}
        </Typography>
      )}
      <Stack direction="row" sx={{ flexWrap: 'wrap', gap: 1 }}>
        <ApplicationStatusChip status={application.status} />
        {application.tags.map((tag) => (
          <Chip key={tag} label={tag} size="small" variant="outlined" />
        ))}
      </Stack>
      {latestRun !== undefined && <LatestRunRow latestRun={latestRun} />}
    </Stack>
  );
}

function StatusAdvanceControl({
  application,
  title,
  applyUpdate,
}: {
  application: Application;
  title: string;
  applyUpdate: (data: ApplicationUpdate) => void;
}) {
  const [pendingTarget, setPendingTarget] = useState<ApplicationStatus | null>(
    null,
  );

  const requestStatus = (target: ApplicationStatus) => {
    if (target === application.status) return;
    if (TERMINAL_APPLICATION_STATUSES.has(target)) {
      setPendingTarget(target);
      return;
    }
    const data = buildAdvanceUpdate(application, target);
    if (data !== null) applyUpdate(data);
  };

  return (
    <>
      <ApplicationStatusSelect
        value={application.status}
        sx={{ maxWidth: 240 }}
        onChange={requestStatus}
      />
      <AdvanceApplicationDialog
        open={pendingTarget !== null}
        title={title}
        target={pendingTarget ?? 'rejected'}
        onConfirm={(reason) => {
          const target = pendingTarget;
          setPendingTarget(null);
          if (target === null) return;
          const data = buildAdvanceUpdate(application, target, { reason });
          if (data !== null) applyUpdate(data);
        }}
        onCancel={() => {
          setPendingTarget(null);
        }}
      />
    </>
  );
}

function OverviewDates({ application }: { application: Application }) {
  const { locale, messages } = useTranslation();
  const t = messages.applicationHub.overview;
  return (
    <Typography variant="body2" color="text.secondary">
      {t.appliedAt}:{' '}
      {application.appliedAt === null
        ? '-'
        : new Date(application.appliedAt).toLocaleDateString(locale)}
      {' | '}
      {t.statusChangedAt}:{' '}
      {new Date(application.statusChangedAt).toLocaleString(locale)}
    </Typography>
  );
}

function OverviewEditor({
  application,
  title,
}: {
  application: Application;
  title: string;
}) {
  const { messages } = useTranslation();
  const t = messages.applicationHub.overview;
  const updateMutation = useUpdateApplication();
  const draft = useNotesFollowUpDraft(application);

  const applyUpdate = (data: ApplicationUpdate) => {
    updateMutation.mutate(
      { id: application.id, data },
      { onSuccess: draft.markSaved },
    );
  };

  const saveNotes = () => {
    const data = draft.buildUpdate();
    if (Object.keys(data).length > 0) applyUpdate(data);
  };

  return (
    <Stack spacing={2} sx={{ maxWidth: 560 }}>
      <StatusAdvanceControl
        application={application}
        title={title}
        applyUpdate={applyUpdate}
      />
      <TextField
        size="small"
        type="datetime-local"
        label={t.followUp}
        helperText={t.followUpHint}
        value={draft.followUpDraft}
        onChange={(e) => {
          draft.setFollowUpDraft(e.target.value);
        }}
        slotProps={{ inputLabel: { shrink: true } }}
      />
      <NotesTextField
        minRows={3}
        label={t.notes}
        value={draft.notesDraft}
        onChange={draft.setNotesDraft}
      />
      <Stack direction="row" sx={{ gap: 1, alignItems: 'center' }}>
        <Button
          variant="contained"
          size="small"
          disabled={!draft.dirty || updateMutation.isPending}
          onClick={saveNotes}
        >
          {t.save}
        </Button>
        {draft.savedFlash && (
          <Typography variant="body2" color="text.secondary">
            {messages.common.saved}
          </Typography>
        )}
      </Stack>
      <OverviewDates application={application} />
    </Stack>
  );
}

export function HubOverview({ application }: { application: Application }) {
  const { messages } = useTranslation();
  const jobIds = useMemo(() => [application.jobId], [application.jobId]);
  const jobSummaries = useJobSummariesFor(jobIds);
  const latestRunQuery = useLatestApplyRun(application.id);
  const latestRun = latestRunQuery.data?.runs[0];

  const summary = jobSummaries.get(application.jobId) ?? null;
  const title =
    summary?.title ??
    interpolate(messages.applications.jobFallback, {
      id: String(application.jobId),
    });

  return (
    <Stack spacing={3}>
      <OverviewHeader
        application={application}
        title={title}
        company={summary?.company ?? null}
        latestRun={latestRun}
      />
      <OverviewEditor application={application} title={title} />
    </Stack>
  );
}
