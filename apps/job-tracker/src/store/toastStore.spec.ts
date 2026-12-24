import { TOAST_AUTO_DISMISS_MS, useToastStore } from './toastStore';

beforeEach(() => {
  useToastStore.setState({ toasts: [] });
});

describe('useToastStore', () => {
  it('starts with no toasts', () => {
    expect(useToastStore.getState().toasts).toEqual([]);
  });

  it('push appends a toast and returns its id', () => {
    const store = useToastStore.getState();

    const first = store.push({ severity: 'success', message: 'Saved' });
    const second = store.push({ severity: 'error', message: 'Failed' });

    expect(first).not.toBe(second);
    expect(useToastStore.getState().toasts).toEqual([
      expect.objectContaining({ id: first, severity: 'success' }),
      expect.objectContaining({ id: second, severity: 'error' }),
    ]);
  });

  it('applies the default auto-dismiss duration', () => {
    useToastStore.getState().push({ severity: 'info', message: 'Hi' });

    expect(useToastStore.getState().toasts[0]?.durationMs).toBe(
      TOAST_AUTO_DISMISS_MS,
    );
  });

  it('keeps a custom duration and action payload', () => {
    const onClick = jest.fn();
    useToastStore.getState().push({
      severity: 'success',
      message: 'Moved',
      durationMs: 10000,
      action: { label: 'Undo', onClick },
    });

    const toast = useToastStore.getState().toasts[0];
    expect(toast?.durationMs).toBe(10000);
    expect(toast?.action).toEqual({ label: 'Undo', onClick });
  });

  it('dismiss removes only the matching toast', () => {
    const store = useToastStore.getState();
    const keep = store.push({ severity: 'info', message: 'keep' });
    const drop = store.push({ severity: 'info', message: 'drop' });

    store.dismiss(drop);

    const toasts = useToastStore.getState().toasts;
    expect(toasts).toHaveLength(1);
    expect(toasts[0]?.id).toBe(keep);
  });

  it('dismiss ignores unknown ids', () => {
    const store = useToastStore.getState();
    store.push({ severity: 'info', message: 'stay' });

    store.dismiss(999999);

    expect(useToastStore.getState().toasts).toHaveLength(1);
  });
});
