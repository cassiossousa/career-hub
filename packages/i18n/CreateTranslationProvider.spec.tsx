import { fireEvent, render, renderHook, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import {
  TranslationProvider,
  type TranslationProviderConfig,
  useTranslation,
} from './CreateTranslationProvider';

interface TestMessages {
  greeting: string;
}

const en: TestMessages = { greeting: 'Hello' };
const ptBR: TestMessages = { greeting: 'Olá' };

const store = new Map<string, string>();

const config: TranslationProviderConfig<TestMessages> = {
  storageKey: 'locale',
  getItem: (key) => store.get(key) ?? null,
  setItem: (key, value) => {
    store.set(key, value);
  },
  getDictionary: (locale) => (locale === 'pt-BR' ? ptBR : en),
  syncDocumentLang: true,
};

function Wrapper({ children }: { children: ReactNode }) {
  return <TranslationProvider config={config}>{children}</TranslationProvider>;
}

function renderTranslation() {
  return renderHook(() => useTranslation<TestMessages>(), {
    wrapper: Wrapper,
  });
}

function Harness() {
  const { locale, messages, onLocaleChange } = useTranslation<TestMessages>();
  return (
    <>
      <output data-testid="locale">{locale}</output>
      <output data-testid="greeting">{messages.greeting}</output>
      <button
        type="button"
        onClick={() => {
          onLocaleChange('pt-BR');
        }}
      >
        change
      </button>
    </>
  );
}

describe('TranslationProvider', () => {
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
    render(
      <TranslationProvider config={config}>
        <Harness />
      </TranslationProvider>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'change' }));
    expect(screen.getByTestId('locale').textContent).toBe('pt-BR');
    expect(screen.getByTestId('greeting').textContent).toBe('Olá');
    expect(store.get('locale')).toBe('pt-BR');
    expect(document.documentElement.lang).toBe('pt-BR');
  });

  it('throws when useTranslation is used outside the provider', () => {
    expect(() => {
      renderHook(() => useTranslation<TestMessages>());
    }).toThrow('useTranslation must be used within TranslationProvider');
  });
});
