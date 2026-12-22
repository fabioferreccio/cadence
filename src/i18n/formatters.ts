import type { Locale } from '../api/cadenceClient';

export function detectOsLocale(rawOverride?: string): Locale {
  const raw =
    rawOverride ??
    (typeof navigator !== 'undefined'
      ? navigator.languages?.[0] ?? navigator.language ?? 'en'
      : 'en');
  const normalized = raw.trim().toLowerCase();
  if (normalized.startsWith('pt')) return 'pt-BR';
  if (normalized.startsWith('es')) return 'es';
  if (normalized.startsWith('it')) return 'it';
  return 'en';
}

export function suggestedCountryForLocale(locale: Locale): string {
  switch (locale) {
    case 'pt-BR':
      return 'BR';
    case 'es':
      return 'ES';
    case 'it':
      return 'IT';
    case 'en':
    default:
      return 'US';
  }
}

export function formatCountdown(totalSec: number): string {
  const safe = Math.max(0, Math.floor(totalSec));
  const min = Math.floor(safe / 60);
  const sec = safe % 60;
  return `${String(min).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
}

export function formatMinutesHm(totalMin: number): string {
  const sign = totalMin < 0 ? '-' : '';
  const abs = Math.abs(Math.round(totalMin));
  const h = Math.floor(abs / 60);
  const m = abs % 60;
  return `${sign}${h}h ${String(m).padStart(2, '0')}m`;
}

export function formatSignedMinutes(min: number): string {
  const rounded = Math.round(min);
  if (rounded > 0) return `+${rounded}m`;
  return `${rounded}m`;
}

export function formatTimeFromIso(iso: string | null, locale: Locale): string {
  if (!iso) return '—';
  const match = iso.match(/T(\d{2}):(\d{2})/);
  if (match && iso.endsWith('Z')) {
    const h = Number(match[1]);
    const m = Number(match[2]);
    const ref = new Date(Date.UTC(2025, 0, 1, h, m, 0));
    return new Intl.DateTimeFormat(locale, {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
      timeZone: 'UTC',
    }).format(ref);
  }
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return iso.slice(11, 16) || iso;
  return new Intl.DateTimeFormat(locale, {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(parsed);
}

export function formatDateHeading(dateIso: string, locale: Locale): string {
  const [y, m, d] = dateIso.split('-').map(Number);
  if (!y || !m || !d) return dateIso;
  const date = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
  return new Intl.DateTimeFormat(locale, {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  }).format(date);
}

const DETERMINISTIC_BLOCK_TITLES: Record<Locale, Record<string, string>> = {
  en: {
    'Break · Water': 'Break · Water',
    'Break · Water + Stretch': 'Break · Water + Stretch',
    'Break · Stretch': 'Break · Stretch',
    'Short Break': 'Short Break',
    'Long Break': 'Long Break',
    'Lunch Break': 'Lunch Break',
    'Lunch': 'Lunch',
    'Morning Coffee': 'Morning Coffee',
    'Afternoon Snack': 'Afternoon Snack',
    'Morning Triage': 'Morning Triage',
    'Afternoon Triage': 'Afternoon Triage',
  },
  'pt-BR': {
    'Break · Water': 'Pausa · Água',
    'Break · Water + Stretch': 'Pausa · Água + Alongamento',
    'Break · Stretch': 'Pausa · Alongamento',
    'Short Break': 'Pausa Curta',
    'Long Break': 'Pausa Longa',
    'Lunch Break': 'Pausa para Almoço',
    'Lunch': 'Almoço',
    'Morning Coffee': 'Café da Manhã',
    'Afternoon Snack': 'Lanche da Tarde',
    'Morning Triage': 'Triagem da Manhã',
    'Afternoon Triage': 'Triagem da Tarde',
  },
  es: {
    'Break · Water': 'Pausa · Agua',
    'Break · Water + Stretch': 'Pausa · Agua + Estiramiento',
    'Break · Stretch': 'Pausa · Estiramiento',
    'Short Break': 'Pausa Corta',
    'Long Break': 'Pausa Larga',
    'Lunch Break': 'Pausa de Almuerzo',
    'Lunch': 'Almuerzo',
    'Morning Coffee': 'Café de la Mañana',
    'Afternoon Snack': 'Merienda de la Tarde',
    'Morning Triage': 'Triaje Matutino',
    'Afternoon Triage': 'Triaje Vespertino',
  },
  it: {
    'Break · Water': 'Pausa · Acqua',
    'Break · Water + Stretch': 'Pausa · Acqua + Stretching',
    'Break · Stretch': 'Pausa · Stretching',
    'Short Break': 'Pausa Breve',
    'Long Break': 'Pausa Lunga',
    'Lunch Break': 'Pausa Pranzo',
    'Lunch': 'Pranzo',
    'Morning Coffee': 'Caffè del Mattino',
    'Afternoon Snack': 'Spuntino Pomeridiano',
    'Morning Triage': 'Triage Mattutino',
    'Afternoon Triage': 'Triage Pomeridiano',
  },
};

export function localizeBlockTitle(title: string, locale: Locale): string {
  return DETERMINISTIC_BLOCK_TITLES[locale]?.[title] ?? title;
}
