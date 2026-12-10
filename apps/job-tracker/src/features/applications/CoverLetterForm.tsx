import { Alert, Button, Stack, TextField, Typography } from '@mui/material';
import { useState } from 'react';
import { LocaleSelect } from '../../components/LocaleSelect/LocaleSelect';
import { useTranslation } from '../../i18n/Provider';
import type {
  useDeleteCoverLetter,
  useUpsertCoverLetter,
} from '../../services/api/coverLetters';
import type { CoverLetter } from '../../services/types/coverLetter';

type CoverLetterMessages = ReturnType<
  typeof useTranslation
>['messages']['applicationHub']['coverLetter'];

function pickDraft(value: string | null | undefined, fallback: string): string {
  return value ?? fallback;
}

function seedCoverLetterDraft(initial: CoverLetter | null, locale: string) {
  return {
    localeDraft: pickDraft(initial?.locale, locale),
    subjectDraft: pickDraft(initial?.subject, ''),
    bodyDraft: pickDraft(initial?.bodyText, ''),
  };
}

function useCoverLetterDrafts(seed: ReturnType<typeof seedCoverLetterDraft>) {
  const [localeDraft, setLocaleDraft] = useState(seed.localeDraft);
  const [subjectDraft, setSubjectDraft] = useState(seed.subjectDraft);
  const [bodyDraft, setBodyDraft] = useState(seed.bodyDraft);
  const [bodyError, setBodyError] = useState(false);
  return {
    localeDraft,
    setLocaleDraft,
    subjectDraft,
    setSubjectDraft,
    bodyDraft,
    setBodyDraft,
    bodyError,
    setBodyError,
  };
}

function trimmedSubject(subjectDraft: string): string | null {
  const trimmed = subjectDraft.trim();
  return trimmed === '' ? null : trimmed;
}

function createCoverLetterSave(
  drafts: ReturnType<typeof useCoverLetterDrafts>,
  upsertMutation: ReturnType<typeof useUpsertCoverLetter>,
) {
  return () => {
    if (drafts.bodyDraft.trim() === '') {
      drafts.setBodyError(true);
      return;
    }
    drafts.setBodyError(false);
    upsertMutation.mutate({
      locale: drafts.localeDraft,
      subject: trimmedSubject(drafts.subjectDraft),
      bodyText: drafts.bodyDraft,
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

interface CoverLetterFieldsProps {
  subject: string;
  body: string;
  bodyError: boolean;
  t: CoverLetterMessages;
  onSubject: (value: string) => void;
  onBody: (value: string) => void;
}

function CoverLetterFields({
  subject,
  body,
  bodyError,
  t,
  onSubject,
  onBody,
}: CoverLetterFieldsProps) {
  return (
    <>
      <TextField
        size="small"
        label={t.subject}
        value={subject}
        onChange={(e) => {
          onSubject(e.target.value);
        }}
        data-agent-id="text-field-subject"
      />
      <TextField
        multiline
        minRows={10}
        label={t.body}
        value={body}
        onChange={(e) => {
          onBody(e.target.value);
        }}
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
        value={drafts.localeDraft}
        onChange={drafts.setLocaleDraft}
        label={t.locale}
        sx={{ maxWidth: 200 }}
        data-agent-id="cover-letter-locale-select"
      />
      <CoverLetterFields
        subject={drafts.subjectDraft}
        body={drafts.bodyDraft}
        bodyError={drafts.bodyError}
        t={t}
        onSubject={drafts.setSubjectDraft}
        onBody={drafts.setBodyDraft}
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
