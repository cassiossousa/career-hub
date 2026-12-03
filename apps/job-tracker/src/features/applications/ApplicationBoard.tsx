import { Box, Card, CardContent, Stack, Typography } from '@mui/material';
import { type Dispatch, type SetStateAction, useState } from 'react';
import { ApplicationStatusChip } from '../../components/ApplicationStatusChip/ApplicationStatusChip';
import { useTranslation } from '../../i18n/Provider';
import { useApplicationTracker } from '../../services/api/applications';
import {
  APPLICATION_STATUS_ORDER,
  type Application,
  type ApplicationStatus,
} from '../../services/types/application';

interface ApplicationBoardProps {
  applications: Application[];
  onMove: (application: Application, target: ApplicationStatus) => void;
}

function BoardCard({
  application,
  title,
  company,
  onDragStart,
}: {
  application: Application;
  title: string;
  company: string | null;
  onDragStart: (id: number) => void;
}) {
  return (
    <Card
      variant="outlined"
      draggable
      onDragStart={() => {
        onDragStart(application.id);
      }}
      sx={{ cursor: 'grab' }}
    >
      <CardContent sx={{ p: 1.5, '&:last-child': { pb: 1.5 } }}>
        <Typography variant="body2" sx={{ fontWeight: 500 }}>
          {title}
        </Typography>
        {company !== null && (
          <Typography variant="caption" color="text.secondary">
            {company}
          </Typography>
        )}
        {application.appliedAt && (
          <Typography variant="caption" color="text.secondary">
            {application.appliedAt}
          </Typography>
        )}
      </CardContent>
    </Card>
  );
}

function groupByStatus(
  applications: Application[],
): Map<ApplicationStatus, Application[]> {
  const byStatus = new Map<ApplicationStatus, Application[]>();
  for (const status of APPLICATION_STATUS_ORDER) {
    byStatus.set(status, []);
  }
  for (const app of applications) {
    byStatus.get(app.status)?.push(app);
  }
  return byStatus;
}

function ColumnHeader({
  status,
  count,
}: {
  status: ApplicationStatus;
  count: number;
}) {
  return (
    <Stack
      direction="row"
      sx={{ justifyContent: 'space-between', alignItems: 'center' }}
    >
      <ApplicationStatusChip status={status} />
      <Typography variant="caption" color="text.secondary">
        {count}
      </Typography>
    </Stack>
  );
}

interface BoardColumnProps {
  status: ApplicationStatus;
  items: Application[];
  isDropTarget: boolean;
  titleForJob: (jobId: number) => string;
  companyForJob: (jobId: number) => string | null;
  onDragOver: () => void;
  onDragLeave: () => void;
  onDrop: () => void;
  onDragStartCard: (id: number) => void;
}

function columnSx(isDropTarget: boolean) {
  return {
    flex: '1 0 180px',
    minWidth: 160,
    maxWidth: 260,
    borderRadius: 1,
    border: 1,
    borderStyle: 'dashed',
    borderColor: isDropTarget ? 'primary.main' : 'divider',
    bgcolor: isDropTarget ? 'action.hover' : 'transparent',
    p: 1,
  } as const;
}

function BoardColumn({
  status,
  items,
  isDropTarget,
  titleForJob,
  companyForJob,
  onDragOver,
  onDragLeave,
  onDrop,
  onDragStartCard,
}: BoardColumnProps) {
  return (
    <Box
      onDragOver={(e) => {
        e.preventDefault();
        onDragOver();
      }}
      onDragLeave={onDragLeave}
      onDrop={(e) => {
        e.preventDefault();
        onDrop();
      }}
      sx={columnSx(isDropTarget)}
    >
      <Stack spacing={1}>
        <ColumnHeader status={status} count={items.length} />
        <BoardColumnCards
          items={items}
          titleForJob={titleForJob}
          companyForJob={companyForJob}
          onDragStartCard={onDragStartCard}
        />
      </Stack>
    </Box>
  );
}

function BoardColumnCards({
  items,
  titleForJob,
  companyForJob,
  onDragStartCard,
}: Pick<
  BoardColumnProps,
  'items' | 'titleForJob' | 'companyForJob' | 'onDragStartCard'
>) {
  return (
    <>
      {items.map((app) => (
        <BoardCard
          key={app.id}
          application={app}
          title={titleForJob(app.jobId)}
          company={companyForJob(app.jobId)}
          onDragStart={onDragStartCard}
        />
      ))}
    </>
  );
}

interface BoardDragContext {
  applications: Application[];
  draggedId: number | null;
  onMove: (application: Application, target: ApplicationStatus) => void;
  setDraggedId: Dispatch<SetStateAction<number | null>>;
  setDropTarget: Dispatch<SetStateAction<ApplicationStatus | null>>;
}

function boardDropHandlers(status: ApplicationStatus, ctx: BoardDragContext) {
  return {
    onDragOver: () => {
      ctx.setDropTarget(status);
    },
    onDragLeave: () => {
      ctx.setDropTarget((current) => (current === status ? null : current));
    },
    onDrop: () => {
      const app = ctx.applications.find((a) => a.id === ctx.draggedId);
      ctx.setDraggedId(null);
      ctx.setDropTarget(null);
      if (app !== undefined && app.status !== status) {
        ctx.onMove(app, status);
      }
    },
  };
}

export function ApplicationBoard({
  applications,
  onMove,
}: ApplicationBoardProps) {
  const { messages } = useTranslation();
  const { titleForJob, companyForJob } = useApplicationTracker(
    messages.applications.jobFallback,
  );
  const [draggedId, setDraggedId] = useState<number | null>(null);
  const [dropTarget, setDropTarget] = useState<ApplicationStatus | null>(null);
  const byStatus = groupByStatus(applications);
  const dragContext: BoardDragContext = {
    applications,
    draggedId,
    onMove,
    setDraggedId,
    setDropTarget,
  };

  return (
    <Box
      sx={{
        display: 'flex',
        gap: 1.5,
        overflowX: 'auto',
        pb: 1,
        alignItems: 'flex-start',
      }}
    >
      {APPLICATION_STATUS_ORDER.map((status) => (
        <BoardColumn
          key={status}
          status={status}
          items={byStatus.get(status) ?? []}
          isDropTarget={dropTarget === status}
          titleForJob={titleForJob}
          companyForJob={companyForJob}
          {...boardDropHandlers(status, dragContext)}
          onDragStartCard={setDraggedId}
        />
      ))}
    </Box>
  );
}
