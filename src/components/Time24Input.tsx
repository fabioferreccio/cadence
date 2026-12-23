import type { CSSProperties, ChangeEvent, FocusEvent } from 'react';

export interface Time24InputProps {
  id?: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  disabled?: boolean;
  required?: boolean;
  className?: string;
  style?: CSSProperties;
  'aria-label'?: string;
  'data-testid'?: string;
}

function formatWhileTyping(raw: string, prevValue: string): string {
  const digits = raw.replace(/\D/g, '').slice(0, 4);
  if (digits.length === 0) return '';
  if (digits.length <= 2) {
    // Allow backspacing cleanly past the colon
    if (prevValue.endsWith(':') && raw.length < prevValue.length) {
      return digits;
    }
    return digits;
  }
  return `${digits.slice(0, 2)}:${digits.slice(2)}`;
}

function normalizeOnBlur(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  const colonMatch = /^(\d{1,2}):(\d{1,2})$/.exec(trimmed);
  let hours: number;
  let minutes: number;
  if (colonMatch) {
    hours = Number(colonMatch[1]);
    minutes = Number(colonMatch[2]);
  } else {
    const digits = trimmed.replace(/\D/g, '');
    if (digits.length === 0) return '';
    if (digits.length <= 2) {
      hours = Number(digits);
      minutes = 0;
    } else if (digits.length === 3) {
      hours = Number(digits.slice(0, 1));
      minutes = Number(digits.slice(1, 3));
    } else {
      hours = Number(digits.slice(0, 2));
      minutes = Number(digits.slice(2, 4));
    }
  }
  const clampedH = Math.min(23, Math.max(0, Number.isNaN(hours) ? 0 : hours));
  const clampedM = Math.min(59, Math.max(0, Number.isNaN(minutes) ? 0 : minutes));
  return `${String(clampedH).padStart(2, '0')}:${String(clampedM).padStart(2, '0')}`;
}

export function Time24Input({
  id,
  value,
  onChange,
  placeholder = '08:00',
  disabled,
  required,
  className = 'rounded-lg border px-2.5 py-1.5 text-xs tabular-nums',
  style,
  'aria-label': ariaLabel,
  'data-testid': dataTestId,
}: Time24InputProps) {
  const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
    const next = formatWhileTyping(event.target.value, value);
    onChange(next);
  };

  const handleBlur = (event: FocusEvent<HTMLInputElement>) => {
    const normalized = normalizeOnBlur(event.target.value);
    if (normalized !== value) {
      onChange(normalized);
    }
  };

  return (
    <input
      id={id}
      type="text"
      inputMode="numeric"
      maxLength={5}
      placeholder={placeholder}
      disabled={disabled}
      required={required}
      aria-label={ariaLabel}
      data-testid={dataTestId}
      value={value}
      onChange={handleChange}
      onBlur={handleBlur}
      className={className}
      style={style}
    />
  );
}
