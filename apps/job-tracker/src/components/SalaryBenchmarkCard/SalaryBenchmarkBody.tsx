import CheckIcon from '@mui/icons-material/Check';
import ContentCopyIcon from '@mui/icons-material/ContentCopy';
import { Button, Stack } from '@mui/material';
import { useState } from 'react';
import { useClipboard } from '../../app/useClipboard';
import { useTranslation } from '../../i18n/Provider';
import { useUpsertProfileFact } from '../../services/api/facts';
import { formatSalaryValue } from '../../services/salaryFormat';
import type { SalaryBenchmark } from '../../services/types/salaryBenchmark';
import { BenchmarkHeader, BenchmarkStats } from './SalaryBenchmarkSections';

type Messages = ReturnType<typeof useTranslation>['messages'];

function CopyBenchmarkButton({
  midValue,
  messages,
}: {
  midValue: string;
  messages: Messages;
}) {
  const { copy, copied } = useClipboard();
  return (
    <Button
      size="small"
      variant="outlined"
      startIcon={
        copied ? (
          <CheckIcon fontSize="small" />
        ) : (
          <ContentCopyIcon fontSize="small" />
        )
      }
      onClick={() => {
        copy(midValue);
      }}
      data-agent-id="button-copy-benchmark-value"
    >
      {copied
        ? messages.salaryBenchmark.copied
        : messages.salaryBenchmark.copyValue}
    </Button>
  );
}

function SaveFactButton({
  midValue,
  messages,
}: {
  midValue: string;
  messages: Messages;
}) {
  const upsertFact = useUpsertProfileFact();
  const [factSaved, setFactSaved] = useState(false);

  return (
    <Button
      size="small"
      variant="contained"
      disabled={upsertFact.isPending || factSaved}
      onClick={() => {
        upsertFact.mutate(
          {
            key: 'salary_expectation',
            fact: { category: 'compensation', value: midValue },
          },
          {
            onSuccess: () => {
              setFactSaved(true);
            },
          },
        );
      }}
      data-agent-id="button-use-benchmark-fact"
    >
      {messages.salaryBenchmark.useAsFact}
    </Button>
  );
}

function BenchmarkActions({
  midValue,
  messages,
}: {
  midValue: string;
  messages: Messages;
}) {
  return (
    <Stack direction="row" spacing={1} sx={{ flexWrap: 'wrap', gap: 1 }}>
      <CopyBenchmarkButton midValue={midValue} messages={messages} />
      <SaveFactButton midValue={midValue} messages={messages} />
    </Stack>
  );
}

export function SalaryBenchmarkBody({
  benchmark,
}: {
  benchmark: SalaryBenchmark;
}) {
  const { messages } = useTranslation();
  const midValue =
    benchmark.suggestedMid === null
      ? null
      : formatSalaryValue(benchmark.suggestedMid, benchmark.suggestedCurrency);

  return (
    <Stack spacing={2}>
      <BenchmarkHeader tier={benchmark.confidenceTier} />
      <BenchmarkStats benchmark={benchmark} midValue={midValue} />
      {midValue !== null && (
        <BenchmarkActions midValue={midValue} messages={messages} />
      )}
    </Stack>
  );
}
