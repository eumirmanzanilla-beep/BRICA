import { describe, expect, it } from 'vitest';
import { formatBytes, formatCurrencyMxn, formatDateMx, formatEffectiveVat, suggestVatAmount } from '../shared/formatters';
import { formatReferenceMarker, normalizeReferenceKey, stripReferenceMarkerBraces } from '../shared/referenceKey';

describe('shared formatters and reference key utilities', () => {
  it('formats MXN currency, 16% VAT suggestion, effective VAT percentage, dates and byte sizes', () => {
    expect(formatCurrencyMxn(485000)).toBe('$485,000.00');
    expect(suggestVatAmount(485000)).toBe(77600);
    expect(formatEffectiveVat(485000, 77600)).toBe('16% ($77,600.00)');
    expect(formatEffectiveVat(0, 5000)).toBe('$5,000.00');
    expect(formatDateMx('2026-12-08')).toBe('08/12/2026');
    expect(formatBytes(1024 * 1024)).toBe('1.00 MB');
  });

  it('normalizes reference keys and formats {{CLAVE}} markers', () => {
    expect(normalizeReferenceKey('{{Folio Área #2}}')).toBe('FOLIO_AREA_2');
    expect(stripReferenceMarkerBraces('  {{OBRA_NOMBRE}}  ')).toBe('OBRA_NOMBRE');
    expect(formatReferenceMarker('nombre residente')).toBe('{{NOMBRE_RESIDENTE}}');
    expect(formatReferenceMarker('   ')).toBe('');
  });
});
