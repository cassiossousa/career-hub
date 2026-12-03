import type {
  Application,
  ApplicationEvent,
} from '../../services/types/application';

// Events are per-application in the API; handlers synthesize a plausible
// timeline from the application record and append on PATCH/POST.
function appliedEvent(
  application: Application,
  baseId: number,
): ApplicationEvent | null {
  if (application.appliedAt === null) {
    return null;
  }
  return {
    id: baseId + 1,
    kind: 'status_changed',
    payload: { from: 'saved', to: 'applied' },
    createdAt: `${application.appliedAt}T12:00:00.000Z`,
  };
}

function pipelineEvent(
  application: Application,
  baseId: number,
): ApplicationEvent | null {
  if (application.status === 'saved' || application.status === 'applied') {
    return null;
  }
  return {
    id: baseId + 2,
    kind: 'status_changed',
    payload: {
      from: application.appliedAt === null ? 'saved' : 'applied',
      to: application.status,
    },
    createdAt: application.statusChangedAt,
  };
}

function followUpEvent(
  application: Application,
  baseId: number,
): ApplicationEvent | null {
  if (application.followUpAt === null) {
    return null;
  }
  return {
    id: baseId + 3,
    kind: 'follow_up_set',
    payload: { at: application.followUpAt },
    createdAt: application.statusChangedAt,
  };
}

function noteEvent(
  application: Application,
  baseId: number,
): ApplicationEvent | null {
  if (application.notes === null) {
    return null;
  }
  return {
    id: baseId + 4,
    kind: 'note_added',
    payload: {},
    createdAt: application.statusChangedAt,
  };
}

export function eventsForApplication(
  application: Application,
  baseId: number,
): ApplicationEvent[] {
  const events: (ApplicationEvent | null)[] = [
    {
      id: baseId,
      kind: 'created',
      payload: { status: 'saved' },
      createdAt: application.createdAt,
    },
    appliedEvent(application, baseId),
    pipelineEvent(application, baseId),
    followUpEvent(application, baseId),
    noteEvent(application, baseId),
  ];
  return events
    .filter((event): event is ApplicationEvent => event !== null)
    .toSorted((a, b) => a.createdAt.localeCompare(b.createdAt));
}
