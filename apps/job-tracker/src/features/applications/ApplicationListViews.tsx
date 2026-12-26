import { Grid, Stack, Typography } from '@mui/material';
import type { ReactNode } from 'react';
import { useTranslation } from '../../i18n/Provider';
import type {
  Application,
  ApplicationStatus,
} from '../../services/types/application';
import { ApplicationBoard } from './ApplicationBoard';
import { ApplicationCard } from './ApplicationCard';
import { BulkActionsRow } from './ApplicationListBulk';
import { ToolbarRow } from './ApplicationListToolbar';
import { ApplicationTable } from './ApplicationTable';
import type { JobLookupData, ViewMode } from './applicationListState';
import type { ApplicationSort } from './applicationSort';
import { sortApplications } from './applicationSort';

function ApplicationCardGrid({
  applications,
  selected,
  titleFor,
  companyForJob,
  onToggleSelect,
  onRequestAdvance,
}: {
  applications: Application[];
  selected: ReadonlySet<number>;
  titleFor: (app: Application) => string;
  companyForJob: (jobId: number) => string | null;
  onToggleSelect: (id: number) => void;
  onRequestAdvance: (
    application: Application,
    target: ApplicationStatus,
  ) => void;
}) {
  return (
    <Grid container spacing={2}>
      {applications.map((app) => (
        <Grid size={{ xs: 12, md: 6 }} key={app.id}>
          <ApplicationCard
            application={app}
            title={titleFor(app)}
            company={companyForJob(app.jobId)}
            selected={selected.has(app.id)}
            onToggleSelect={onToggleSelect}
            onRequestAdvance={onRequestAdvance}
          />
        </Grid>
      ))}
    </Grid>
  );
}

interface ApplicationViewHandlers {
  onToggleSelect: (id: number) => void;
  onRequestAdvance: (
    application: Application,
    target: ApplicationStatus,
  ) => void;
}

interface ApplicationViewsProps extends ApplicationViewHandlers, JobLookupData {
  view: ViewMode;
  applications: Application[];
  selected: ReadonlySet<number>;
}

function ApplicationViews({
  view,
  applications,
  selected,
  titleFor,
  companyForJob,
  summaryForJob,
  onToggleSelect,
  onRequestAdvance,
}: ApplicationViewsProps) {
  if (view === 'board') {
    return (
      <ApplicationBoard
        applications={applications}
        onMove={(app, target) => {
          onRequestAdvance(app, target);
        }}
      />
    );
  }
  if (view === 'table') {
    return (
      <ApplicationTable
        applications={applications}
        selected={selected}
        titleFor={titleFor}
        summaryForJob={summaryForJob}
        onToggleSelect={onToggleSelect}
        onRequestAdvance={onRequestAdvance}
      />
    );
  }
  return (
    <ApplicationCardGrid
      applications={applications}
      selected={selected}
      titleFor={titleFor}
      companyForJob={companyForJob}
      onToggleSelect={onToggleSelect}
      onRequestAdvance={onRequestAdvance}
    />
  );
}

interface ApplicationResultsProps extends JobLookupData {
  applications: Application[];
  total: number;
  view: ViewMode;
  sort: ApplicationSort;
  selected: ReadonlySet<number>;
  titleByJobId: Map<number, string>;
  onToggleSelect: (id: number) => void;
  onRequestAdvance: (apps: Application[], target: ApplicationStatus) => void;
}

function ResultsHeader({
  total,
  actions,
}: {
  total: number;
  actions: ReactNode;
}) {
  const { messages } = useTranslation();
  return (
    <ToolbarRow>
      <Typography component="h2" variant="h6">
        {messages.applications.title} ({total})
      </Typography>
      {actions}
    </ToolbarRow>
  );
}

export function ApplicationResults({
  applications,
  total,
  view,
  sort,
  selected,
  titleFor,
  companyForJob,
  summaryForJob,
  titleByJobId,
  onToggleSelect,
  onRequestAdvance,
}: ApplicationResultsProps) {
  const sorted = sortApplications(applications, sort, titleFor, companyForJob);
  return (
    <Stack spacing={2}>
      <ResultsHeader
        total={total}
        actions={
          <BulkActionsRow
            applications={sorted}
            selected={selected}
            view={view}
            titleByJobId={titleByJobId}
            onAdvanceSelected={onRequestAdvance}
          />
        }
      />
      <ApplicationViews
        view={view}
        applications={sorted}
        selected={selected}
        titleFor={titleFor}
        companyForJob={companyForJob}
        summaryForJob={summaryForJob}
        onToggleSelect={onToggleSelect}
        onRequestAdvance={(app, target) => {
          onRequestAdvance([app], target);
        }}
      />
    </Stack>
  );
}
