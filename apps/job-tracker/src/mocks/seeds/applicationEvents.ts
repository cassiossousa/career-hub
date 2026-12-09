import type {
  Application,
  ApplicationEvent,
} from '../../services/types/application';

// Events are per-application in the API; handlers synthesize a plausible
// timeline from the application record and append on PATCH/POST.
export function eventsForApplication(
  application: Application,
  baseId: number,
): ApplicationEvent[] {
  const events: ApplicationEvent[] = [
    {
      id: baseId,
      kind: 'created',
      payload: { status: 'saved' },
      createdAt: application.createdAt,
    },
  ];
  if (application.appliedAt !== null) {
    events.push({
      id: baseId + 1,
      kind: 'status_changed',
      payload: { from: 'saved', to: 'applied' },
      createdAt: `${application.appliedAt}T12:00:00.000Z`,
    });
  }
  if (application.status !== 'saved' && application.status !== 'applied') {
    events.push({
      id: baseId + 2,
      kind: 'status_changed',
      payload: {
        from: application.appliedAt === null ? 'saved' : 'applied',
        to: application.status,
      },
      createdAt: application.statusChangedAt,
    });
  }
  if (application.followUpAt !== null) {
    events.push({
      id: baseId + 3,
      kind: 'follow_up_set',
      payload: { at: application.followUpAt },
      createdAt: application.statusChangedAt,
    });
  }
  if (application.notes !== null) {
    events.push({
      id: baseId + 4,
      kind: 'note_added',
      payload: {},
      createdAt: application.statusChangedAt,
    });
  }
  return events.toSorted((a, b) => a.createdAt.localeCompare(b.createdAt));
}
