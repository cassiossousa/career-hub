import { Box, Button, Stack, Typography } from '@mui/material';
import { interpolate } from '../../i18n/interpolate';
import type { useTranslation } from '../../i18n/Provider';
import {
  type Application,
  type ApplicationStatus,
  NEXT_APPLICATION_STATUS,
} from '../../services/types/application';

const NEXT_STATUS = NEXT_APPLICATION_STATUS;

type AppMessages = ReturnType<typeof useTranslation>['messages'];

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
      data-agent-id="button"
    >
      &rarr; {messages.applications.status[nextStatus]}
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

export interface PipelineItemContext {
  locale: string;
  messages: AppMessages;
  titleForJob: (jobId: number) => string;
  companyForJob: (jobId: number) => string | null;
  onAdvance: (app: Application) => void;
}

interface PipelineBodyProps extends PipelineItemContext {
  selected: number;
  items: Application[];
}

export function PipelineBody({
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
