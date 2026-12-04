import { OptionGroup } from '@career-hub/ui/components';
import {
  Alert,
  Button,
  FormControlLabel,
  Stack,
  Switch,
  TextField,
  Typography,
} from '@mui/material';
import type { FormFeedback } from '../../app/useDocumentDraft';
import { useTranslation } from '../../i18n/Provider';
import { JOB_AREAS, JOB_LEVELS } from '../../services/types/job';
import type { PortfolioFilters } from '../../services/types/portfolio';

export type SetDraft = React.Dispatch<React.SetStateAction<PortfolioFilters>>;

export function FilterOptionGroups({
  draft,
  setDraft,
}: {
  draft: PortfolioFilters;
  setDraft: SetDraft;
}) {
  const { messages } = useTranslation();
  return (
    <>
      <OptionGroup
        label={messages.settings.levels}
        options={JOB_LEVELS}
        selected={draft.levels ?? []}
        optionLabel={(level) => messages.jobs.levels[level]}
        onChange={(levels) => {
          setDraft({ ...draft, levels });
        }}
        data-agent-id="option-group-levels"
      />
      <OptionGroup
        label={messages.settings.areas}
        options={JOB_AREAS}
        selected={draft.areas ?? []}
        optionLabel={(area) => messages.jobs.areas[area]}
        onChange={(areas) => {
          setDraft({ ...draft, areas });
        }}
        data-agent-id="option-group-areas"
      />
    </>
  );
}

export function LocationsRemoteFields({
  draft,
  setDraft,
  locationsText,
  setLocationsText,
}: {
  draft: PortfolioFilters;
  setDraft: SetDraft;
  locationsText: string;
  setLocationsText: React.Dispatch<React.SetStateAction<string>>;
}) {
  const { messages } = useTranslation();
  const t = messages.settings;
  return (
    <>
      <TextField
        label={t.locations}
        value={locationsText}
        onChange={(e) => {
          setLocationsText(e.target.value);
        }}
        size="small"
        fullWidth
        helperText={t.locationsHint}
        data-agent-id="text-field-locations"
      />
      <FormControlLabel
        control={
          <Switch
            checked={draft.remoteOnly ?? false}
            onChange={(e) => {
              setDraft({ ...draft, remoteOnly: e.target.checked });
            }}
            data-agent-id="switch"
          />
        }
        label={t.remoteOnly}
      />
    </>
  );
}

function FiltersFormHeader() {
  const { messages } = useTranslation();
  const t = messages.settings;
  return (
    <Stack spacing={0.5}>
      <Typography variant="subtitle1">{t.filtersTitle}</Typography>
      <Typography variant="body2" color="text.secondary">
        {t.filtersDescription}
      </Typography>
    </Stack>
  );
}

export function FiltersFormBody({
  draft,
  setDraft,
  locationsText,
  setLocationsText,
  feedback,
  isPending,
}: {
  draft: PortfolioFilters;
  setDraft: SetDraft;
  locationsText: string;
  setLocationsText: React.Dispatch<React.SetStateAction<string>>;
  feedback: FormFeedback | null;
  isPending: boolean;
}) {
  const { messages } = useTranslation();
  return (
    <Stack spacing={2}>
      <FiltersFormHeader />
      <FilterOptionGroups draft={draft} setDraft={setDraft} />
      <LocationsRemoteFields
        draft={draft}
        setDraft={setDraft}
        locationsText={locationsText}
        setLocationsText={setLocationsText}
      />
      <Button type="submit" variant="contained" disabled={isPending}>
        {isPending ? messages.common.saving : messages.common.save}
      </Button>
      {feedback && <Alert severity={feedback.type}>{feedback.text}</Alert>}
    </Stack>
  );
}
