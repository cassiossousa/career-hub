import { createContext, type ReactNode, useContext, useState } from 'react';

export type UiLocale = 'en' | 'pt-BR';

const DEFAULT_LOCALE: UiLocale = 'en';

function isUiLocale(value: string | null): value is UiLocale {
  return value === 'en' || value === 'pt-BR';
}

export interface TranslationContextValue<TMessages> {
  locale: UiLocale;
  messages: TMessages;
  onLocaleChange: (locale: UiLocale) => void;
}

export interface TranslationProviderConfig<TMessages> {
  storageKey: string;
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
  getDictionary: (locale: UiLocale) => TMessages;
  syncDocumentLang?: boolean;
}

export interface TranslationProviderProps<TMessages> {
  config: TranslationProviderConfig<TMessages>;
  onLocaleChange?: ((locale: UiLocale) => void) | undefined;
  children: ReactNode;
}

// Each app mounts at most one provider per page, so a single module-level
// context is safe; `never` erases the per-app message type at the boundary -
// useTranslation<TMessages> restores it for consumers.
const TranslationContext = createContext<TranslationContextValue<never> | null>(
  null,
);

export function TranslationProvider<TMessages>({
  config,
  onLocaleChange,
  children,
}: TranslationProviderProps<TMessages>) {
  const [locale, setLocale] = useState<UiLocale>(() => {
    const stored = config.getItem(config.storageKey);
    return isUiLocale(stored) ? stored : DEFAULT_LOCALE;
  });
  const messages = config.getDictionary(locale);

  function changeLocale(nextLocale: UiLocale) {
    if (config.syncDocumentLang) {
      document.documentElement.lang = nextLocale;
    }
    config.setItem(config.storageKey, nextLocale);
    setLocale(nextLocale);
    onLocaleChange?.(nextLocale);
  }

  const value: TranslationContextValue<never> = {
    locale,
    messages: messages as never,
    onLocaleChange: changeLocale,
  };

  return (
    <TranslationContext.Provider value={value}>
      {children}
    </TranslationContext.Provider>
  );
}

export function useTranslation<
  TMessages,
>(): TranslationContextValue<TMessages> {
  const context = useContext(TranslationContext);
  if (!context) {
    throw new Error('useTranslation must be used within TranslationProvider');
  }
  return context;
}
