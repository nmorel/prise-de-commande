import { MAX_PRICE_CENTS, type Cents } from './types';

const euroFormatter = new Intl.NumberFormat('fr-FR', {
  style: 'currency',
  currency: 'EUR',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/**
 * Parses a human price string into signed integer cents without floating-point arithmetic.
 * Accepts "2", "2,5", "2.50", "-1,00", "3,50 €". Rejects >2 decimal digits or malformed input.
 */
export function parsePriceToCents(raw: string): Cents | null {
  const cleaned = raw
    .trim()
    .replace(/[\s\u00A0\u202F€]/g, '')
    .replace(/\u2212/g, '-');

  if (cleaned.length === 0) return null;

  const match = /^([+-])?(?:(\d+)(?:[.,](\d{0,2}))?|[.,](\d{1,2}))$/.exec(cleaned);
  if (!match) return null;

  const sign = match[1] === '-' ? -1 : 1;
  const intPartStr = match[2] ?? '0';
  const decPartStr = (match[3] ?? match[4] ?? '').padEnd(2, '0');

  const euros = Number.parseInt(intPartStr, 10);
  const cents = Number.parseInt(decPartStr, 10);

  if (!Number.isSafeInteger(euros) || !Number.isSafeInteger(cents)) return null;

  const magnitude = euros * 100 + cents;
  if (!Number.isSafeInteger(magnitude) || magnitude > MAX_PRICE_CENTS) return null;

  const result = magnitude === 0 ? 0 : sign * magnitude;
  return result;
}

export function formatCents(cents: Cents): string {
  const normalized = Object.is(cents, -0) ? 0 : cents;
  return euroFormatter.format(normalized / 100);
}

export function formatCentsForInput(cents: Cents): string {
  const negative = cents < 0;
  const abs = Math.abs(cents);
  const euros = Math.floor(abs / 100);
  const remainder = String(abs % 100).padStart(2, '0');
  return `${negative ? '-' : ''}${euros},${remainder}`;
}
