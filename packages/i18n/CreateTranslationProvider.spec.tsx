import { act, renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { createTranslationProvider } from './CreateTranslationProvider';

interface TestMessages {
  greeting: string;
}

const en: TestMessages = { greeting: 'Hello' };
const ptBR: TestMessages = { greeting: 'Olá' };

const store = new Map<string, string>();

const { TranslationProvider, useTranslation } =
  createTranslationProvider<TestMessages>({
    storageKey: 'locale',
    getItem: (key) => store.get(key) ?? null,
    setItem: (key, value) => {
      store.set(key, value);
    },
    getDictionary: (locale) => (locale === 'pt-BR' ? ptBR : en),
    syncDocumentLang: true,
  });

function Wrapper({ children }: { children: ReactNode }) {
  return <TranslationProvider>{children}</TranslationProvider>;
}

function renderTranslation() {
  return renderHook(() => useTranslation(), { wrapper: Wrapper });
}

describe('createTranslationProvider', () => {
  beforeEach(() => {
    store.clear();
    document.documentElement.lang = '';
  });

  it('defaults to en and exposes dictionary messages', () => {
    const { result } = renderTranslation();
    expect(result.current.locale).toBe('en');
    expect(result.current.messages.greeting).toBe('Hello');
  });

  it('restores a valid stored locale', () => {
    store.set('locale', 'pt-BR');
    const { result } = renderTranslation();
    expect(result.current.locale).toBe('pt-BR');
    expect(result.current.messages.greeting).toBe('Olá');
  });

  it('ignores an invalid stored locale', () => {
    store.set('locale', 'fr');
    const { result } = renderTranslation();
    expect(result.current.locale).toBe('en');
  });

  it('persists locale changes and swaps messages', () => {
    const { result } = renderTranslation();
    act(() => {
      result.current.onLocaleChange('pt-BR');
    });
    expect(result.current.locale).toBe('pt-BR');
    expect(result.current.messages.greeting).toBe('Olá');
    expect(store.get('locale')).toBe('pt-BR');
  });

  it('syncs document.lang on locale change', () => {
    const { result } = renderTranslation();
    act(() => {
      result.current.onLocaleChange('pt-BR');
    });
    expect(document.documentElement.lang).toBe('pt-BR');
  });

  it('throws when useTranslation is used outside the provider', () => {
    expect(() => {
      renderHook(() => useTranslation());
    }).toThrow('useTranslation must be used within TranslationProvider');
  });
});
