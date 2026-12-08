export function normalizeReferenceKey(raw: string): string {
  const withoutBraces = stripReferenceMarkerBraces(raw);
  const normalized = withoutBraces
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .replace(/_+/g, '_');
  return normalized.slice(0, 50);
}

export function stripReferenceMarkerBraces(value: string): string {
  return value.trim().replace(/^\{\{/, '').replace(/\}\}$/, '').trim();
}

export function formatReferenceMarker(key: string): string {
  const normalized = normalizeReferenceKey(key);
  return normalized ? `{{${normalized}}}` : '';
}
