import {
  TranslationProvider as BaseTranslationProvider,
  type TranslationProviderConfig,
  type TranslationProviderProps,
  useTranslation as useBaseTranslation,
} from '@career-hub/i18n';
import { storageGetItem, storageSetItem } from '../app/storage';
import type { Translation } from '../types/i18n';
import { getDictionary } from './dictionaries';
import { LOCALE_STORAGE_KEY } from './localeStorageKey';

const config: TranslationProviderConfig<Translation> = {
  storageKey: LOCALE_STORAGE_KEY,
  getItem: storageGetItem,
  setItem: storageSetItem,
  getDictionary,
  syncDocumentLang: true,
};

type ProviderProps = Omit<TranslationProviderProps<Translation>, 'config'>;

export function TranslationProvider({
  children,
  onLocaleChange,
}: ProviderProps) {
  return (
    <BaseTranslationProvider config={config} onLocaleChange={onLocaleChange}>
      {children}
    </BaseTranslationProvider>
  );
}

export function useTranslation() {
  return useBaseTranslation<Translation>();
}
