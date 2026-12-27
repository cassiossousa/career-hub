import { useTranslation } from '../../i18n/Provider';
import {
  useCoverLetter,
  useDeleteCoverLetter,
  useUpsertCoverLetter,
} from '../../services/api/coverLetters';
import type { Application } from '../../services/types/application';
import { CoverLetterForm } from './CoverLetterForm';
import { PanelGate } from './HubUi';

export function HubCoverLetter({ application }: { application: Application }) {
  const { messages } = useTranslation();
  const letterQuery = useCoverLetter(application.id);
  const upsertMutation = useUpsertCoverLetter(application.id);
  const deleteMutation = useDeleteCoverLetter(application.id);

  return (
    <PanelGate
      query={letterQuery}
      subject={messages.applicationHub.tabs.coverLetter}
    >
      {(letter) => (
        <CoverLetterForm
          key={letter?.id ?? 'new'}
          initial={letter ?? null}
          upsertMutation={upsertMutation}
          deleteMutation={deleteMutation}
        />
      )}
    </PanelGate>
  );
}
