import { Box, Button, Stack, Tab, Tabs, Typography } from '@mui/material';
import { useState } from 'react';
import { interpolate } from '../../i18n/interpolate';
import { useTranslation } from '../../i18n/Provider';
import { useApplicationTracker } from '../../services/api/applications';
import {
  APPLICATION_STATUS_ORDER,
  type Application,
  type ApplicationStatus,
  NEXT_APPLICATION_STATUS,
} from '../../services/types/application';
import { EmptyState, QueryGate } from '../AsyncStatus/AsyncStatus';

const STATUSES = APPLICATION_STATUS_ORDER;
const NEXT_STATUS = NEXT_APPLICATION_STATUS;

type AppMessages = ReturnType<typeof useTranslation>['messages'];

function groupByStatus(
  applications: Application[],
): Map<ApplicationStatus, Application[]> {
  const byStatus = new Map<ApplicationStatus, Application[]>();
  for (const status of STATUSES) {
    byStatus.set(status, []);
  }
  for (const app of applications) {
    byStatus.get(app.status)?.push(app);
  }
  return byStatus;
}

interface PipelineTabsProps {
  selected: number;
  counts: Map<ApplicationStatus, Application[]>;
  messages: AppMessages;
  onSelect: (index: number) => void;
}

function PipelineTabs({
  selected,
  counts,
  messages,
  onSelect,
}: PipelineTabsProps) {
  return (
    <Tabs
      value={selected}
      onChange={(_, value: number) => {
        onSelect(value);
      }}
      variant="scrollable"
      scrollButtons="auto"
      allowScrollButtonsMobile
      aria-label={messages.dashboard.pipeline.title}
    >
      {STATUSES.map((status, index) => (
        <Tab
          key={status}
          id={`pipeline-tab-${index}`}
          aria-controls={`pipeline-panel-${index}`}
          label={`${messages.applications.status[status]} (${(counts.get(status) ?? []).length})`}
        />
      ))}
    </Tabs>
  );
}

interface PipelineItemRowProps {
  app: Application;
  title: string;
  company: string | null;
  locale: string;
  messages: AppMessages;
  onAdvance: (app: Application) => void;
}

interface PipelineMetaProps {
  company: string | null;
  appliedAt: string | null | undefined;
  locale: string;
}

function PipelineMeta({ company, appliedAt, locale }: PipelineMetaProps) {
  return (
    <>
      {company !== null && (
        <Typography
          variant="caption"
          color="text.secondary"
          sx={{ display: 'block' }}
        >
          {company}
        </Typography>
      )}
      {appliedAt && (
        <Typography
          variant="caption"
          color="text.secondary"
          sx={{ display: 'block' }}
        >
          {new Date(appliedAt).toLocaleDateString(locale)}
        </Typography>
      )}
    </>
  );
}

interface AdvanceButtonProps {
  app: Application;
  title: string;
  nextStatus: ApplicationStatus;
  messages: AppMessages;
  onAdvance: (app: Application) => void;
}

function AdvanceButton({
  app,
  title,
  nextStatus,
  messages,
  onAdvance,
}: AdvanceButtonProps) {
  return (
    <Button
      size="small"
      variant="text"
      onClick={() => {
        onAdvance(app);
      }}
      aria-label={interpolate(messages.applications.advanceTo, {
        title,
        status: messages.applications.status[nextStatus],
      })}
      sx={{ mt: 0.5, px: 0, minWidth: 0 }}
    >
      → {messages.applications.status[nextStatus]}
    </Button>
  );
}

