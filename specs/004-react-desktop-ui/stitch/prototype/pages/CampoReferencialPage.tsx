import React, { useEffect, useState } from 'react';
import { Icon } from '../components/Icon';
import { useBrica } from '../context/BricaContext';
import type { ReferentialField } from '../types/brica';

function normalizeKey(raw: string): string {
  const clean = raw
    .trim()
    .replace(/^\{+|\}+$/g, '')
    .replace(/\s+/g, '_')
    .toUpperCase();
  return clean ? `{{${clean}}}` : '{{CLAVE}}';
}

export function CampoReferencialPage() {
  const { fields, route, saveField, navigate } = useBrica();
  const isNew = !route.id || route.id === 'nuevo';
  const existing = isNew ? undefined : fields.find((f) => f.id === route.id);

  const [keyVal, setKeyVal] = useState(existing?.key ?? '{{FECHA_INICIO}}');
  const [typeVal, setTypeVal] = useState<ReferentialField['type']>(existing?.type ?? 'Fecha');
  const [labelVal, setLabelVal] = useState(existing?.label ?? 'Fecha de inicio de obra');
  const [descVal, setDescVal] = useState(
    existing?.desc ?? 'Fecha prevista o real de acta de replanteo e inicio de la obra.'
  );
  const [savedBanner, setSavedBanner] = useState(false);

  useEffect(() => {
    if (isNew) {
      setKeyVal('');
      setTypeVal('Texto');
      setLabelVal('');
      setDescVal('');
    } else if (existing) {
      setKeyVal(existing.key);
      setTypeVal(existing.type);
      setLabelVal(existing.label);
      setDescVal(existing.desc);
    }
    setSavedBanner(false);
  }, [route.id, isNew, existing]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const normalized = normalizeKey(keyVal);
    setKeyVal(normalized);
    const nextField: ReferentialField = {
      id: existing ? existing.id : `f-${Date.now()}`,
      key: normalized,
      type: typeVal,
      label: labelVal.trim() || normalized,
      desc: descVal.trim(),
    };
    saveField(nextField);
    setSavedBanner(true);
  };

  return (
    <>
      <header className="bg-surface-card border-b border-border-subtle px-6 py-4 flex items-center justify-between gap-4">
        <div className="flex flex-col gap-1">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => navigate('/catalogo')}
              className="inline-flex items-center gap-1 font-label text-label-md text-primary hover:underline"
            >
              <Icon name="arrow_back" />
              <span>Volver al catálogo documental</span>
            </button>
          </div>
          <h1 className="font-headline text-headline-lg text-on-surface">
            Crear / Editar campo referencial
          </h1>
          <p className="font-body text-body-md text-on-surface-variant">
            Define la clave que se insertará en las plantillas y su formato de dato.
          </p>
        </div>
      </header>

      <main className="p-6">
        <form
          onSubmit={handleSubmit}
          className="max-w-3xl bg-surface-card border border-border-subtle rounded-lg p-6 flex flex-col gap-6"
        >
          {savedBanner && (
            <div className="rounded-lg px-4 py-3 bg-success-tint text-on-success-tint border border-border-subtle flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Icon name="check_circle" />
                <span className="font-body text-body-md">
                  Campo referencial guardado correctamente en el catálogo.
                </span>
              </div>
              <button
                type="button"
                onClick={() => navigate('/catalogo')}
                className="font-label text-label-md underline shrink-0"
              >
                Ver catálogo
              </button>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-md text-on-surface">
                Clave de referencia <span className="text-danger" aria-hidden="true">*</span>
              </span>
              <input
                type="text"
                required
                value={keyVal}
                onChange={(e) => setKeyVal(e.target.value)}
                placeholder="Ej. {{FECHA_INICIO}}"
                className="w-full px-3.5 py-2.5 rounded-md bg-surface border border-border-subtle font-mono text-mono-sm text-on-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              />
              <span className="font-label text-label-sm text-on-surface-variant">
                Se recomienda usar mayúsculas y guiones bajos entre llaves dobles.
              </span>
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-md text-on-surface">
                Tipo de dato <span className="text-danger" aria-hidden="true">*</span>
              </span>
              <select
                value={typeVal}
                onChange={(e) => setTypeVal(e.target.value as ReferentialField['type'])}
                className="w-full px-3.5 py-2.5 rounded-md bg-surface border border-border-subtle font-body text-body-md text-on-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                <option value="Texto">Texto</option>
                <option value="Fecha">Fecha</option>
                <option value="Importe (€)">Importe (€)</option>
                <option value="Número">Número</option>
                <option value="Correo">Correo</option>
              </select>
            </label>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-md text-on-surface">
                Etiqueta visible <span className="text-danger" aria-hidden="true">*</span>
              </span>
              <input
                type="text"
                required
                value={labelVal}
                onChange={(e) => setLabelVal(e.target.value)}
                placeholder="Ej. Fecha de inicio de obra"
                className="w-full px-3.5 py-2.5 rounded-md bg-surface border border-border-subtle font-body text-body-md text-on-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              />
            </label>
          </div>

          <label className="flex flex-col gap-1.5">
            <span className="font-label text-label-md text-on-surface">
              Descripción / Uso en plantillas
            </span>
            <textarea
              rows={3}
              value={descVal}
              onChange={(e) => setDescVal(e.target.value)}
              placeholder="Describe qué información rellena este campo al generar un documento..."
              className="w-full px-3.5 py-2.5 rounded-md bg-surface border border-border-subtle font-body text-body-md text-on-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            />
          </label>

          <div className="pt-4 border-t border-border-subtle flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={() => navigate('/catalogo')}
              className="inline-flex items-center px-4 py-2 rounded-md bg-surface-card hover:bg-surface-hover text-on-surface border border-border-subtle font-label text-label-md transition-colors duration-state-change"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-md bg-primary hover:bg-primary-hover text-on-primary font-label text-label-md transition-colors duration-state-change"
            >
              <Icon name="check" />
              <span>Guardar campo</span>
            </button>
          </div>
        </form>
      </main>
    </>
  );
}
