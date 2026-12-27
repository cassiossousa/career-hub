import { EmptyState } from '@career-hub/ui/components';
import { Stack, Typography } from '@mui/material';
import { LoadingState } from '../../components/AsyncStatus/AsyncStatus';
import { QueryErrorAlert } from '../../components/AsyncStatus/QueryStatus';
import { useTranslation } from '../../i18n/Provider';
import { useApplicationEvents } from '../../services/api/applications';
import type {
  Application,
  ApplicationEvent,
} from '../../services/types/application';

function stringField(payload: Record<string, unknown>, key: string) {
  const value = payload[key];
  return typeof value === 'string' && value !== '' ? value : null;
}

function statusSummary(payload: Record<string, unknown>): string | null {
  const from = stringField(payload, 'from');
  const to = stringField(payload, 'to');
  return from !== null && to !== null ? `${from} → ${to}` : null;
}

function followUpSummary(
  payload: Record<string, unknown>,
  locale: string,
): string | null {
  const at = stringField(payload, 'at');
  return at === null ? null : new Date(at).toLocaleString(locale);
}

function payloadSummary(
  event: ApplicationEvent,
  locale: string,
): string | null {
  const payload = event.payload;
  if (event.kind === 'status_changed') return statusSummary(payload);
  if (event.kind === 'follow_up_set') return followUpSummary(payload, locale);
  if (event.kind === 'note_added') return stringField(payload, 'note');
  return null;
}

function ActivityRow({
  event,
  locale,
  kindLabel,
}: {
  event: ApplicationEvent;
  locale: string;
  kindLabel: string;
}) {
  const summary = payloadSummary(event, locale);
  return (
    <Stack
      direction="row"
      spacing={2}
      sx={{
        py: 1,
        borderBottom: 1,
        borderColor: 'divider',
        alignItems: 'baseline',
        flexWrap: 'wrap',
      }}
    >
      <Typography
        variant="body2"
        color="text.secondary"
        sx={{ minWidth: 160, flexShrink: 0 }}
      >
        {new Date(event.createdAt).toLocaleString(locale)}
      </Typography>
      <Stack spacing={0.25} sx={{ minWidth: 0 }}>
        <Typography variant="body2">{kindLabel}</Typography>
        {summary !== null && (
          <Typography
            variant="caption"
            color="text.secondary"
            sx={{ overflowWrap: 'anywhere' }}
          >
            {summary}
          </Typography>
        )}
      </Stack>
    </Stack>
  );
}

export function HubActivity({ application }: { application: Application }) {
  const { locale, messages } = useTranslation();
  const eventsQuery = useApplicationEvents(application.id);
  const t = messages.applicationHub.activity;

  if (eventsQuery.isLoading) {
    return <LoadingState label={messages.common.loading} />;
  }
  if (eventsQuery.isError) {
    return (
      <QueryErrorAlert
        error={eventsQuery.error}
        subject={messages.applicationHub.tabs.activity}
        onRetry={() => {
          void eventsQuery.refetch();
        }}
      />
    );
  }

  const events = (eventsQuery.data?.events ?? []).toSorted(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
  );

  if (events.length === 0) {
    return <EmptyState title={t.empty} />;
  }

  return (
    <Stack spacing={0} sx={{ maxWidth: 720 }}>
      {events.map((event) => (
        <ActivityRow
          key={event.id}
          event={event}
          locale={locale}
          kindLabel={t.kinds[event.kind]}
        />
      ))}
    </Stack>
  );
}
