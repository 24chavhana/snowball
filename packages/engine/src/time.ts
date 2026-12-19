/**
 * Pure time, currency, and deterministic PRNG utilities.
 * Supports both "HH:mm" and "YYYY-MM-DDTHH:mm" inputs.
 */

export function parseTimeToMin(value?: string | null): number | null {
  if (!value) return null;
  const trimmed = value.trim();
  const isoMatch = trimmed.match(/T(\d{1,2}):(\d{2})/);
  if (isoMatch) {
    return parseInt(isoMatch[1], 10) * 60 + parseInt(isoMatch[2], 10);
  }
  const match = trimmed.match(/^(\d{1,2}):(\d{2})$/);
  if (!match) return null;
  const h = parseInt(match[1], 10);
  const m = parseInt(match[2], 10);
  if (h < 0 || h > 23 || m < 0 || m > 59) return null;
  return h * 60 + m;
}

export function formatMinToHHMM(totalMin: number): string {
  const normalized = ((Math.round(totalMin) % 1440) + 1440) % 1440;
  const h = Math.floor(normalized / 60);
  const m = normalized % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function formatMinTo12h(totalMin: number): string {
  const normalized = ((Math.round(totalMin) % 1440) + 1440) % 1440;
  const h24 = Math.floor(normalized / 60);
  const m = normalized % 60;
  const period = h24 >= 12 ? 'PM' : 'AM';
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:${String(m).padStart(2, '0')} ${period}`;
}

export function formatTimeStr12h(value?: string | null): string {
  const mins = parseTimeToMin(value);
  if (mins === null) return '—';
  return formatMinTo12h(mins);
}

export function formatDuration(mins: number): string {
  const abs = Math.max(0, Math.round(mins));
  const h = Math.floor(abs / 60);
  const m = abs % 60;
  if (h === 0) return `${m} min`;
  if (m === 0) return `${h}h`;
  return `${h}h ${m}m`;
}

export function formatDelayLabel(delayMin: number): string {
  if (delayMin <= 0) return 'On time';
  const h = Math.floor(delayMin / 60);
  const m = delayMin % 60;
  if (m === 0) return `${h} hour${h === 1 ? '' : 's'} late`;
  if (h === 0) return `${m} minutes late`;
  return `${h}h ${m}m late`;
}

export function formatCurrency(amount: number, currency = 'INR'): string {
  const rounded = Math.round(amount);
  try {
    if (currency === 'INR') {
      return `Rs ${new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 }).format(rounded)}`;
    }
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency,
      maximumFractionDigits: 0,
    }).format(rounded);
  } catch {
    return `${currency} ${rounded}`;
  }
}

export function formatCurrencySymbol(amount: number, currency = 'INR'): string {
  const rounded = Math.round(amount);
  try {
    return new Intl.NumberFormat(currency === 'INR' ? 'en-IN' : 'en-US', {
      style: 'currency',
      currency,
      maximumFractionDigits: 0,
    }).format(rounded);
  } catch {
    return `${currency} ${rounded}`;
  }
}

export function getCurrencyScale(currency = 'INR'): number {
  switch (currency) {
    case 'USD':
      return 1 / 84;
    case 'EUR':
      return 1 / 91;
    case 'GBP':
      return 1 / 106;
    case 'JPY':
      return 1.8;
    default:
      return 1;
  }
}

/** Deterministic mulberry32 PRNG */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function getTodayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}
