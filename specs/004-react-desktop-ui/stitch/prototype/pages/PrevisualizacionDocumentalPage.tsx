import React, { useMemo, useRef, useState } from 'react';
import { Icon } from '../components/Icon';
import { useBrica } from '../context/BricaContext';

export function PrevisualizacionDocumentalPage() {
  const { obras, clients, packages, previewSelection, route, navigate } = useBrica();
  const trackRef = useRef<HTMLDivElement>(null);

  const currentObra =
    (route.id ? obras.find((o) => o.id === route.id) : undefined) ??
    obras.find((o) => o.id === previewSelection.obraId) ??
    obras[0];

  const currentClient = clients.find(
    (c) => c.id === currentObra?.clientId || c.name === currentObra?.clientName
  );
  const currentPkg =
    packages.find((p) => p.id === previewSelection.packageKey) ??
    packages.find((p) => p.id === currentObra?.selectedPackageId) ??
    packages[0];

  const docs = useMemo(() => {
    const baseDocs = [
      {
        tabLabel: '1. Mediciones_Base_v2.xlsx',
        title: 'Cuadro de mediciones base',
        meta: 'Mediciones_Base_v2.xlsx · Versión v2.0',
        content: (
          <>
            <div className="pb-5 border-b border-border-subtle flex flex-wrap items-center justify-between gap-4">
              <div>
                <div className="font-headline text-headline-md text-on-surface">
                  RESUMEN DE MEDICIONES Y PRESUPUESTO
                </div>
                <div className="font-body text-body-md text-on-surface-variant mt-1">
                  Obra: {currentObra?.name ?? 'Centro Cultural La Confianza'} · Cliente:{' '}
                  {currentObra?.clientName ?? 'Ayuntamiento de Valdepeñas'}
                </div>
              </div>
              <span className="font-mono text-mono-md text-on-surface-variant">
                {currentObra?.code ?? 'EXP-2026-041'}
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left border border-border-subtle">
                <thead>
                  <tr className="bg-surface border-b border-border-subtle">
                    <th className="px-4 py-3 font-label text-label-md text-on-surface-variant">
                      Capítulo
                    </th>
                    <th className="px-4 py-3 font-label text-label-md text-on-surface-variant">
                      Descripción
                    </th>
                    <th className="px-4 py-3 font-label text-label-md text-on-surface-variant text-right">
                      Importe
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-subtle tabular-nums">
                  <tr>
                    <td className="px-4 py-3 font-mono text-mono-md">01</td>
                    <td className="px-4 py-3 font-body text-body-md">
                      Actuaciones previas y demoliciones
                    </td>
                    <td className="px-4 py-3 font-mono text-mono-md text-right">28.450,00 €</td>
                  </tr>
                  <tr>
                    <td className="px-4 py-3 font-mono text-mono-md">02</td>
                    <td className="px-4 py-3 font-body text-body-md">
                      Estructura y cimentación
                    </td>
                    <td className="px-4 py-3 font-mono text-mono-md text-right">142.800,00 €</td>
                  </tr>
                  <tr>
                    <td className="px-4 py-3 font-mono text-mono-md">03</td>
                    <td className="px-4 py-3 font-body text-body-md">
                      Instalaciones y climatización
                    </td>
                    <td className="px-4 py-3 font-mono text-mono-md text-right">89.120,00 €</td>
                  </tr>
                  <tr>
                    <td className="px-4 py-3 font-mono text-mono-md">04</td>
                    <td className="px-4 py-3 font-body text-body-md">
                      Acabados interiores y carpintería
                    </td>
                    <td className="px-4 py-3 font-mono text-mono-md text-right">64.200,00 €</td>
                  </tr>
                  <tr className="bg-surface">
                    <td colSpan={2} className="px-4 py-3 font-body text-body-strong text-on-surface">
                      Total Ejecución Material
                    </td>
                    <td className="px-4 py-3 font-mono text-mono-md text-on-surface text-right">
                      324.570,00 €
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </>
        ),
      },
      {
        tabLabel: '2. Pliego_Tecnico_v1_4.docx',
        title: 'Pliego de condiciones técnicas',
        meta: 'Pliego_Tecnico_v1_4.docx · Versión v1.4',
        content: (
          <>
            <div className="pb-5 border-b border-border-subtle">
              <div className="font-headline text-headline-md text-on-surface">
                PLIEGO DE CONDICIONES TÉCNICAS PARTICULARES
              </div>
              <div className="font-body text-body-md text-on-surface-variant mt-1">
                Expediente {currentObra?.code ?? 'EXP-2026-041'} ·{' '}
                {currentObra?.location ?? 'Valdepeñas, Ciudad Real'}
              </div>
            </div>
            <div className="flex flex-col gap-4 font-body text-body-md text-on-surface leading-relaxed">
              <p>
                <strong>Cláusula 1. Objeto del pliego.</strong> El presente documento define las
                prescripciones técnicas que han de regir la ejecución de la obra{' '}
                <em>{currentObra?.name ?? 'Centro Cultural La Confianza'}</em> promovida por{' '}
                {currentObra?.clientName ?? 'el Ayuntamiento de Valdepeñas'}.
              </p>
              <p>
                <strong>Cláusula 2. Normativa aplicable.</strong> Todas las unidades de obra se
                ajustarán al Código Técnico de la Edificación (CTE) y a las instrucciones vigentes
                en materia de seguridad estructural y eficiencia energética.
              </p>
              <p>
                <strong>Cláusula 3. Plazos de ejecución.</strong> Fecha prevista de inicio:{' '}
                <span className="px-1.5 py-0.5 rounded bg-danger-tint text-on-danger-tint font-mono text-mono-sm">
                  {currentObra?.startDate ? currentObra.startDate : '{{fecha_inicio}}'}
                </span>
                . Plazo total estimado: 14 meses.
              </p>
            </div>
          </>
        ),
      },
      {
        tabLabel: '3. Caratula_Oficial.docx',
        title: 'Carátula oficial del expediente',
        meta: 'Caratula_Oficial.docx · Versión v1.1',
        content: (
          <div className="p-8 border border-border-subtle rounded-md bg-surface flex flex-col gap-5">
            <div className="font-label text-label-sm text-on-surface-variant">
              EXPEDIENTE TÉCNICO OFICIAL
            </div>
            <div className="font-headline text-headline-lg text-on-surface">
              {currentObra?.name ?? 'Centro Cultural La Confianza'}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 pt-4 border-t border-border-subtle">
              <div>
                <div className="font-label text-label-sm text-on-surface-variant">
                  Promotor / Cliente
                </div>
                <div className="font-body text-body-strong text-on-surface">
                  {currentObra?.clientName ?? 'Ayuntamiento de Valdepeñas'}
                </div>
              </div>
              <div>
                <div className="font-label text-label-sm text-on-surface-variant">
                  Representante legal
                </div>
                <div className="font-body text-body-md text-on-surface">
                  {currentClient?.representative ?? 'Carlos Morales Navarro'}
                </div>
              </div>
              <div>
                <div className="font-label text-label-sm text-on-surface-variant">
                  Emplazamiento
                </div>
                <div className="font-body text-body-md text-on-surface">
                  {currentObra?.location ?? 'Valdepeñas, Ciudad Real (C/ Real, 42)'}
                </div>
              </div>
              <div>
                <div className="font-label text-label-sm text-on-surface-variant">
                  Código de expediente
                </div>
                <div className="font-mono text-mono-md text-on-surface">
                  {currentObra?.code ?? 'EXP-2026-041'}
                </div>
              </div>
            </div>
          </div>
        ),
      },
    ];
    return baseDocs;
  }, [currentObra, currentClient]);

  const [currentIdx, setCurrentIdx] = useState<number | null>(0);

  const activeDoc = currentIdx !== null ? docs[currentIdx] : null;

  const scrollTrack = (delta: number) => {
    trackRef.current?.scrollBy({ left: delta, behavior: 'smooth' });
  };

  return (
    <>
      <header className="bg-surface-card border-b border-border-subtle px-6 py-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-col gap-1">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => navigate('/obra-generacion', { id: currentObra?.id })}
              className="inline-flex items-center gap-1 font-label text-label-md text-primary hover:underline"
            >
              <Icon name="arrow_back" />
              <span>Volver a generación</span>
            </button>
            <span className="text-border-strong" aria-hidden="true">
              |
            </span>
            <span className="font-mono text-mono-md text-on-surface-variant">
              {currentObra?.code ?? 'EXP-2026-041'}
            </span>
          </div>
          <h1 className="font-headline text-headline-lg text-on-surface">
            Previsualización documental
          </h1>
          <p className="font-body text-body-md text-on-surface-variant">
            {currentObra?.name ?? 'Centro Cultural La Confianza'} · Paquete:{' '}
            {currentPkg?.name ?? 'Licitación Obra Pública'}
          </p>
        </div>

        <button
          type="button"
          onClick={() => navigate('/obra-generacion', { id: currentObra?.id })}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-md bg-primary hover:bg-primary-hover text-on-primary font-label text-label-md transition-colors duration-state-change shrink-0 whitespace-nowrap"
        >
          <Icon name="check_circle" />
          <span>Listo para generar</span>
        </button>
      </header>

      {/* Carrusel horizontal de botones de documentos */}
      <div className="bg-surface-card border-b border-border-subtle px-6 py-3 flex items-center gap-2">
        <button
          type="button"
          onClick={() => scrollTrack(-240)}
          aria-label="Desplazar documentos a la izquierda"
          className="w-8 h-8 rounded border border-border-subtle bg-surface hover:bg-surface-hover flex items-center justify-center text-on-surface-variant hover:text-on-surface shrink-0 transition-colors duration-state-change"
        >
          <Icon name="chevron_left" />
        </button>

        <div
          ref={trackRef}
          className="flex-1 min-w-0 overflow-x-auto scroll-smooth flex items-center gap-2"
          role="tablist"
          aria-label="Documentos seleccionados"
        >
          {docs.map((doc, idx) => {
            const isSelected = currentIdx === idx;
            return (
              <button
                key={doc.tabLabel}
                type="button"
                role="tab"
                aria-selected={isSelected}
                onClick={() => setCurrentIdx(isSelected ? null : idx)}
                className={`shrink-0 whitespace-nowrap px-3.5 py-1.5 rounded-md border font-label text-label-md transition-colors duration-state-change ${
                  isSelected
                    ? 'bg-accent-soft border-border-strong text-on-accent-soft'
                    : 'bg-surface hover:bg-surface-hover border-border-subtle text-on-surface-variant'
                }`}
              >
                {doc.tabLabel}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => scrollTrack(240)}
          aria-label="Desplazar documentos a la derecha"
          className="w-8 h-8 rounded border border-border-subtle bg-surface hover:bg-surface-hover flex items-center justify-center text-on-surface-variant hover:text-on-surface shrink-0 transition-colors duration-state-change"
        >
          <Icon name="chevron_right" />
        </button>
      </div>

      {/* Visor amplio del documento activo */}
      <main className="p-6 flex-1 flex flex-col">
        <div className="w-full flex-1 bg-surface-card border border-border-subtle rounded-lg overflow-hidden flex flex-col">
          {/* Cabecera inmutable del documento */}
          <div className="px-6 py-4 bg-surface border-b border-border-subtle flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <Icon name="description" className="text-title-md text-primary shrink-0" />
              <div className="flex flex-col min-w-0">
                <span className="font-headline text-title-md text-on-surface truncate">
                  {activeDoc ? activeDoc.title : 'Sin documento seleccionado'}
                </span>
                <span className="font-mono text-mono-sm text-on-surface-variant">
                  {activeDoc
                    ? activeDoc.meta
                    : 'Selecciona un documento de la barra superior para previsualizarlo'}
                </span>
              </div>
            </div>
            {activeDoc && (
              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-success-tint text-on-success-tint font-label text-label-sm shrink-0">
                Vigente
              </span>
            )}
          </div>

          <div className="flex-1 min-h-[540px] p-10 bg-surface-card flex flex-col gap-6">
            {activeDoc ? (
              activeDoc.content
            ) : (
              <div className="flex-1 flex flex-col items-center justify-center gap-2 py-16 text-center">
                <Icon name="description" className="text-headline-lg text-on-surface-variant" />
                <p className="font-body text-body-strong text-on-surface">
                  Ningún documento seleccionado
                </p>
                <p className="font-body text-body-md text-on-surface-variant">
                  Selecciona un elemento en la barra superior para cargar su previsualización.
                </p>
              </div>
            )}
          </div>
        </div>
      </main>
    </>
  );
}
