import type { Locale } from '../api/cadenceClient';
import { en } from '../i18n/en';
import { es } from '../i18n/es';
import { it } from '../i18n/it';
import { ptBR } from '../i18n/pt-BR';
import type { Translations } from '../i18n/types';

export type { Translations } from '../i18n/types';
export {
  detectOsLocale,
  formatCountdown,
  formatDateHeading,
  formatMinutesHm,
  formatSignedMinutes,
  formatTimeFromIso,
  localizeBlockTitle,
  suggestedCountryForLocale,
} from '../i18n/formatters';

export const TRANSLATIONS: Record<Locale, Translations> = {
  en,
  'pt-BR': ptBR,
  es,
  it,
};

export function useI18n(locale: Locale): Translations {
  return TRANSLATIONS[locale] ?? TRANSLATIONS.en;
}
