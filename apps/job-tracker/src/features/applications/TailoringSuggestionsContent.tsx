import { Alert, Button, Chip, Stack, Typography } from '@mui/material';
import { errorMessage } from '../../components/AsyncStatus/AsyncStatus';
import { useTranslation } from '../../i18n/Provider';
import type { TailoringSuggestions } from '../../services/types/tailoring';

const MAX_TERMS = 12;
const MAX_REQUIREMENTS = 10;

interface TailoringSuggestionsContentProps {
  suggestions: TailoringSuggestions;
  canTailor: boolean;
  tailorPending: boolean;
  tailorError: unknown;
  onTailor: () => void;
}

function TermChips({ terms }: { terms: string[] }) {
  const visible = terms.slice(0, MAX_TERMS);
  return (
    <Stack direction="row" sx={{ flexWrap: 'wrap', gap: 0.5 }}>
      {visible.map((term) => (
        <Chip key={term} label={term} size="small" variant="outlined" />
      ))}
      {terms.length > MAX_TERMS && (
        <Chip
          label={`+${terms.length - MAX_TERMS}`}
          size="small"
          variant="outlined"
        />
      )}
    </Stack>
  );
}

function SuggestionSection({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <Stack spacing={0.5}>
      <Typography variant="subtitle2">{title}</Typography>
      {children}
    </Stack>
  );
}

function RequirementsSection({
  requirements,
  title,
}: {
  requirements: TailoringSuggestions['unmetRequirements'];
  title: string;
}) {
  return (
    <SuggestionSection title={title}>
      <Stack spacing={0.25}>
        {requirements.slice(0, MAX_REQUIREMENTS).map((req) => (
          <Typography key={req.text} variant="body2">
            {req.text}
          </Typography>
        ))}
      </Stack>
    </SuggestionSection>
  );
}

function GuidanceChips({
  codes,
  labels,
}: {
  codes: TailoringSuggestions['guidance'];
  labels: Record<TailoringSuggestions['guidance'][number], string>;
}) {
  return (
    <Stack direction="row" sx={{ flexWrap: 'wrap', gap: 0.5 }}>
      {codes.map((code) => (
        <Chip
          key={code}
          label={labels[code]}
          size="small"
          color="primary"
          variant="outlined"
        />
      ))}
    </Stack>
  );
}

function TailorControls({
  canTailor,
  pending,
  error,
  onTailor,
  loadingLabel,
  buttonLabel,
}: {
  canTailor: boolean;
  pending: boolean;
  error: unknown;
  onTailor: () => void;
  loadingLabel: string;
  buttonLabel: string;
}) {
  if (!canTailor) return null;
  return (
    <Stack spacing={1}>
      <Button
        variant="outlined"
        size="small"
        disabled={pending}
        onClick={onTailor}
        sx={{ alignSelf: 'flex-start' }}
        data-agent-id="button"
      >
        {pending ? loadingLabel : buttonLabel}
      </Button>
      {error != null && <Alert severity="error">{errorMessage(error)}</Alert>}
    </Stack>
  );
}

export function TailoringSuggestionsContent({
  suggestions,
  canTailor,
  tailorPending,
  tailorError,
  onTailor,
}: TailoringSuggestionsContentProps) {
  const { messages } = useTranslation();
  const t = messages.resumes.tailoring;

  return (
    <>
      <GuidanceChips codes={suggestions.guidance} labels={t.guidance} />
      {suggestions.missingTerms.length > 0 && (
        <SuggestionSection title={t.missingTerms}>
          <TermChips terms={suggestions.missingTerms} />
        </SuggestionSection>
      )}
      {suggestions.suggestedSkillTerms.length > 0 && (
        <SuggestionSection title={t.suggestedSkillTerms}>
          <TermChips terms={suggestions.suggestedSkillTerms} />
        </SuggestionSection>
      )}
      {suggestions.unmetRequirements.length > 0 && (
        <RequirementsSection
          requirements={suggestions.unmetRequirements}
          title={t.unmetRequirements}
        />
      )}
      <TailorControls
        canTailor={canTailor}
        pending={tailorPending}
        error={tailorError}
        onTailor={onTailor}
        loadingLabel={messages.common.loading}
        buttonLabel={t.tailorButton}
      />
    </>
  );
}