function PipelineItemRow({
  app,
  title,
  company,
  locale,
  messages,
  onAdvance,
}: PipelineItemRowProps) {
  const nextStatus = NEXT_STATUS[app.status];
  return (
    <Box
      sx={{
        p: 1.5,
        borderRadius: 1,
        bgcolor: 'action.hover',
        border: 1,
        borderColor: 'divider',
      }}
    >
      <Typography variant="body2" sx={{ fontWeight: 500 }}>
        {title}
      </Typography>
      <PipelineMeta
        company={company}
        appliedAt={app.appliedAt}
        locale={locale}
      />
      {nextStatus && (
        <AdvanceButton
          app={app}
          title={title}
          nextStatus={nextStatus}
          messages={messages}
          onAdvance={onAdvance}
        />
      )}
    </Box>
  );
}

interface PipelineBodyProps {
  selected: number;
  items: Application[];
  locale: string;
  messages: AppMessages;
  titleForJob: (jobId: number) => string;
  companyForJob: (jobId: number) => string | null;
  onAdvance: (app: Application) => void;
}

function PipelineBody({
  selected,
  items,
  locale,
  messages,
  titleForJob,
  companyForJob,
  onAdvance,
}: PipelineBodyProps) {
  return (
    <Box
      role="tabpanel"
      id={`pipeline-panel-${selected}`}
      aria-labelledby={`pipeline-tab-${selected}`}
    >
      {items.length === 0 ? (
        <Typography variant="body2" color="text.secondary">
          {messages.applications.noApplications}
        </Typography>
      ) : (
        <Stack spacing={1}>
          {items.map((app) => (
            <PipelineItemRow
              key={app.id}
              app={app}
              title={titleForJob(app.jobId)}
              company={companyForJob(app.jobId)}
              locale={locale}
              messages={messages}
              onAdvance={onAdvance}
            />
          ))}
        </Stack>
      )}
    </Box>
  );
}

interface PipelineLoadedProps {
  applications: Application[];
  selected: number;
  locale: string;
  messages: AppMessages;
  titleForJob: (jobId: number) => string;
  companyForJob: (jobId: number) => string | null;
  onAdvance: (app: Application) => void;
  onSelect: (index: number) => void;
}

function PipelineLoaded({
  applications,
  selected,
  locale,
  messages,
  titleForJob,
  companyForJob,
  onAdvance,
  onSelect,
}: PipelineLoadedProps) {
  const byStatus = groupByStatus(applications);
  const activeStatus = STATUSES[selected] ?? 'saved';
  const items = byStatus.get(activeStatus) ?? [];
  return (
    <Stack spacing={2}>
      <Typography component="h2" variant="h6">
        {messages.dashboard.pipeline.title}
      </Typography>
      <PipelineTabs
        selected={selected}
        counts={byStatus}
        messages={messages}
        onSelect={onSelect}
      />
      <PipelineBody
        selected={selected}
        items={items}
        locale={locale}
        messages={messages}
        titleForJob={titleForJob}
        companyForJob={companyForJob}
        onAdvance={onAdvance}
      />
    </Stack>
  );
}

export function ApplicationPipeline() {
  const { locale, messages } = useTranslation();
  const [selected, setSelected] = useState(0);
  const { applicationsQuery, updateApplication, titleForJob, companyForJob } =
    useApplicationTracker(messages.applications.jobFallback);
  const { mutate: updateApp } = updateApplication;

  const advance = (app: Application) => {
    const next = NEXT_STATUS[app.status];
    if (!next) return;
    updateApp({
      id: app.id,
      data: {
        status: next,
        ...(next === 'applied' && !app.appliedAt
          ? { appliedAt: new Date().toISOString().slice(0, 10) }
          : {}),
      },
    });
  };

  return (
    <QueryGate
      query={applicationsQuery}
      subject={messages.dashboard.pipeline.title}
      isEmpty={(page) => page.applications.length === 0}
      empty={<EmptyState title={messages.dashboard.pipeline.noApplications} />}
    >
      {(page) => (
        <PipelineLoaded
          applications={page.applications}
          selected={selected}
          locale={locale}
          messages={messages}
          titleForJob={titleForJob}
          companyForJob={companyForJob}
          onAdvance={advance}
          onSelect={setSelected}
        />
      )}
    </QueryGate>
  );
}
