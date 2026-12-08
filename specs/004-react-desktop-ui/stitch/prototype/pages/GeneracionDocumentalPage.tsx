import React, { useEffect, useMemo, useState } from 'react';
import { Icon } from '../components/Icon';
import { useBrica } from '../context/BricaContext';
import type { GenerationValidationError, HistoryEntry } from '../types/brica';

const PACKAGE_ERRORS: Record<string, GenerationValidationError[]> = {
  'pkg-1': [
    {
      severity: 'Error crítico',
      isDanger: true,
      file: 'Pliego_Tecnico_v1_4.docx',
      title: 'Falta la fecha de inicio de obra en el pliego',
      desc: 'La variable {{fecha_inicio}} no tiene valor asignado en el expediente actual y aparecerá vacía al compilar.',
      hint: 'Sección: Cláusula 3.2 · Plazos',
    },
    {
      severity: 'Error crítico',
      isDanger: true,
      file: 'Mediciones_Base_v2.xlsx',
      title: 'Importe de presupuesto sin IVA confirmado',
      desc: 'La celda Resumen!D14 requiere validar el tipo impositivo aplicable antes de emitir el documento definitivo.',
      hint: 'Hoja: Resumen · Celda D14',
    },
    {
      severity: 'Advertencia',
      isDanger: false,
      file: 'Caratula_Oficial.docx',
      title: 'Código postal del cliente incompleto',
      desc: 'El campo {{cp_cliente}} está vacío en la ficha del Ayuntamiento de Valdepeñas; se omitirá en la portada.',
      hint: 'Encabezado de carátula',
    },
    {
      severity: 'Advertencia',
      isDanger: false,
      file: 'Pliego_Tecnico_v1_4.docx',
      title: 'Firmante técnico secundario sin teléfono',
      desc: 'El contacto auxiliar no tiene teléfono registrado; solo se imprimirá su correo institucional.',
      hint: 'Anexo I · Dirección facultativa',
    },
  ],
  'pkg-2': [],
  'pkg-3': [
    {
      severity: 'Advertencia',
      isDanger: false,
      file: 'Acta_Recepcion_v1_2.docx',
      title: 'Falta la fecha de recepción provisional',
      desc: 'El campo {{fecha_recepcion_prov}} no figura en el expediente; puedes completarlo antes de emitir el acta.',
      hint: 'Sección: Antecedentes de cierre',
    },
  ],
};

