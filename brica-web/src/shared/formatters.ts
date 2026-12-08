import { clientConfig } from '../config/clientConfig';

const MXN_FORMATTER = new Intl.NumberFormat('es-MX', {
  style: 'currency',
  currency: 'MXN',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export function formatCurrencyMxn(value: number | string | null | undefined): string {
  if (value === null || value === undefined || value === '') {
    return '—';
  }
  const num = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(num)) {
    return '—';
  }
  return MXN_FORMATTER.format(num);
}

export function suggestVatAmount(contractedAmount: number | string | null | undefined, rate = clientConfig.DEFAULT_VAT_RATE): number | null {
  if (contractedAmount === null || contractedAmount === undefined || contractedAmount === '') {
    return null;
  }
  const base = typeof contractedAmount === 'number' ? contractedAmount : Number(contractedAmount);
  if (!Number.isFinite(base) || base < 0) {
    return null;
  }
  return Math.round(base * rate * 100) / 100;
}

export function formatEffectiveVat(
  contractedAmount: number | string | null | undefined,
  taxAmount: number | string | null | undefined,
): string {
  if (taxAmount === null || taxAmount === undefined || taxAmount === '') {
    return '—';
  }
  const tax = typeof taxAmount === 'number' ? taxAmount : Number(taxAmount);
  if (!Number.isFinite(tax)) {
    return '—';
  }
  const formattedTax = formatCurrencyMxn(tax);
  const base = typeof contractedAmount === 'number' ? contractedAmount : Number(contractedAmount);
  if (Number.isFinite(base) && base > 0) {
    const pct = Math.round(((tax / base) * 100) * 100) / 100;
    return `${pct}% (${formattedTax})`;
  }
  return formattedTax;
}

export function formatDateMx(isoDate: string | null | undefined): string {
  if (!isoDate) {
    return '—';
  }
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(isoDate.trim());
  if (match) {
    return `${match[3]}/${match[2]}/${match[1]}`;
  }
  const parsed = new Date(isoDate);
  if (Number.isNaN(parsed.getTime())) {
    return '—';
  }
  const day = String(parsed.getDate()).padStart(2, '0');
  const month = String(parsed.getMonth() + 1).padStart(2, '0');
  const year = parsed.getFullYear();
  return `${day}/${month}/${year}`;
}

export function formatDateTimeMx(isoDateTime: string | null | undefined): string {
  if (!isoDateTime) {
    return '—';
  }
  const parsed = new Date(isoDateTime);
  if (Number.isNaN(parsed.getTime())) {
    return '—';
  }
  const day = String(parsed.getDate()).padStart(2, '0');
  const month = String(parsed.getMonth() + 1).padStart(2, '0');
  const year = parsed.getFullYear();
  const hours = String(parsed.getHours()).padStart(2, '0');
  const minutes = String(parsed.getMinutes()).padStart(2, '0');
  return `${day}/${month}/${year} · ${hours}:${minutes}`;
}

export function formatBytes(bytes: number | null | undefined): string {
  if (bytes === null || bytes === undefined || !Number.isFinite(bytes) || bytes < 0) {
    return '—';
  }
  if (bytes < 1024) {
    return `${bytes} B`;
  }
  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(1)} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}
