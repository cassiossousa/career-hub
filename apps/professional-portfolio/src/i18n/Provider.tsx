import {
  TranslationProvider as BaseTranslationProvider,
  type UiLocale,
  useTranslation as useBaseTranslation,
} from '@career-hub/i18n';
import type { ReactNode } from 'react';
import { storageGetItem, storageSetItem } from '../app/storage';
import type { Translation } from '../types/i18n';
import { getDictionary } from './dictionaries';
import { LOCALE_STORAGE_KEY } from './localeStorageKey';

// Unlike job-tracker this config does not sync <html lang>; the config
// object is unannotated so TMessages is inferred from getDictionary.
const config = {
  getDictionary,
  getItem: storageGetItem,
  setItem: storageSetItem,
  storageKey: LOCALE_STORAGE_KEY,
};

interface ProviderProps {
  children: ReactNode;
  onLocaleChange?: ((locale: UiLocale) => void) | undefined;
}

export const TranslationProvider = ({
  children,
  onLocaleChange,
}: ProviderProps) => (
  <BaseTranslationProvider config={config} onLocaleChange={onLocaleChange}>
    {children}
  </BaseTranslationProvider>
);

export const useTranslation = () => useBaseTranslation<Translation>();
