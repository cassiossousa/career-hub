import { Stack, Tab, Tabs, Typography } from '@mui/material';
import { useState } from 'react';
import { useTranslation } from '../../i18n/Provider';
import { useApplicationTracker } from '../../services/api/applications';
import {
  APPLICATION_STATUS_ORDER,
  type Application,
  type ApplicationStatus,
  groupApplicationsByStatus,
  NEXT_APPLICATION_STATUS,
} from '../../services/types/application';
import { EmptyState } from '../AsyncStatus/AsyncStatus';
import { QueryGate } from '../AsyncStatus/QueryStatus';
import { PipelineBody, type PipelineItemContext } from './PipelineItemRow';

const STATUSES = APPLICATION_STATUS_ORDER;
const NEXT_STATUS = NEXT_APPLICATION_STATUS;

type AppMessages = ReturnType<typeof useTranslation>['messages'];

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
      data-agent-id="tabs-title"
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

interface PipelineLoadedProps extends PipelineItemContext {
  applications: Application[];
  selected: number;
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
  const byStatus = groupApplicationsByStatus(applications);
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
