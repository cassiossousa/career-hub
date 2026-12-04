import {
  Checkbox,
  TableCell,
  TableHead,
  TableRow,
  Typography,
} from '@mui/material';
import { ApplicationStatusChip } from '../../components/ApplicationStatusChip/ApplicationStatusChip';
import { ApplicationStatusSelect } from '../../components/ApplicationStatusSelect/ApplicationStatusSelect';
import { interpolate } from '../../i18n/interpolate';
import { useTranslation } from '../../i18n/Provider';
import type { JobSummary } from '../../services/api/jobs';
import {
  type Application,
  type ApplicationStatus,
  TERMINAL_APPLICATION_STATUSES,
} from '../../services/types/application';
import { ApplicationDetailLink, JobDetailLink } from './EntityLinks';

const EMPTY_CELL = '-';

const renderedAtMs = Date.now();

function isFollowUpOverdue(application: Application): boolean {
  return (
    application.followUpAt != null &&
    new Date(application.followUpAt).getTime() <= renderedAtMs &&
    !TERMINAL_APPLICATION_STATUSES.has(application.status)
  );
}

function SelectCell({
  checked,
  ariaLabel,
  onToggle,
}: {
  checked: boolean;
  ariaLabel: string;
  onToggle: () => void;
}) {
  return (
    <TableCell padding="checkbox">
      <Checkbox
        checked={checked}
        onChange={onToggle}
        slotProps={{ input: { 'aria-label': ariaLabel } }}
        data-agent-id="checkbox"
      />
    </TableCell>
  );
}

function TitleCell({
  applicationId,
  title,
}: {
  applicationId: number;
  title: string;
}) {
  return (
    <TableCell>
      <ApplicationDetailLink
        applicationId={applicationId}
        variant="body2"
        sx={{ fontWeight: 500 }}
      >
        {title}
      </ApplicationDetailLink>
    </TableCell>
  );
}

function CompanyCell({
  jobId,
  summary,
}: {
  jobId: number;
  summary: JobSummary | null;
}) {
  const { messages } = useTranslation();
  return (
    <TableCell>
      <JobDetailLink jobId={jobId} variant="body2">
        {summary?.company ??
          interpolate(messages.applications.jobFallback, {
            id: String(jobId),
          })}
      </JobDetailLink>
    </TableCell>
  );
}

function formatDate(value: string | null, locale: string): string {
  return value === null
    ? EMPTY_CELL
    : new Date(value).toLocaleDateString(locale);
}

function DateCell({
  value,
  locale,
  overdue,
}: {
  value: string | null;
  locale: string;
  overdue?: boolean;
}) {
  return (
    <TableCell>
      <Typography
        variant="body2"
        color={overdue === true ? 'warning.main' : 'text.primary'}
      >
        {formatDate(value, locale)}
      </Typography>
    </TableCell>
  );
}

function NotesCell({ notes }: { notes: string | null }) {
  return (
    <TableCell sx={{ maxWidth: 220 }}>
      <Typography variant="body2" color="text.secondary" noWrap>
        {notes ?? EMPTY_CELL}
      </Typography>
    </TableCell>
  );
}

function MoveToCell({
  application,
  onRequestAdvance,
}: {
  application: Application;
  onRequestAdvance: (
    application: Application,
    target: ApplicationStatus,
  ) => void;
}) {
  return (
    <TableCell>
      <ApplicationStatusSelect
        value={application.status}
        sx={{ minWidth: 130 }}
        onChange={(status) => {
          onRequestAdvance(application, status);
        }}
        data-agent-id="application-status-select"
      />
    </TableCell>
  );
}

export function TableHeader({
  allSelected,
  someSelected,
  onToggleAll,
}: {
  allSelected: boolean;
  someSelected: boolean;
  onToggleAll: () => void;
}) {
  const { messages } = useTranslation();
  return (
    <TableHead>
      <TableRow>
        <TableCell padding="checkbox">
          <Checkbox
            checked={allSelected}
            indeterminate={someSelected && !allSelected}
            onChange={onToggleAll}
            slotProps={{
              input: { 'aria-label': messages.applications.selectAll },
            }}
            data-agent-id="checkbox-2"
          />
        </TableCell>
        <TableCell>{messages.applications.jobColumn}</TableCell>
        <TableCell>{messages.applications.company}</TableCell>
        <TableCell>{messages.applications.statusLabel}</TableCell>
        <TableCell>{messages.applications.appliedAt}</TableCell>
        <TableCell>{messages.applications.followUp}</TableCell>
        <TableCell>{messages.applications.statusChangedAt}</TableCell>
        <TableCell>{messages.applications.notes}</TableCell>
        <TableCell>{messages.applications.moveTo}</TableCell>
      </TableRow>
    </TableHead>
  );
}

interface ApplicationTableRowProps {
  application: Application;
  title: string;
  summary: JobSummary | null;
  rowSelected: boolean;
  onToggleSelect: () => void;
  onRequestAdvance: (
    application: Application,
    target: ApplicationStatus,
  ) => void;
}

export function ApplicationTableRow({
  application: app,
  title,
  summary,
  rowSelected,
  onToggleSelect,
  onRequestAdvance,
}: ApplicationTableRowProps) {
  const { locale, messages } = useTranslation();
  return (
    <TableRow hover selected={rowSelected}>
      <SelectCell
        checked={rowSelected}
        ariaLabel={interpolate(messages.applications.selectRow, { title })}
        onToggle={onToggleSelect}
      />
      <TitleCell applicationId={app.id} title={title} />
      <CompanyCell jobId={app.jobId} summary={summary} />
      <TableCell>
        <ApplicationStatusChip status={app.status} />
      </TableCell>
      <DateCell value={app.appliedAt} locale={locale} />
      <DateCell
        value={app.followUpAt}
        locale={locale}
        overdue={isFollowUpOverdue(app)}
      />
      <DateCell value={app.statusChangedAt} locale={locale} />
      <NotesCell notes={app.notes} />
      <MoveToCell application={app} onRequestAdvance={onRequestAdvance} />
    </TableRow>
  );
}
