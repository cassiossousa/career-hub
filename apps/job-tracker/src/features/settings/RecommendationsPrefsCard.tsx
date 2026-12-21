import { Card, CardContent, Stack, Typography } from '@mui/material';
import { NullableNumberSelect } from '../../components/FilterBar/FilterSelects';
import { useTranslation } from '../../i18n/Provider';
import { useUIStore } from '../../store/uiStore';

/** Floor choices mirror the matchScoreColor bands (>=50 warning, >=80 success). */
const MIN_MATCH_OPTIONS = [
  { value: 50, labelKey: 'minMatchFair' },
  { value: 80, labelKey: 'minMatchStrong' },
] as const;

export function RecommendationsPrefsCard() {
  const { messages } = useTranslation();
  const t = messages.settings;
  const minScore = useUIStore((state) => state.recommendationMinMatchScore);
  const setMinScore = useUIStore(
    (state) => state.setRecommendationMinMatchScore,
  );

  return (
    <Card variant="outlined">
      <CardContent>
        <Stack spacing={2}>
          <Stack spacing={0.5}>
            <Typography variant="subtitle1">
              {t.recommendationsTitle}
            </Typography>
            <Typography variant="body2" color="text.secondary">
              {t.recommendationsDescription}
            </Typography>
          </Stack>
          <NullableNumberSelect
            label={t.minMatchScore}
            allLabel={t.minMatchAny}
            value={minScore ?? undefined}
            onChange={(value) => {
              setMinScore(value ?? null);
            }}
            minWidth={220}
            options={MIN_MATCH_OPTIONS.map((option) => ({
              value: option.value,
              label: t[option.labelKey],
            }))}
            data-agent-id="select-min-match-score"
          />
        </Stack>
      </CardContent>
    </Card>
  );
}
