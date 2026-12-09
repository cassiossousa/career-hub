import { StatusChip, type StatusChipColor } from '@career-hub/ui/components';
import { useTranslation } from '../../i18n/Provider';
import type { ApplyRunStatus } from '../../services/types/applyRun';

const APPLY_STATUS_COLORS: Record<ApplyRunStatus, StatusChipColor> = {
  queued: 'default',
  inspecting: 'info',
  ready_for_review: 'primary',
  approved: 'primary',
  awaiting_fill: 'info',
  filling: 'info',
  filled: 'success',
  submitted: 'success',
  failed: 'error',
  skipped: 'default',
  needs_human: 'warning',
};

export function ApplyRunStatusChip({ status }: { status: ApplyRunStatus }) {
  const { messages } = useTranslation();
  return (
    <StatusChip
      label={messages.apply.status[status]}
      color={APPLY_STATUS_COLORS[status]}
      variant="outlined"
    />
  );
}
