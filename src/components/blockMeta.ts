import type { BlockType } from '../api/cadenceClient';

export type TimelineFilter = 'all' | 'focus' | 'wellness' | 'meetings' | 'triage';

export function getBlockCategory(blockType: BlockType): Exclude<TimelineFilter, 'all'> {
  if (blockType === 'pomodoro') return 'focus';
  if (blockType === 'meeting') return 'meetings';
  if (blockType === 'triage') return 'triage';
  return 'wellness';
}

export function getCategoryColorVar(category: Exclude<TimelineFilter, 'all'>): string {
  switch (category) {
    case 'focus':
      return 'var(--focus)';
    case 'wellness':
      return 'var(--emerald)';
    case 'meetings':
      return 'var(--amber)';
    case 'triage':
      return 'var(--triage)';
  }
}

export function getCategorySoftVar(category: Exclude<TimelineFilter, 'all'>): string {
  switch (category) {
    case 'focus':
      return 'var(--focus-soft)';
    case 'wellness':
      return 'var(--emerald-soft)';
    case 'meetings':
      return 'var(--amber-soft)';
    case 'triage':
      return 'var(--triage-soft)';
  }
}

export function getCategoryTextVar(category: Exclude<TimelineFilter, 'all'>): string {
  switch (category) {
    case 'focus':
      return 'var(--focus-text)';
    case 'wellness':
      return 'var(--emerald-text)';
    case 'meetings':
      return 'var(--amber-text)';
    case 'triage':
      return 'var(--triage-text)';
  }
}

export function getCategoryBorderVar(category: Exclude<TimelineFilter, 'all'>): string {
  switch (category) {
    case 'focus':
      return 'var(--focus-border)';
    case 'wellness':
      return 'var(--emerald-border)';
    case 'meetings':
      return 'var(--amber-border)';
    case 'triage':
      return 'var(--triage-border)';
  }
}
