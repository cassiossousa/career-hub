import CheckIcon from '@mui/icons-material/Check';
import ContentCopyIcon from '@mui/icons-material/ContentCopy';
import RefreshIcon from '@mui/icons-material/Refresh';
import { IconButton, Stack, Typography } from '@mui/material';
import { useClipboard } from '../../app/useClipboard';
import { useTranslation } from '../../i18n/Provider';
import type {
  ApplyFormField,
  ProposedAnswer,
} from '../../services/types/applyRun';

interface ApplyAnswerActionsProps {
  field: ApplyFormField;
  value: string;
  proposed: ProposedAnswer | undefined;
  disabled: boolean;
  onRedraft: ((key: string) => void) | undefined;
}

type ApplySources = ReturnType<
  typeof useTranslation
>['messages']['apply']['sources'];

function answerCaption(
  proposed: ProposedAnswer | undefined,
  sources: ApplySources,
): string {
  if (proposed === undefined || proposed.source === 'manual') return '';
  return `${sources[proposed.source]} | ${Math.round(proposed.confidence * 100)}%`;
}

interface CopyFieldButtonProps {
  value: string;
  fieldLabel: string;
  copyLabel: string;
  copied: boolean;
  copy: (value: string) => void;
}

function CopyFieldButton({
  value,
  fieldLabel,
  copyLabel,
  copied,
  copy,
}: CopyFieldButtonProps) {
  return (
    <IconButton
      size="small"
      aria-label={`${copyLabel}: ${fieldLabel}`}
      title={copyLabel}
      onClick={() => {
        copy(value);
      }}
      sx={{ p: 0.25 }}
      data-agent-id="icon-button-copy-label"
    >
      {copied ? (
        <CheckIcon sx={{ fontSize: 14 }} />
      ) : (
        <ContentCopyIcon sx={{ fontSize: 14 }} />
      )}
    </IconButton>
  );
}

interface RedraftFieldButtonProps {
  field: ApplyFormField;
  proposed: ProposedAnswer | undefined;
  disabled: boolean;
  onRedraft: ((key: string) => void) | undefined;
  redraftLabel: string;
}

function RedraftFieldButton({
  field,
  proposed,
  disabled,
  onRedraft,
  redraftLabel,
}: RedraftFieldButtonProps) {
  if (proposed?.source !== 'ai' || onRedraft === undefined) return null;
  return (
    <IconButton
      size="small"
      aria-label={`${redraftLabel}: ${field.label}`}
      title={redraftLabel}
      disabled={disabled}
      onClick={() => {
        onRedraft(field.key);
      }}
      sx={{ p: 0.25 }}
      data-agent-id="icon-button-redraft-label"
    >
      <RefreshIcon sx={{ fontSize: 14 }} />
    </IconButton>
  );
}

/** Source/confidence caption plus copy and AI-regenerate actions. */
export function ApplyAnswerActions({
  field,
  value,
  proposed,
  disabled,
  onRedraft,
}: ApplyAnswerActionsProps) {
  const { messages } = useTranslation();
  const { copy, copied } = useClipboard();
  const caption = answerCaption(proposed, messages.apply.sources);
  const canCopy = value.trim() !== '' && field.kind !== 'file';

  return (
    <Stack direction="row" spacing={0.5} sx={{ alignItems: 'center' }}>
      <Typography variant="caption" color="text.secondary" sx={{ flexGrow: 1 }}>
        {caption}
      </Typography>
      {canCopy && (
        <CopyFieldButton
          value={value}
          fieldLabel={field.label}
          copyLabel={messages.apply.review.copy}
          copied={copied}
          copy={copy}
        />
      )}
      <RedraftFieldButton
        field={field}
        proposed={proposed}
        disabled={disabled}
        onRedraft={onRedraft}
        redraftLabel={messages.apply.review.redraftField}
      />
    </Stack>
  );
}
