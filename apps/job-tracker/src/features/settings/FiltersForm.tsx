import { useState } from 'react';
import { saveFeedbackOptions } from '../../app/saveFeedback';
import type { FormFeedback } from '../../app/useDocumentDraft';
import { useUnsavedChangesGuard } from '../../app/useUnsavedChangesGuard';
import { FormCard } from '../../components/FormCard/FormCard';
import { UnsavedChangesDialog } from '../../components/UnsavedChangesDialog/UnsavedChangesDialog';
import { useTranslation } from '../../i18n/Provider';
import { useUpsertPortfolio } from '../../services/api/portfolio';
import type {
  PortfolioContent,
  PortfolioFilters,
} from '../../services/types/portfolio';
import { FiltersFormBody, type SetDraft } from './FiltersFormFields';

interface FiltersFormProps {
  locale: string;
  content: PortfolioContent;
  filters: PortfolioFilters;
}

function parseLocations(text: string): string[] {
  return text
    .split(',')
    .map((part) => part.trim())
    .filter((part) => part.length > 0);
}

interface FiltersSubmitArgs {
  locale: string;
  content: PortfolioContent;
  draft: PortfolioFilters;
  locationsText: string;
  setDraft: SetDraft;
  setLocationsText: React.Dispatch<React.SetStateAction<string>>;
  setFeedback: React.Dispatch<React.SetStateAction<FormFeedback | null>>;
  upsert: ReturnType<typeof useUpsertPortfolio>['mutate'];
  savedText: string;
}

function buildFiltersSubmit({
  locale,
  content,
  draft,
  locationsText,
  setDraft,
  setLocationsText,
  setFeedback,
  upsert,
  savedText,
}: FiltersSubmitArgs) {
  return (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    const next: PortfolioFilters = {
      ...draft,
      locations: parseLocations(locationsText),
    };
    upsert(
      { locale, ...content, filters: next },
      saveFeedbackOptions({
        savedText,
        setFeedback,
        onSaved: () => {
          setDraft(next);
          setLocationsText((next.locations ?? []).join(', '));
        },
      }),
    );
  };
}

export function FiltersForm({ locale, content, filters }: FiltersFormProps) {
  const { messages } = useTranslation();
  const { mutate: upsertPortfolio, isPending } = useUpsertPortfolio();
  const [draft, setDraft] = useState<PortfolioFilters>(filters);
  const [locationsText, setLocationsText] = useState(
    (filters.locations ?? []).join(', '),
  );
  const [feedback, setFeedback] = useState<FormFeedback | null>(null);

  const locationsDirty = locationsText !== (filters.locations ?? []).join(', ');
  const dirty =
    JSON.stringify(draft) !== JSON.stringify(filters) || locationsDirty;
  const blocker = useUnsavedChangesGuard(dirty);

  const handleSubmit = buildFiltersSubmit({
    locale,
    content,
    draft,
    locationsText,
    setDraft,
    setLocationsText,
    setFeedback,
    upsert: upsertPortfolio,
    savedText: messages.common.saved,
  });

  return (
    <FormCard
      onSubmit={handleSubmit}
      label={messages.settings.filtersTitle}
      data-agent-id="form-card-filters-title"
    >
      <FiltersFormBody
        draft={draft}
        setDraft={setDraft}
        locationsText={locationsText}
        setLocationsText={setLocationsText}
        feedback={feedback}
        isPending={isPending}
      />
      <UnsavedChangesDialog blocker={blocker} />
    </FormCard>
  );
}
