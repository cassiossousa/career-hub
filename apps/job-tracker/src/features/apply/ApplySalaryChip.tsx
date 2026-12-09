import { Chip } from '@mui/material';
import { useTranslation } from '../../i18n/Provider';
import { useSalaryBenchmarkJob } from '../../services/api/salaryBenchmark';

interface ApplySalaryChipProps {
  jobId: number;
  disabled: boolean;
  onApply: (value: string) => void;
}

/** One-click benchmark suggestion for salary-expectation form fields. */
export function ApplySalaryChip({
  jobId,
  disabled,
  onApply,
}: ApplySalaryChipProps) {
  const { messages } = useTranslation();
  const query = useSalaryBenchmarkJob(jobId);
  const mid = query.data?.suggestedMid ?? null;

  if (mid === null) return null;
  return (
    <Chip
      size="small"
      variant="outlined"
      color="primary"
      disabled={disabled}
      label={messages.salaryBenchmark.applySuggestion}
      data-agent-id="chip-apply-salary-suggestion"
      onClick={() => {
        onApply(String(mid));
      }}
    />
  );
}
