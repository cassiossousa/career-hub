import type { Application } from '../../services/types/application';
import { makeApplication } from '../../test/fixtures';
import {
  buildAdvanceActions,
  dialogTitle,
  type MutateAsync,
  type PendingAdvance,
  type UndoEntry,
} from './applicationAdvance';

interface AdvanceState {
  pendingAdvance: PendingAdvance | null;
  undoEntries: UndoEntry[] | null;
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
    undoEntries: seed.undoEntries ?? null,
    setUndoEntries: jest.fn(),
    actionError: null as string | null,
    setActionError: jest.fn(),
  };
  const clearSelection = jest.fn();
  const actions = buildAdvanceActions({
    mutateAsync,
    errorMessage: 'advance failed',
    clearSelection,
    advance,
  });
  return { actions, advance, clearSelection, mutateAsync };
}

const flush = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

const bulkLabelFor = (count: number) => `Move ${count} applications`;
const titleFor = (app: Application) => `Move ${app.id}`;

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
  });

  it('advances non-terminal targets immediately and records undo', async () => {
    const { actions, advance, clearSelection, mutateAsync } = makeDeps();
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
    expect(advance.setUndoEntries).toHaveBeenCalledWith([
      {
        id: 3,
        data: { status: 'applied', appliedAt: '2024-01-01', notes: 'keep' },
      },
    ]);
    expect(clearSelection).toHaveBeenCalled();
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
    expect(advance.setUndoEntries).not.toHaveBeenCalled();
  });

  it('runUndo restores snapshots and clears undo state', async () => {
    const { actions, advance, mutateAsync } = makeDeps({
      undoEntries: [
        {
          id: 4,
          data: { status: 'applied', appliedAt: null, notes: null },
        },
      ],
    });

    await actions.runUndo();

    expect(advance.setUndoEntries).toHaveBeenCalledWith(null);
    expect(mutateAsync).toHaveBeenCalledWith({
      id: 4,
      data: { status: 'applied', appliedAt: null, notes: null },
    });
    expect(advance.setActionError).not.toHaveBeenCalled();
  });

  it('runUndo reports an error when a restore fails', async () => {
    const { actions, advance } = makeDeps(
      {
        undoEntries: [{ id: 5, data: { status: 'saved' } }],
      },
      true,
    );

    await actions.runUndo();

    expect(advance.setActionError).toHaveBeenCalledWith('advance failed');
  });
});
