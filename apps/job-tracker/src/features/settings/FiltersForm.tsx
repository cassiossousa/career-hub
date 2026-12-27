import { errorMessage } from '@career-hub/ui/components';
import { useState } from 'react';
import type { FormFeedback } from '../../app/useDocumentDraft';
import { useUnsavedChangesGuard } from '../../app/useUnsavedChangesGuard';
import { parseDelimitedItems } from '../../components/EntryEditors/entryEditorShared';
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
      locations: parseDelimitedItems(locationsText),
    };
    upsert(
      { locale, ...content, filters: next },
      {
        onSuccess: () => {
          setDraft(next);
          setLocationsText((next.locations ?? []).join(', '));
          setFeedback({ type: 'success', text: savedText });
        },
        onError: (error: unknown) => {
          setFeedback({ type: 'error', text: errorMessage(error) });
        },
      },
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
