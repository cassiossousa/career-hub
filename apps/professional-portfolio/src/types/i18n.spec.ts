import { defineMessages, type Translation } from './i18n';

describe('defineMessages', () => {
  it('returns the messages object unchanged', () => {
    const messages = { home: { name: 'x' } } as Translation;
    expect(defineMessages(messages)).toBe(messages);
  });
});
