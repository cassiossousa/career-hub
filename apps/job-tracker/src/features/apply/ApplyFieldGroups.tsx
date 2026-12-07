import { Card, CardContent, Stack, Typography } from '@mui/material';
import { useTranslation } from '../../i18n/Provider';
import {
  groupFieldsBySection,
  missingRequiredFields,
} from '../../services/applyReview';
import type { ApplyRun } from '../../services/types/applyRun';
import { ApplyAnswerField } from './ApplyAnswerField';

export interface ApplyFieldGroupsProps {
  run: ApplyRun;
  draft: Record<string, string>;
  disabled: boolean;
  onChange: (key: string, value: string) => void;
  onRedraftField: ((key: string) => void) | undefined;
  'data-agent-id': string;
}

type FieldGroup = ReturnType<typeof groupFieldsBySection>[number];

interface FieldGroupCardProps {
  group: FieldGroup;
  jobId: number;
  draft: Record<string, string>;
  proposedAnswers: ApplyRun['proposedAnswers'];
  disabled: boolean;
  missing: ReadonlySet<string>;
  uncategorizedLabel: string;
  requiredText: string;
  onChange: (key: string, value: string) => void;
  onRedraftField: ((key: string) => void) | undefined;
  'data-agent-id': string;
}

function FieldGroupCard({
  group,
  jobId,
  draft,
  proposedAnswers,
  disabled,
  missing,
  uncategorizedLabel,
  requiredText,
  onChange,
  onRedraftField,
  'data-agent-id': agentId,
}: FieldGroupCardProps) {
  return (
    <Card variant="outlined">
      <CardContent>
        <Stack spacing={2}>
          <Typography component="h3" variant="subtitle1">
            {group.section ?? uncategorizedLabel}
          </Typography>
          {group.fields.map((field) => (
            <Stack key={field.key} spacing={0.25}>
              <ApplyAnswerField
                field={field}
                jobId={jobId}
                value={draft[field.key] ?? ''}
                proposed={proposedAnswers[field.key]}
                disabled={disabled}
                onChange={onChange}
                onRedraft={onRedraftField}
                data-agent-id={`${agentId}-${field.key}`}
              />
              {missing.has(field.key) && (
                <Typography variant="caption" color="warning.main">
                  {requiredText}
                </Typography>
              )}
            </Stack>
          ))}
        </Stack>
      </CardContent>
    </Card>
  );
}

export function ApplyFieldGroups({
  run,
  draft,
  disabled,
  onChange,
  onRedraftField,
  'data-agent-id': agentId,
}: ApplyFieldGroupsProps) {
  const { messages } = useTranslation();
  const missing = new Set(missingRequiredFields(run).map((f) => f.key));
  const groups = groupFieldsBySection(run.formFields);

  if (groups.length === 0) {
    return (
      <Typography color="text.secondary">
        {messages.apply.review.noFields}
      </Typography>
    );
  }

  return (
    <Stack spacing={2}>
      {groups.map((group) => (
        <FieldGroupCard
          key={group.section ?? '__none__'}
          group={group}
          jobId={run.jobId}
          draft={draft}
          proposedAnswers={run.proposedAnswers}
          disabled={disabled}
          missing={missing}
          uncategorizedLabel={messages.apply.review.uncategorized}
          requiredText={messages.apply.review.required}
          onChange={onChange}
          onRedraftField={onRedraftField}
          data-agent-id={`${agentId}-${group.section ?? 'none'}`}
        />
      ))}
    </Stack>
  );
}
