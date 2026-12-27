import { StatusChip } from '@career-hub/ui/components';
import { Typography } from '@mui/material';
import { useTranslation } from '../../i18n/Provider';
import {
  useCreateInterview,
  useDeleteInterview,
  useInterviews,
} from '../../services/api/interviews';
import type { Application } from '../../services/types/application';
import type { Interview } from '../../services/types/interview';
import {
  HubCrudSection,
  ItemCard,
  ItemDeleteButton,
  ItemHeader,
  joinedMeta,
  MetaText,
} from './HubItemUi';
import { InterviewForm } from './InterviewForm';

function byScheduledAt(a: Interview, b: Interview): number {
  return new Date(a.scheduledAt).getTime() - new Date(b.scheduledAt).getTime();
}

export function HubInterviews({ application }: { application: Application }) {
  const { messages } = useTranslation();
  const t = messages.applicationHub.interviews;
  const interviewsQuery = useInterviews(application.id);
  const createMutation = useCreateInterview(application.id);

  return (
    <HubCrudSection
      query={interviewsQuery}
      subject={messages.applicationHub.tabs.interviews}
      selectItems={(page) => page.interviews.toSorted(byScheduledAt)}
      emptyText={t.empty}
      addLabel={t.add}
      renderForm={(onDone) => (
        <InterviewForm createMutation={createMutation} onDone={onDone} />
      )}
      renderRow={(interview) => (
        <InterviewRow
          key={interview.id}
          interview={interview}
          applicationId={application.id}
        />
      )}
    />
  );
}

function InterviewRow({
  interview,
  applicationId,
}: {
  interview: Interview;
  applicationId: number;
}) {
  const { locale, messages } = useTranslation();
  const t = messages.applicationHub.interviews;
  const deleteMutation = useDeleteInterview(applicationId);

  return (
    <ItemCard>
      <ItemHeader
        title={new Date(interview.scheduledAt).toLocaleString(locale)}
      >
        <StatusChip label={t.modes[interview.mode]} />
        <StatusChip
          color={interview.outcome === 'completed' ? 'success' : 'default'}
          label={t.outcomes[interview.outcome]}
        />
        <ItemDeleteButton
          label={t.delete}
          pending={deleteMutation.isPending}
          onClick={() => {
            deleteMutation.mutate(interview.id);
          }}
          data-agent-id="item-delete-button-delete"
        />
      </ItemHeader>
      <MetaText
        text={joinedMeta([
          interview.roundLabel,
          interview.location,
          interview.durationMinutes === null
            ? null
            : `${interview.durationMinutes} ${t.minutes}`,
        ])}
      />
      {interview.notes !== null && interview.notes !== '' && (
        <Typography variant="body2">{interview.notes}</Typography>
      )}
    </ItemCard>
  );
}
