import { Alert, Button, Stack, Typography } from '@mui/material';
import { useState } from 'react';
import { LocaleSelect } from '../../components/LocaleSelect/LocaleSelect';
import { useTranslation } from '../../i18n/Provider';
import type {
  useDeleteCoverLetter,
  useUpsertCoverLetter,
} from '../../services/api/coverLetters';
import type { CoverLetter } from '../../services/types/coverLetter';
import { HubTextField, useDraftFields } from './HubUi';

type CoverLetterMessages = ReturnType<
  typeof useTranslation
>['messages']['applicationHub']['coverLetter'];

function pickDraft(value: string | null | undefined, fallback: string): string {
  return value ?? fallback;
}

interface CoverLetterDraft {
  locale: string;
  subject: string;
  body: string;
}

function seedCoverLetterDraft(
  initial: CoverLetter | null,
  locale: string,
): CoverLetterDraft {
  return {
    locale: pickDraft(initial?.locale, locale),
    subject: pickDraft(initial?.subject, ''),
    body: pickDraft(initial?.bodyText, ''),
  };
}

function useCoverLetterDrafts(seed: CoverLetterDraft) {
  const { draft, field } = useDraftFields(seed);
  const [bodyError, setBodyError] = useState(false);
  return { draft, field, bodyError, setBodyError };
}

function createCoverLetterSave(
  drafts: ReturnType<typeof useCoverLetterDrafts>,
  upsertMutation: ReturnType<typeof useUpsertCoverLetter>,
) {
  return () => {
    if (drafts.draft.body.trim() === '') {
      drafts.setBodyError(true);
      return;
    }
    drafts.setBodyError(false);
    const subject = drafts.draft.subject.trim();
    upsertMutation.mutate({
      locale: drafts.draft.locale,
      subject: subject === '' ? null : subject,
      bodyText: drafts.draft.body,
    });
  };
}

interface CoverLetterFormProps {
  initial: CoverLetter | null;
  upsertMutation: ReturnType<typeof useUpsertCoverLetter>;
  deleteMutation: ReturnType<typeof useDeleteCoverLetter>;
}

function CoverLetterActionRow({
  hasInitial,
  upsertPending,
  deletePending,
  onSave,
  onDelete,
}: {
  hasInitial: boolean;
  upsertPending: boolean;
  deletePending: boolean;
  onSave: () => void;
  onDelete: () => void;
}) {
  const { messages } = useTranslation();
  const t = messages.applicationHub.coverLetter;
  return (
    <Stack direction="row" sx={{ gap: 1 }}>
      <Button
        variant="contained"
        size="small"
        disabled={upsertPending}
        onClick={onSave}
        data-agent-id="button-save"
      >
        {t.save}
      </Button>
      {hasInitial && (
        <Button
          variant="outlined"
          color="error"
          size="small"
          disabled={deletePending}
          onClick={onDelete}
          data-agent-id="button-delete"
        >
          {t.delete}
        </Button>
      )}
    </Stack>
  );
}

function CoverLetterStatusAlerts({
  saved,
  failed,
}: {
  saved: boolean;
  failed: boolean;
}) {
  const { messages } = useTranslation();
  return (
    <>
      {saved && <Alert severity="success">{messages.common.saved}</Alert>}
      {failed && <Alert severity="error">{messages.common.error}</Alert>}
    </>
  );
}

function CoverLetterEmptyHint({ show }: { show: boolean }) {
  const { messages } = useTranslation();
  if (!show) {
    return null;
  }
  return (
    <Typography variant="body2" color="text.secondary">
      {messages.applicationHub.coverLetter.empty}
    </Typography>
  );
}

type CoverLetterField = ReturnType<
  typeof useDraftFields<CoverLetterDraft>
>['field'];

interface CoverLetterFieldsProps {
  draft: CoverLetterDraft;
  bodyError: boolean;
  t: CoverLetterMessages;
  field: CoverLetterField;
}

function CoverLetterFields({
  draft,
  bodyError,
  t,
  field,
}: CoverLetterFieldsProps) {
  return (
    <>
      <HubTextField
        label={t.subject}
        value={draft.subject}
        onChange={field('subject')}
        data-agent-id="text-field-subject"
      />
      <HubTextField
        label={t.body}
        value={draft.body}
        onChange={field('body')}
        multiline
        minRows={10}
        error={bodyError}
        helperText={bodyError ? t.bodyRequired : ''}
        data-agent-id="text-field-body"
      />
    </>
  );
}

export function CoverLetterForm({
  initial,
  upsertMutation,
  deleteMutation,
}: CoverLetterFormProps) {
  const { locale, messages } = useTranslation();
  const t = messages.applicationHub.coverLetter;
  const seed = seedCoverLetterDraft(initial, locale);
  const drafts = useCoverLetterDrafts(seed);
  const save = createCoverLetterSave(drafts, upsertMutation);

  return (
    <Stack spacing={2} sx={{ maxWidth: 720 }}>
      <CoverLetterEmptyHint show={initial === null} />
      <LocaleSelect
        value={drafts.draft.locale}
        onChange={drafts.field('locale')}
        label={t.locale}
        sx={{ maxWidth: 200 }}
        data-agent-id="cover-letter-locale-select"
      />
      <CoverLetterFields
        draft={drafts.draft}
        bodyError={drafts.bodyError}
        t={t}
        field={drafts.field}
      />
      <CoverLetterActionRow
        hasInitial={initial !== null}
        upsertPending={upsertMutation.isPending}
        deletePending={deleteMutation.isPending}
        onSave={save}
        onDelete={() => {
          deleteMutation.mutate();
        }}
      />
      <CoverLetterStatusAlerts
        saved={upsertMutation.isSuccess}
        failed={upsertMutation.isError}
      />
    </Stack>
  );
}
