import { renderHook, waitFor } from '@testing-library/react';
import { HttpResponse, http } from 'msw/http';
import { act } from 'react';
import { server } from '../../mocks/server';
import { makeApplication } from '../../test/fixtures';
import { ProvidersWrapper } from '../../test/TestUtils';
import { useNotesFollowUpDraft, useOverviewSave } from './OverviewEditorParts';

const pad = (n: number) => String(n).padStart(2, '0');

function expectedDateTimeLocal(iso: string): string {
  const date = new Date(iso);
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function renderDraftAndSave(application: ReturnType<typeof makeApplication>) {
  return renderHook(
    () => {
      const draft = useNotesFollowUpDraft(application);
      const save = useOverviewSave(application, draft);
      return { draft, save };
    },
    { wrapper: ProvidersWrapper },
  );
}

describe('useNotesFollowUpDraft', () => {
  it('initializes drafts from the application and stays clean', () => {
    const application = makeApplication({
      notes: 'Called the recruiter',
      followUpAt: '2024-03-05T14:30:00.000Z',
    });
    const { result } = renderHook(() => useNotesFollowUpDraft(application));

    expect(result.current.notesDraft).toBe('Called the recruiter');
    expect(result.current.followUpDraft).toBe(
      expectedDateTimeLocal('2024-03-05T14:30:00.000Z'),
    );
    expect(result.current.dirty).toBe(false);
    expect(result.current.savedFlash).toBe(false);
  });

  it('uses empty drafts when the application has no notes or follow-up', () => {
    const { result } = renderHook(() =>
      useNotesFollowUpDraft(makeApplication()),
    );

    expect(result.current.notesDraft).toBe('');
    expect(result.current.followUpDraft).toBe('');
  });

  it('flags dirty on note or follow-up edits and clears on revert', () => {
    const application = makeApplication({ notes: 'Note', followUpAt: null });
    const { result } = renderHook(() => useNotesFollowUpDraft(application));

    act(() => {
      result.current.setNotesDraft('Edited note');
    });
    expect(result.current.dirty).toBe(true);

    act(() => {
      result.current.setNotesDraft('Note');
    });
    expect(result.current.dirty).toBe(false);

    act(() => {
      result.current.setFollowUpDraft('2024-05-01T09:00');
    });
    expect(result.current).toMatchObject({ dirty: true });

    act(() => {
      result.current.setFollowUpDraft('');
    });
    expect(result.current).toMatchObject({ dirty: false });
  });

  it('does not flag dirty for whitespace-only note edits', () => {
    const application = makeApplication({ notes: 'Note' });
    const { result } = renderHook(() => useNotesFollowUpDraft(application));

    act(() => {
      result.current.setNotesDraft('Note  ');
    });
    expect(result.current.dirty).toBe(false);
  });

  it('builds a trimmed notes update and nulls out an emptied note', () => {
    const application = makeApplication({ notes: 'Old' });
    const { result } = renderHook(() => useNotesFollowUpDraft(application));

    act(() => {
      result.current.setNotesDraft('  New note  ');
    });
    expect(result.current.buildUpdate()).toEqual({ notes: 'New note' });

    act(() => {
      result.current.setNotesDraft('   ');
    });
    expect(result.current.buildUpdate()).toEqual({ notes: null });
  });

  it('omits unchanged fields and returns an empty update when clean', () => {
    const application = makeApplication({ notes: 'Same' });
    const { result } = renderHook(() => useNotesFollowUpDraft(application));

    expect(result.current.buildUpdate()).toEqual({});

    act(() => {
      result.current.setNotesDraft('Same');
    });
    expect(result.current.buildUpdate()).toStrictEqual({});
  });

  it('serializes a changed follow-up to ISO and clears it to null', () => {
    const application = makeApplication({
      notes: null,
      followUpAt: '2024-01-10T12:00:00.000Z',
    });
    const { result } = renderHook(() => useNotesFollowUpDraft(application));

    act(() => {
      result.current.setFollowUpDraft('2024-06-15T08:30');
    });
    const update = result.current.buildUpdate();
    expect(update.followUpAt).toBe(new Date('2024-06-15T08:30').toISOString());
    expect(update.notes).toBeUndefined();

    act(() => {
      result.current.setFollowUpDraft('');
    });
    expect(result.current.buildUpdate()).toEqual({ followUpAt: null });
  });

  it('marks itself saved', () => {
    const { result } = renderHook(() =>
      useNotesFollowUpDraft(makeApplication()),
    );

    act(() => {
      result.current.markSaved();
    });
    expect(result.current.savedFlash).toBe(true);
  });
});

describe('useOverviewSave', () => {
  it('persists draft changes through the update mutation and flags saved', async () => {
    const patchBodies: unknown[] = [];
    server.use(
      http.patch('/api/applications/7', async ({ request }) => {
        patchBodies.push(await request.json());
        return HttpResponse.json(makeApplication({ id: 7 }));
      }),
    );
    const { result } = renderDraftAndSave(
      makeApplication({ id: 7, notes: null }),
    );

    act(() => {
      result.current.draft.setNotesDraft('Persist me');
    });
    act(() => {
      result.current.save.saveNotes();
    });

    await waitFor(() => {
      expect(result.current.draft.savedFlash).toBe(true);
    });
    expect(patchBodies).toEqual([{ notes: 'Persist me' }]);
  });

  it('skips the mutation when the draft has no changes', async () => {
    let patchCalls = 0;
    server.use(
      http.patch('/api/applications/8', () => {
        patchCalls += 1;
        return HttpResponse.json(makeApplication({ id: 8 }));
      }),
    );
    const { result } = renderDraftAndSave(
      makeApplication({ id: 8, notes: 'Unchanged' }),
    );

    await act(async () => {
      result.current.save.saveNotes();
      await new Promise((resolve) => {
        setTimeout(resolve, 50);
      });
    });

    expect(patchCalls).toBe(0);
    expect(result.current.draft.savedFlash).toBe(false);
  });
});