export function GeneracionDocumentalPage() {
  const {
    obras,
    packages,
    route,
    navigate,
    addHistoryEntry,
    setPreviewSelection,
    previewSelection,
  } = useBrica();

  const currentObra =
    (route.id ? obras.find((o) => o.id === route.id) : undefined) ?? obras[0];

  const [selectedPkgId, setSelectedPkgId] = useState<string>(
    currentObra?.selectedPackageId ?? previewSelection.packageKey ?? packages[0]?.id ?? 'pkg-1'
  );

  const activePkg = useMemo(
    () => packages.find((p) => p.id === selectedPkgId) ?? packages[0],
    [packages, selectedPkgId]
  );

  const packageTemplates = useMemo(() => {
    if (!activePkg) return [];
    if (activePkg.id === 'pkg-1') {
      return [
        {
          id: 'gt-1',
          nombre: 'Cuadro de mediciones base',
          version: 'Versión v2.0',
          archivo: 'Mediciones_Base_v2.xlsx',
          vigente: true,
        },
        {
          id: 'gt-2',
          nombre: 'Pliego de condiciones técnicas',
          version: 'Versión v1.4',
          archivo: 'Pliego_Tecnico_v1_4.docx',
          vigente: true,
        },
        {
          id: 'gt-3',
          nombre: 'Carátula oficial del expediente',
          version: 'Versión v1.1',
          archivo: 'Caratula_Oficial.docx',
          vigente: true,
        },
      ];
    }
    if (activePkg.id === 'pkg-2') {
      return [
        {
          id: 'gt-4',
          nombre: 'Relación valorada mensual',
          version: 'Versión v3.1',
          archivo: 'Relacion_Valorada_v3_1.xlsx',
          vigente: true,
        },
        {
          id: 'gt-5',
          nombre: 'Acta de certificación de obra',
          version: 'Versión v2.0',
          archivo: 'Acta_Certificacion_v2.docx',
          vigente: true,
        },
      ];
    }
    if (activePkg.id === 'pkg-3') {
      return [
        {
          id: 'gt-6',
          nombre: 'Acta de recepción definitiva',
          version: 'Versión v1.2',
          archivo: 'Acta_Recepcion_v1_2.docx',
          vigente: true,
        },
      ];
    }
    return activePkg.templates.map((t) => ({
      id: t.id,
      nombre: t.name,
      version: t.versions[0]?.name.split(' · ')[0] || 'Versión v1.0',
      archivo: t.versions[0]?.file || `${t.name.replace(/\s+/g, '_')}.docx`,
      vigente: t.vigente,
    }));
  }, [activePkg]);

  const [selectedTplIds, setSelectedTplIds] = useState<string[]>(() =>
    packageTemplates.map((t) => t.id)
  );
  const [currentErrIdx, setCurrentErrIdx] = useState(0);
  const [banner, setBanner] = useState<{
    type: 'success' | 'warning' | 'danger';
    icon: string;
    text: string;
    showHistoryLink?: boolean;
  } | null>(null);

  useEffect(() => {
    setSelectedTplIds(packageTemplates.map((t) => t.id));
    setCurrentErrIdx(0);
  }, [selectedPkgId, packageTemplates]);

  const activeErrors = PACKAGE_ERRORS[activePkg?.id ?? ''] ?? [];
  const currentError =
    activeErrors.length > 0
      ? activeErrors[(currentErrIdx + activeErrors.length) % activeErrors.length]
      : null;

  const toggleTpl = (id: string) => {
    setSelectedTplIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleOpenPreview = () => {
    const chosenNames = packageTemplates
      .filter((t) => selectedTplIds.includes(t.id))
      .map((t) => t.nombre);

    setPreviewSelection({
      obraId: currentObra?.id ?? 'EXP-2026-041',
      packageKey: activePkg?.id ?? 'pkg-1',
      selectedTemplateNames: chosenNames,
    });
    navigate('/obra-previsualizacion', { id: currentObra?.id });
  };

  const handleConfirmGeneration = () => {
    const selectedTpls = packageTemplates.filter((t) => selectedTplIds.includes(t.id));
    if (selectedTpls.length === 0) {
      setBanner({
        type: 'warning',
        icon: 'info',
        text: 'Selecciona al menos una plantilla antes de confirmar la generación.',
      });
      return;
    }

    const newEntry: HistoryEntry = {
      id: `hist-${Date.now()}`,
      name: activePkg?.name ?? 'Paquete documental',
      obra: currentObra?.name ?? 'Centro Cultural La Confianza',
      expediente: currentObra?.code ?? 'EXP-2026-041',
      confirmedAt: '04/12/2026 · 21:10',
      templates: selectedTpls.map((t) => ({
        id: `htpl-${t.id}-${Date.now()}`,
        name: t.nombre,
        confirmedAt: '04/12/2026',
        versions: [
          {
            id: `hv-${t.id}-${Date.now()}`,
            name: `${t.version.replace('Versión ', '')} · Confirmada`,
            file: t.archivo,
            date: '04/12/2026 · 21:10',
            docTitle: `${t.nombre.toUpperCase()} — EMISIÓN CONFIRMADA`,
            docSubtitle: `${currentObra?.name ?? 'Obra'} · ${currentObra?.clientName ?? 'Cliente'} (${
              currentObra?.code ?? 'EXP-2026-041'
            })`,
            sections: [
              {
                heading: '1. Datos del expediente emitido',
                paragraphs: [
                  `Documento generado y archivado para el expediente ${
                    currentObra?.code ?? 'EXP-2026-041'
                  } (${currentObra?.location ?? ''}).`,
                ],
              },
            ],
          },
        ],
      })),
    };

    addHistoryEntry(newEntry);
    setBanner({
      type: 'success',
      icon: 'check_circle',
      text: 'Generación confirmada: los documentos seleccionados se han compilado en el expediente.',
      showHistoryLink: true,
    });
  };

  return (
    <>
      <header className="bg-surface-card border-b border-border-subtle px-6 py-4 flex items-center justify-between gap-4">
        <div className="flex flex-col gap-1">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => navigate('/obra-registro', { id: currentObra?.id })}
              className="inline-flex items-center gap-1 font-label text-label-md text-primary hover:underline"
            >
              <Icon name="arrow_back" />
              <span>Volver al registro</span>
            </button>
            <span className="text-border-strong" aria-hidden="true">
              |
            </span>
            <span className="font-mono text-mono-md text-on-surface-variant">
              {currentObra?.code ?? 'EXP-2026-041'}
            </span>
          </div>
          <h1 className="font-headline text-headline-lg text-on-surface">
            Generación documental
          </h1>
          <p className="font-body text-body-md text-on-surface-variant">
            {currentObra?.name ?? 'Centro Cultural La Confianza'} ·{' '}
            {currentObra?.clientName ?? 'Ayuntamiento de Valdepeñas'}
          </p>
        </div>
      </header>

      <main className="p-6 flex flex-col gap-5">
        {/* Banner de estado de acciones */}
        {banner && (
          <div
            role="status"
            className={`rounded-lg px-4 py-3 flex items-center gap-2.5 border border-border-subtle ${
              banner.type === 'success'
                ? 'bg-success-tint text-on-success-tint'
                : banner.type === 'warning'
                ? 'bg-warning-tint text-on-warning-tint'
                : 'bg-danger-tint text-on-danger-tint'
            }`}
          >
            <Icon name={banner.icon} className="text-title-md shrink-0" />
            <span className="font-body text-body-md">
              {banner.text}
              {banner.showHistoryLink && (
                <button
                  type="button"
                  onClick={() => navigate('/historial')}
                  className="underline font-label ml-2"
                >
                  Ver en historial
                </button>
              )}
            </span>
          </div>
        )}

        {/* Bloque superior ancho completo: Paquete y Plantillas identificadas */}
        <section
          aria-label="Paquete y plantillas identificadas"
          className="bg-surface-card border border-border-subtle rounded-lg p-5 flex flex-col gap-4"
        >
          <div className="pb-3 border-b border-border-subtle flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-md bg-accent-soft text-on-accent-soft flex items-center justify-center shrink-0">
                <Icon name="inventory_2" />
              </div>
              <div className="flex flex-col gap-0.5">
                <div className="flex items-center gap-2.5 flex-wrap">
                  <h2 className="font-headline text-title-md text-on-surface">
                    Paquete: {activePkg?.name ?? 'Licitación Obra Pública'}
                  </h2>
                  <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-accent-soft text-on-accent-soft font-label text-label-sm tabular-nums">
                    {packageTemplates.length}{' '}
                    {packageTemplates.length === 1
                      ? 'plantilla identificada'
                      : 'plantillas identificadas'}
                  </span>
                  <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-surface border border-border-subtle font-label text-label-sm text-on-surface-variant tabular-nums">
                    {selectedTplIds.length}{' '}
                    {selectedTplIds.length === 1 ? 'seleccionada' : 'seleccionadas'}
                  </span>
                </div>
                <p className="font-body text-body-md text-on-surface-variant">
                  Selecciona las plantillas y versiones que se incluirán en la generación documental.
                </p>
              </div>
            </div>

            <label className="flex items-center gap-2.5 bg-surface border border-border-strong rounded-md px-3 py-1.5 shrink-0">
              <Icon name="swap_horiz" className="text-title-md text-primary" />
              <span className="font-label text-label-sm text-on-surface-variant">
                Cambiar paquete:
              </span>
              <select
                value={selectedPkgId}
                onChange={(e) => setSelectedPkgId(e.target.value)}
                className="bg-transparent border-0 py-0.5 pr-7 pl-1 font-label text-label-md text-on-surface focus:ring-0 focus:outline-none"
              >
                {packages.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {packageTemplates.map((tpl) => {
              const checked = selectedTplIds.includes(tpl.id);
              return (
                <label
                  key={tpl.id}
                  className={`p-4 rounded-md border flex flex-col justify-between gap-3 cursor-pointer transition-colors duration-state-change ${
                    checked
                      ? 'bg-accent-soft border-border-strong'
                      : 'bg-surface-card hover:bg-surface-hover border-border-subtle'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-start gap-2.5 min-w-0">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleTpl(tpl.id)}
                        className="mt-0.5 w-4 h-4 rounded border-border-strong text-primary focus:ring-2 focus:ring-primary"
                      />
                      <span
                        className={`font-body text-body-strong ${
                          checked ? 'text-on-accent-soft' : 'text-on-surface'
                        }`}
                      >
                        {tpl.nombre}
                      </span>
                    </div>
                    <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-success-tint text-on-success-tint font-label text-label-sm shrink-0">
                      Vigente
                    </span>
                  </div>
                  <div className="pt-2 border-t border-border-subtle flex items-center justify-between gap-2">
                    <span
                      className={`font-mono text-mono-sm ${
                        checked ? 'text-on-accent-soft' : 'text-on-surface-variant'
                      }`}
                    >
                      {tpl.version}
                    </span>
                    <span
                      className={`font-label text-label-sm truncate ${
                        checked ? 'text-on-accent-soft' : 'text-on-surface-variant'
                      }`}
                    >
                      {tpl.archivo}
                    </span>
                  </div>
                </label>
              );
            })}
          </div>

          {selectedTplIds.length === 0 && (
            <div className="rounded-md border border-border-subtle bg-surface px-4 py-3 flex items-center gap-2.5">
              <Icon name="info" className="text-title-md text-on-surface-variant shrink-0" />
              <span className="font-body text-body-md text-on-surface-variant">
                Ninguna plantilla seleccionada. Selecciona al menos un elemento para previsualizar o generar documentos.
              </span>
            </div>
          )}
        </section>

        {/* Bloque de errores a ancho completo */}
        <section
          aria-label="Errores y advertencias"
          className="bg-surface-card border border-border-subtle rounded-lg p-5 flex flex-col gap-4"
        >
          <div className="pb-3 border-b border-border-subtle flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Icon
                name={activeErrors.length === 0 ? 'check_circle' : 'error_outline'}
                className={`text-title-md ${
                  activeErrors.length === 0 ? 'text-success' : 'text-danger'
                }`}
              />
              <h2 className="font-headline text-title-md text-on-surface">
                {activeErrors.length === 0
                  ? 'Validación del paquete'
                  : 'Errores detectados'}
              </h2>
            </div>

            {activeErrors.length > 0 && (
              <div className="inline-flex items-center gap-1.5">
                <button
                  type="button"
                  aria-label="Error anterior"
                  onClick={() =>
                    setCurrentErrIdx(
                      (prev) => (prev - 1 + activeErrors.length) % activeErrors.length
                    )
                  }
                  className="w-7 h-7 rounded border border-border-subtle bg-surface hover:bg-surface-hover flex items-center justify-center text-on-surface transition-colors duration-state-change"
                >
                  <Icon name="chevron_left" />
                </button>
                <span className="font-mono text-mono-sm text-on-surface px-2.5 tabular-nums">
                  Error {(currentErrIdx % activeErrors.length) + 1} de {activeErrors.length}
                </span>
                <button
                  type="button"
                  aria-label="Siguiente error"
                  onClick={() =>
                    setCurrentErrIdx((prev) => (prev + 1) % activeErrors.length)
                  }
                  className="w-7 h-7 rounded border border-border-subtle bg-surface hover:bg-surface-hover flex items-center justify-center text-on-surface transition-colors duration-state-change"
                >
                  <Icon name="chevron_right" />
                </button>
              </div>
            )}
          </div>

          {activeErrors.length === 0 ? (
            <div className="rounded-lg border border-border-subtle bg-surface p-5 flex items-center gap-3">
              <Icon name="check_circle" className="text-title-md text-success shrink-0" />
              <div className="flex flex-col gap-0.5">
                <span className="font-body text-body-strong text-on-surface">
                  Sin conflictos detectados en este paquete
                </span>
                <span className="font-body text-body-md text-on-surface-variant">
                  Todas las plantillas y variables de este paquete están validadas y listas para generar.
                </span>
              </div>
            </div>
          ) : (
            currentError && (
              <div className="rounded-lg border border-border-subtle bg-surface p-5 flex flex-col gap-4">
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full font-label text-label-sm ${
                      currentError.isDanger
                        ? 'bg-danger-tint text-on-danger-tint'
                        : 'bg-warning-tint text-on-warning-tint'
                    }`}
                  >
                    <span
                      className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                        currentError.isDanger ? 'bg-danger' : 'bg-warning'
                      }`}
                      aria-hidden="true"
                    />
                    <span>{currentError.severity}</span>
                  </span>
                  <span className="font-mono text-mono-sm text-on-surface-variant">
                    {currentError.file}
                  </span>
                </div>

                <div className="flex flex-col gap-1">
                  <h3 className="font-body text-body-strong text-on-surface">
                    {currentError.title}
                  </h3>
                  <p className="font-body text-body-md text-on-surface-variant">
                    {currentError.desc}
                  </p>
                </div>

                <div className="pt-3 border-t border-border-subtle flex items-center justify-between gap-3">
                  <span className="font-label text-label-sm text-on-surface-variant">
                    {currentError.hint}
                  </span>
                  <button
                    type="button"
                    onClick={() => navigate('/obra-registro', { id: currentObra?.id })}
                    className="inline-flex items-center gap-1 font-label text-label-sm text-primary hover:underline shrink-0"
                  >
                    <span>Completar en registro</span>
                    <Icon name="arrow_forward" className="text-body-md" />
                  </button>
                </div>
              </div>
            )
          )}
        </section>

        {/* Barra inferior de acciones requeridas */}
        <div className="bg-surface-card border border-border-subtle rounded-lg px-5 py-4 flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() =>
              setBanner({
                type: 'danger',
                icon: 'cancel',
                text: 'Generación cancelada. No se han emitido documentos.',
              })
            }
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-surface-card hover:bg-danger-tint text-danger border border-border-subtle font-label text-label-md transition-colors duration-state-change whitespace-nowrap"
          >
            <Icon name="close" />
            <span>Cancelar generación</span>
          </button>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={handleOpenPreview}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-surface-card hover:bg-surface-hover text-on-surface border border-border-subtle font-label text-label-md transition-colors duration-state-change whitespace-nowrap"
            >
              <Icon name="visibility" />
              <span>Previsualizar documentos</span>
            </button>

            <button
              type="button"
              onClick={() =>
                setBanner({
                  type: 'warning',
                  icon: 'save',
                  text: 'Borrador guardado con la selección actual de plantillas.',
                })
              }
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-surface-card hover:bg-surface-hover text-on-surface border border-border-strong font-label text-label-md transition-colors duration-state-change whitespace-nowrap"
            >
              <Icon name="save" />
              <span>Guardar borrador</span>
            </button>

            <button
              type="button"
              onClick={handleConfirmGeneration}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-md bg-primary hover:bg-primary-hover text-on-primary font-label text-label-md transition-colors duration-state-change whitespace-nowrap"
            >
              <Icon name="check_circle" />
              <span>Confirmar generación</span>
            </button>
          </div>
        </div>
      </main>
    </>
  );
}
