import { resolvePlural } from '@career-hub/i18n';
import { StatusChip } from '@career-hub/ui/components';
import AttachMoneyIcon from '@mui/icons-material/AttachMoney';
import { Box, Typography } from '@mui/material';
import { interpolate } from '../../i18n/interpolate';
import { useTranslation } from '../../i18n/Provider';
import { formatSalaryValue } from '../../services/salaryFormat';
import type { SalaryPeriod } from '../../services/types/job';
import type {
  SalaryBenchmark,
  SalaryBenchmarkStats,
  SalaryConfidenceTier,
} from '../../services/types/salaryBenchmark';

type Messages = ReturnType<typeof useTranslation>['messages'];

const CONFIDENCE_COLORS: Record<
  SalaryConfidenceTier,
  'success' | 'info' | 'warning' | 'default'
> = {
  high: 'success',
  medium: 'info',
  low: 'warning',
  none: 'default',
};

/** ``"R$ 10.000 - R$ 15.000 per month"`` - null when either bound is missing. */
function formatSalaryRange(
  min: number | null,
  max: number | null,
  currency: string,
  suffix: string,
): string | null {
  if (min === null || max === null) return null;
  const low = `${formatSalaryValue(min, currency)}${suffix}`;
  if (min === max) return low;
  return `${low} \u2013 ${formatSalaryValue(max, currency)}${suffix}`;
}

function periodSuffix(messages: Messages, period: SalaryPeriod): string {
  const labels: Partial<Record<SalaryPeriod, string>> = {
    annual: messages.salaryBenchmark.periodAnnual,
    monthly: messages.salaryBenchmark.periodMonthly,
    hourly: messages.salaryBenchmark.periodHourly,
  };
  const label = labels[period];
  return label === undefined ? '' : ` ${label}`;
}

function ConfidenceChip({ tier }: { tier: SalaryConfidenceTier }) {
  const { messages } = useTranslation();
  const labels: Record<SalaryConfidenceTier, string> = {
    high: messages.salaryBenchmark.confidenceHigh,
    medium: messages.salaryBenchmark.confidenceMedium,
    low: messages.salaryBenchmark.confidenceLow,
    none: messages.salaryBenchmark.confidenceNone,
  };
  return (
    <StatusChip
      label={labels[tier]}
      color={CONFIDENCE_COLORS[tier]}
      variant="outlined"
    />
  );
}

function SourceChips({ benchmark }: { benchmark: SalaryBenchmark }) {
  const { messages } = useTranslation();
  const sources = benchmark.stats?.sources ?? [];
  if (sources.length === 0) return null;
  return (
    <Box>
      <Typography variant="caption" color="text.secondary">
        {messages.salaryBenchmark.sources}
      </Typography>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5 }}>
        {sources.map(({ source, count }) => (
          <StatusChip
            key={source}
            label={`${messages.jobs.sources[source]} (${count})`}
            variant="outlined"
          />
        ))}
      </Box>
    </Box>
  );
}

function MarketRange({ stats }: { stats: SalaryBenchmarkStats }) {
  const { messages, locale } = useTranslation();
  return (
    <Typography variant="body2" color="text.secondary">
      {messages.salaryBenchmark.marketRange}:{' '}
      {formatSalaryValue(stats.observedMin, stats.currency)} {'\u2013'}{' '}
      {formatSalaryValue(stats.observedMax, stats.currency)} (
      {interpolate(
        resolvePlural(
          messages.salaryBenchmark.sampleSize,
          stats.sampleSize,
          locale,
        ),
        { count: String(stats.sampleSize) },
      )}
      )
    </Typography>
  );
}

function SuggestedAsk({
  benchmark,
  midValue,
}: {
  benchmark: SalaryBenchmark;
  midValue: string | null;
}) {
  const { messages } = useTranslation();
  const suffix = periodSuffix(messages, benchmark.suggestedPeriod);
  const suggestedRange = formatSalaryRange(
    benchmark.suggestedMin,
    benchmark.suggestedMax,
    benchmark.suggestedCurrency,
    suffix,
  );
  if (suggestedRange === null) return null;
  return (
    <Box>
      <Typography variant="caption" color="text.secondary">
        {messages.salaryBenchmark.suggestedAsk}
      </Typography>
      <Typography variant="h6" component="p">
        {suggestedRange}
      </Typography>
      {midValue !== null && (
        <Typography variant="body2" color="primary.main">
          {messages.salaryBenchmark.recommendedAsk}: {midValue}
          {suffix}
        </Typography>
      )}
    </Box>
  );
}

export function BenchmarkStats({
  benchmark,
  midValue,
}: {
  benchmark: SalaryBenchmark;
  midValue: string | null;
}) {
  const { messages } = useTranslation();
  const stats = benchmark.stats;
  if (stats === null) {
    return (
      <Typography variant="body2" color="text.secondary">
        {messages.salaryBenchmark.noData}
      </Typography>
    );
  }
  return (
    <>
      <SuggestedAsk benchmark={benchmark} midValue={midValue} />
      <MarketRange stats={stats} />
      <Typography variant="caption" color="text.secondary">
        {benchmark.rationale}
      </Typography>
      <SourceChips benchmark={benchmark} />
    </>
  );
}

export function BenchmarkHeader({ tier }: { tier: SalaryConfidenceTier }) {
  const { messages } = useTranslation();
  return (
    <Box
      sx={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
      }}
    >
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
        <AttachMoneyIcon color="action" fontSize="small" />
        <Typography component="h3" variant="subtitle1">
          {messages.salaryBenchmark.title}
        </Typography>
      </Box>
      <ConfidenceChip tier={tier} />
    </Box>
  );
}
