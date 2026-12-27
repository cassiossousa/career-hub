import { DATA_TABLE_MIN_WIDTHS } from '@career-hub/ui/theme';
import { Table, TableBody, TableContainer } from '@mui/material';
import type { JobSummary } from '../../services/api/jobs';
import type {
  Application,
  ApplicationStatus,
} from '../../services/types/application';
import { ApplicationTableRow, TableHeader } from './ApplicationTableCells';

interface ApplicationTableProps {
  applications: Application[];
  selected: ReadonlySet<number>;
  titleFor: (application: Application) => string;
  summaryForJob: (jobId: number) => JobSummary | null;
  onToggleSelect: (id: number) => void;
  onRequestAdvance: (
    application: Application,
    target: ApplicationStatus,
  ) => void;
}

function tableSelection(
  applications: Application[],
  selected: ReadonlySet<number>,
  onToggleSelect: (id: number) => void,
) {
  const allSelected =
    applications.length > 0 &&
    applications.every((app) => selected.has(app.id));
  const someSelected = applications.some((app) => selected.has(app.id));

  const toggleAll = () => {
    for (const app of applications) {
      if (allSelected ? selected.has(app.id) : !selected.has(app.id)) {
        onToggleSelect(app.id);
      }
    }
  };
  return { allSelected, someSelected, toggleAll };
}

export function ApplicationTable({
  applications,
  selected,
  titleFor,
  summaryForJob,
  onToggleSelect,
  onRequestAdvance,
}: ApplicationTableProps) {
  const selection = tableSelection(applications, selected, onToggleSelect);

  return (
    <TableContainer sx={{ maxHeight: '70vh' }}>
      <Table
        stickyHeader
        size="small"
        sx={(theme) => ({
          minWidth: theme.breakpoints.values[DATA_TABLE_MIN_WIDTHS.default],
        })}
      >
        <TableHeader
          allSelected={selection.allSelected}
          someSelected={selection.someSelected}
          onToggleAll={selection.toggleAll}
        />
        <TableBody>
          {applications.map((app) => (
            <ApplicationTableRow
              key={app.id}
              application={app}
              title={titleFor(app)}
              summary={summaryForJob(app.jobId)}
              rowSelected={selected.has(app.id)}
              onToggleSelect={() => {
                onToggleSelect(app.id);
              }}
              onRequestAdvance={onRequestAdvance}
            />
          ))}
        </TableBody>
      </Table>
    </TableContainer>
  );
}
