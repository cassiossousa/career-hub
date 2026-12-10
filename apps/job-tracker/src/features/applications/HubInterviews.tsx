import { StatusChip } from '@career-hub/ui/components';
import { Typography } from '@mui/material';
import { useState } from 'react';
import { useTranslation } from '../../i18n/Provider';
import {
  useCreateInterview,
  useDeleteInterview,
  useInterviews,
} from '../../services/api/interviews';
import type { Application } from '../../services/types/application';
import type { Interview } from '../../services/types/interview';
import {
  HubItemSection,
  ItemCard,
  ItemDeleteButton,
  ItemHeader,
  joinedMeta,
  MetaText,
} from './HubItemUi';
import { PanelGate } from './HubUi';
import { InterviewForm } from './InterviewForm';

type CreateInterviewMutation = ReturnType<typeof useCreateInterview>;

function InterviewsList({
  interviews,
  applicationId,
  showForm,
  onShowForm,
  onHideForm,
  createMutation,
  emptyText,
  addLabel,
}: {
  interviews: Interview[];
  applicationId: number;
  showForm: boolean;
  onShowForm: () => void;
  onHideForm: () => void;
  createMutation: CreateInterviewMutation;
  emptyText: string;
  addLabel: string;
}) {
  const sorted = interviews.toSorted(
    (a, b) =>
      new Date(a.scheduledAt).getTime() - new Date(b.scheduledAt).getTime(),
  );
  return (
    <HubItemSection
      isEmpty={sorted.length === 0}
      emptyText={emptyText}
      addLabel={addLabel}
      showForm={showForm}
      onShowForm={onShowForm}
      form={
        <InterviewForm createMutation={createMutation} onDone={onHideForm} />
      }
    >
      {sorted.map((interview) => (
        <InterviewRow
          key={interview.id}
          interview={interview}
          applicationId={applicationId}
        />
      ))}
    </HubItemSection>
  );
}

export function HubInterviews({ application }: { application: Application }) {
  const { messages } = useTranslation();
  const interviewsQuery = useInterviews(application.id);
  const createMutation = useCreateInterview(application.id);
  const [showForm, setShowForm] = useState(false);

  return (
    <PanelGate
      query={interviewsQuery}
      subject={messages.applicationHub.tabs.interviews}
    >
      {(page) => (
        <InterviewsList
          interviews={page.interviews}
          applicationId={application.id}
          showForm={showForm}
          onShowForm={() => {
            setShowForm(true);
          }}
          onHideForm={() => {
            setShowForm(false);
          }}
          createMutation={createMutation}
          emptyText={messages.applicationHub.interviews.empty}
          addLabel={messages.applicationHub.interviews.add}
        />
      )}
    </PanelGate>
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
