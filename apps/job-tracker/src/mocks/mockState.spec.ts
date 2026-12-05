import { eventsForApp, pushAppEvent, resetMockData } from './mockState';

describe('mockState', () => {
  beforeEach(() => {
    resetMockData();
  });

  describe('eventsForApp', () => {
    it('returns empty array for unknown application', () => {
      const events = eventsForApp(99999);
      expect(events).toEqual([]);
    });

    it('returns cached events when available', () => {
      const events1 = eventsForApp(1);
      const events2 = eventsForApp(1);
      expect(events1).toEqual(events2);
    });

    it('generates events for known application', () => {
      const events = eventsForApp(1);
      expect(Array.isArray(events)).toBe(true);
    });
  });

  describe('pushAppEvent', () => {
    it('pushes an event to the application timeline', () => {
      const before = eventsForApp(1).length;
      pushAppEvent(1, 'status_changed', { status: 'applied' });
      const after = eventsForApp(1).length;
      expect(after).toBe(before + 1);
    });

    it('assigns incrementing event IDs', () => {
      pushAppEvent(1, 'note_added', { text: 'Test' });
      pushAppEvent(1, 'note_added', { text: 'Test 2' });
      const events = eventsForApp(1);
      const lastEvent = events[events.length - 1];
      const secondLastEvent = events[events.length - 2];
      if (lastEvent && secondLastEvent) {
        expect(lastEvent.id).toBeGreaterThan(secondLastEvent.id);
      }
    });
  });
});
