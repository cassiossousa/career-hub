import type { Application } from '../../services/types/application';
import { useToastStore } from '../../store/toastStore';
import { makeApplication } from '../../test/fixtures';
import {
  buildAdvanceActions,
  dialogTitle,
  type MutateAsync,
  type PendingAdvance,
} from './applicationAdvance';

interface AdvanceState {
  pendingAdvance: PendingAdvance | null;
}

function makeDeps(seed: Partial<AdvanceState> = {}, fail = false) {
  const mutateAsync: MutateAsync = jest.fn(() =>
    fail
      ? Promise.reject(new Error('boom'))
      : Promise.resolve(makeApplication()),
  );
  const advance = {
    pendingAdvance: seed.pendingAdvance ?? null,
    setPendingAdvance: jest.fn(),
    actionError: null as string | null,
    setActionError: jest.fn(),
  };
  const clearSelection = jest.fn();
  const actions = buildAdvanceActions({
    mutateAsync,
    errorMessage: 'advance failed',
    savedMessage: 'Saved',
    undoLabel: 'Undo',
    clearSelection,
    advance,
  });
  return { actions, advance, clearSelection, mutateAsync };
}

const flush = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

const bulkLabelFor = (count: number) => `Move ${count} applications`;
const titleFor = (app: Application) => `Move ${app.id}`;

beforeEach(() => {
  useToastStore.setState({ toasts: [] });
});

describe('dialogTitle', () => {
  it('is empty without a pending advance', () => {
    expect(dialogTitle(null, titleFor, bulkLabelFor)).toBe('');
  });

  it('titles a single pending application', () => {
    const pending: PendingAdvance = {
      applications: [makeApplication({ id: 7 })],
      target: 'rejected',
    };
    expect(dialogTitle(pending, titleFor, bulkLabelFor)).toBe('Move 7');
  });

  it('uses the bulk label for multiple pending applications', () => {
    const pending: PendingAdvance = {
      applications: [makeApplication({ id: 1 }), makeApplication({ id: 2 })],
      target: 'rejected',
    };
    expect(dialogTitle(pending, titleFor, bulkLabelFor)).toBe(
      'Move 2 applications',
    );
  });
});

describe('buildAdvanceActions', () => {
  it('skips apps already at the target status', async () => {
    const { actions, mutateAsync, clearSelection } = makeDeps();
    const app = makeApplication({ status: 'screening' });

    actions.requestAdvance([app], 'screening');
    await flush();

    expect(mutateAsync).not.toHaveBeenCalled();
    expect(clearSelection).not.toHaveBeenCalled();
    expect(useToastStore.getState().toasts).toHaveLength(0);
  });

  it('advances non-terminal targets and offers undo via toast', async () => {
    const { actions, clearSelection, mutateAsync } = makeDeps();
    const app = makeApplication({
      id: 3,
      status: 'applied',
      notes: 'keep',
    });

    actions.requestAdvance([app], 'screening');
    await flush();

    expect(mutateAsync).toHaveBeenCalledWith({
      id: 3,
      data: { status: 'screening' },
    });
    const toast = useToastStore.getState().toasts[0];
    expect(toast).toMatchObject({
      severity: 'success',
      message: 'Saved',
      action: { label: 'Undo' },
    });
    expect(clearSelection).toHaveBeenCalled();

    toast?.action?.onClick();
    await flush();

    expect(mutateAsync).toHaveBeenCalledWith({
      id: 3,
      data: { status: 'applied', appliedAt: '2024-01-01', notes: 'keep' },
    });
  });

  it('routes terminal targets through the pending dialog', () => {
    const { actions, advance } = makeDeps();
    const app = makeApplication({ status: 'interview' });

    actions.requestAdvance([app], 'rejected');

    expect(advance.setPendingAdvance).toHaveBeenCalledWith({
      applications: [app],
      target: 'rejected',
    });
    expect(advance.setPendingAdvance).not.toHaveBeenCalledWith(null);
  });

  it('does nothing when every app is already at a terminal target', () => {
    const { actions, advance } = makeDeps();
    const app = makeApplication({ status: 'rejected' });

    actions.requestAdvance([app], 'rejected');

    expect(advance.setPendingAdvance).not.toHaveBeenCalled();
  });

  it('confirmPending advances with the dialog reason', async () => {
    const { actions, advance, mutateAsync } = makeDeps({
      pendingAdvance: {
        applications: [makeApplication({ id: 9, status: 'offer' })],
        target: 'rejected',
      },
    });

    actions.confirmPending('Not a fit');
    await flush();

    expect(advance.setPendingAdvance).toHaveBeenCalledWith(null);
    const calls = jest.mocked(mutateAsync).mock.calls;
    expect(calls).toHaveLength(1);
    expect(calls[0]?.[0].id).toBe(9);
    expect(calls[0]?.[0].data.status).toBe('rejected');
    expect(calls[0]?.[0].data.notes).toMatch(/\] Not a fit$/);
  });

  it('confirmPending without a pending advance is a no-op', () => {
    const { actions, mutateAsync } = makeDeps();

    actions.confirmPending(undefined);

    expect(mutateAsync).not.toHaveBeenCalled();
  });

  it('reports an error when an advance mutation fails', async () => {
    const { actions, advance } = makeDeps({}, true);
    const app = makeApplication({ status: 'applied' });

    actions.requestAdvance([app], 'screening');
    await flush();

    expect(advance.setActionError).toHaveBeenCalledWith('advance failed');
    expect(useToastStore.getState().toasts).toHaveLength(0);
  });

  it('reports an error when the undo restore fails', async () => {
    let calls = 0;
    const mutateAsync: MutateAsync = () => {
      calls += 1;
      return calls === 1
        ? Promise.resolve(makeApplication())
        : Promise.reject(new Error('boom'));
    };
    const advance = {
      pendingAdvance: null,
      setPendingAdvance: jest.fn(),
      actionError: null as string | null,
      setActionError: jest.fn(),
    };
    const actions = buildAdvanceActions({
      mutateAsync,
      errorMessage: 'advance failed',
      savedMessage: 'Saved',
      undoLabel: 'Undo',
      clearSelection: jest.fn(),
      advance,
    });

    actions.requestAdvance(
      [makeApplication({ id: 5, status: 'applied' })],
      'screening',
    );
    await flush();
    useToastStore.getState().toasts[0]?.action?.onClick();
    await flush();

    expect(advance.setActionError).toHaveBeenCalledWith('advance failed');
  });
});
