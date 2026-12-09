// @regression-guard: eventsForApp caches per-application timelines and pushAppEvent appends incrementing-id events.
import { eventsForApp, pushAppEvent, resetMockData } from './mockState';

describe('mockState', () => {
  beforeEach(() => {
    resetMockData();
  });

  describe('eventsForApp', () => {
    it('returns empty array for unknown application', () => {
      expect(eventsForApp(99999)).toEqual([]);
    });

    it('returns a stable cached timeline for a known application', () => {
      const first = eventsForApp(1);
      expect(first).toEqual(eventsForApp(1));
      expect(Array.isArray(first)).toBe(true);
    });
  });

  describe('pushAppEvent', () => {
    it('pushes an event and assigns incrementing IDs', () => {
      const before = eventsForApp(1).length;
      pushAppEvent(1, 'status_changed', { status: 'applied' });
      pushAppEvent(1, 'note_added', { text: 'Test' });
      const events = eventsForApp(1);
      expect(events).toHaveLength(before + 2);
      expect(events[events.length - 1]?.id).toBeGreaterThan(
        events[events.length - 2]?.id ?? -1,
      );
    });
  });
});
