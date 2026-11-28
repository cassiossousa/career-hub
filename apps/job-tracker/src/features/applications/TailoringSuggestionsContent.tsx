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
      <Stack direction="row" sx={{ flexWrap: 'wrap', gap: 0.5 }}>
        {suggestions.guidance.map((code) => (
          <Chip
            key={code}
            label={t.guidance[code]}
            size="small"
            color="primary"
            variant="outlined"
          />
        ))}
      </Stack>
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
        <SuggestionSection title={t.unmetRequirements}>
          <Stack spacing={0.25}>
            {suggestions.unmetRequirements
              .slice(0, MAX_REQUIREMENTS)
              .map((req) => (
                <Typography key={req.text} variant="body2">
                  {req.text}
                </Typography>
              ))}
          </Stack>
        </SuggestionSection>
      )}
      {canTailor && (
        <Stack spacing={1}>
          <Button
            variant="outlined"
            size="small"
            disabled={tailorPending}
            onClick={onTailor}
            sx={{ alignSelf: 'flex-start' }}
          >
            {tailorPending ? messages.common.loading : t.tailorButton}
          </Button>
          {tailorError != null && (
            <Alert severity="error">{errorMessage(tailorError)}</Alert>
          )}
        </Stack>
      )}
    </>
  );
}
