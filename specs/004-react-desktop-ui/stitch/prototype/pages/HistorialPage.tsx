import React, { useState } from 'react';
import { DocViewer } from '../components/DocViewer';
import { Icon } from '../components/Icon';
import { useBrica } from '../context/BricaContext';

export function HistorialPage() {
  const { history } = useBrica();

  const [expandedPkgId, setExpandedPkgId] = useState<string | null>(history[0]?.id ?? null);
  const [activePkgId, setActivePkgId] = useState<string | null>(history[0]?.id ?? null);
  const [activeTplId, setActiveTplId] = useState<string | null>(
    history[0]?.templates[0]?.id ?? null
  );
  const [activeVerId, setActiveVerId] = useState<string | null>(
    history[0]?.templates[0]?.versions[0]?.id ?? null
  );

  const activePkg = activePkgId ? history.find((p) => p.id === activePkgId) ?? null : null;
  const activeTpl =
    activePkg && activeTplId
      ? activePkg.templates.find((t) => t.id === activeTplId) ?? null
      : null;
  const activeVer =
    activeTpl && activeTpl.versions.length > 0
      ? activeTpl.versions.find((v) => v.id === activeVerId) ?? activeTpl.versions[0]
      : null;

  return (
    <div className="flex-1 min-w-0 flex flex-col lg:flex-row min-h-screen">
      {/* SIDEBAR EXCLUSIVA DE PAQUETES CONFIRMADOS */}
      <aside
        aria-label="Paquetes confirmados"
        className="w-full lg:w-[340px] shrink-0 bg-surface border-b lg:border-b-0 lg:border-r border-border-subtle flex flex-col"
      >
        <div className="px-4 py-3.5 bg-surface-card border-b border-border-subtle flex items-center justify-between gap-2">
          <div className="flex flex-col">
            <h1 className="font-headline text-title-md text-on-surface">Historial confirmado</h1>
            <span className="font-label text-label-sm text-on-surface-variant tabular-nums">
              {history.length}{' '}
              {history.length === 1 ? 'paquete confirmado' : 'paquetes confirmados'}
            </span>
          </div>
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-surface border border-border-subtle text-on-surface-variant font-label text-label-sm shrink-0">
            <Icon name="lock" className="text-body-md" />
            <span>Solo lectura</span>
          </span>
        </div>

        <div className="p-3 flex flex-col gap-2.5">
          {history.map((pkg) => {
            const isExpanded = pkg.id === expandedPkgId;
            const isActivePkg = pkg.id === activePkgId;
            const tplCountTxt = `${pkg.templates.length} ${
              pkg.templates.length === 1 ? 'plantilla' : 'plantillas'
            }`;

            return (
              <div
                key={pkg.id}
                className={`rounded-md border transition-colors duration-state-change bg-surface-card ${
                  isExpanded ? 'border-border-strong' : 'border-border-subtle'
                }`}
              >
                <div
                  onClick={() => setExpandedPkgId(isExpanded ? null : pkg.id)}
                  className="p-3 flex items-start justify-between gap-2 cursor-pointer hover:bg-surface-hover rounded-md transition-colors duration-state-change"
                >
                  <div className="flex items-start gap-2 min-w-0 flex-1">
                    <Icon
                      name={isExpanded ? 'expand_more' : 'chevron_right'}
                      className="text-title-md text-on-surface-variant shrink-0 mt-0.5"
                    />
                    <div className="flex flex-col gap-0.5 min-w-0">
                      <span className="font-body text-body-strong text-on-surface truncate">
                        {pkg.name}
                      </span>
                      <span className="font-label text-label-sm text-on-surface-variant truncate">
                        {pkg.expediente} · {tplCountTxt}
                      </span>
                      <span className="font-mono text-mono-sm text-on-surface-variant tabular-nums">
                        {pkg.confirmedAt}
                      </span>
                    </div>
                  </div>
                  <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-success-tint text-on-success-tint font-label text-label-sm shrink-0">
                    Confirmado
                  </span>
                </div>

                {isExpanded && (
                  <div className="border-t border-border-subtle bg-surface p-2 flex flex-col gap-1.5 rounded-b-md">
                    <div className="px-1.5 py-1 flex items-center justify-between gap-2">
                      <span className="font-label text-label-sm text-on-surface-variant">
                        Plantillas confirmadas
                      </span>
                    </div>

                    {pkg.templates.map((tpl) => {
                      const isTplSel = isActivePkg && tpl.id === activeTplId;
                      const verLabel = tpl.versions[0]?.name.split(' · ')[0] || 'v1.0';
                      return (
                        <button
                          key={tpl.id}
                          type="button"
                          onClick={() => {
                            if (isTplSel) {
                              setActivePkgId(null);
                              setActiveTplId(null);
                              setActiveVerId(null);
                            } else {
                              setActivePkgId(pkg.id);
                              setActiveTplId(tpl.id);
                              setActiveVerId(tpl.versions[0]?.id ?? null);
                            }
                          }}
                          className={`w-full text-left p-2.5 rounded border flex items-start justify-between gap-2 transition-colors duration-state-change ${
                            isTplSel
                              ? 'bg-accent-soft border-border-strong'
                              : 'bg-surface-card hover:bg-surface-hover border-border-subtle'
                          }`}
                        >
                          <div className="flex flex-col gap-1 min-w-0 flex-1">
                            <span
                              className={`font-body text-body-strong truncate ${
                                isTplSel ? 'text-on-accent-soft' : 'text-on-surface'
                              }`}
                            >
                              {tpl.name}
                            </span>
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-success-tint text-on-success-tint font-label text-label-sm shrink-0">
                                <span className="w-1.5 h-1.5 rounded-full bg-success" aria-hidden="true" />
                                Confirmada
                              </span>
                              <span
                                className={`font-mono text-mono-sm ${
                                  isTplSel ? 'text-on-accent-soft' : 'text-on-surface-variant'
                                }`}
                              >
                                {verLabel}
                              </span>
                              <span
                                className={`font-label text-label-sm ${
                                  isTplSel ? 'text-on-accent-soft' : 'text-on-surface-variant'
                                }`}
                              >
                                {tpl.confirmedAt}
                              </span>
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </aside>

      {/* PANEL DERECHO: HEADER INMUTABLE + CONTENIDO CONFIRMADO (SOLO LECTURA) */}
      <main className="flex-1 min-w-0 flex flex-col bg-surface">
        <header className="bg-surface-card border-b border-border-subtle px-6 py-3.5 flex flex-wrap items-center justify-between gap-4 shrink-0">
          <div className="flex flex-col gap-0.5 min-w-0">
            <div className="flex items-center gap-2 min-w-0">
              <span className="font-label text-label-sm text-on-surface-variant whitespace-nowrap truncate">
                {activePkg ? `${activePkg.name} · ${activePkg.expediente}` : 'Historial confirmado'}
              </span>
              {activeTpl && (
                <>
                  <span className="text-on-surface-variant" aria-hidden="true">
                    ·
                  </span>
                  <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-success-tint text-on-success-tint font-label text-label-sm shrink-0">
                    <span className="w-1.5 h-1.5 rounded-full bg-success shrink-0" aria-hidden="true" />
                    <span>Confirmada</span>
                  </span>
                </>
              )}
            </div>
            <h2 className="font-headline text-headline-md text-on-surface truncate">
              {activeTpl ? activeTpl.name : 'Sin plantilla seleccionada'}
            </h2>
          </div>

          {activeTpl && (
            <div className="flex items-center gap-2 shrink-0">
              <label htmlFor="hist-ver-select" className="sr-only">
                Versión confirmada
              </label>
              <select
                id="hist-ver-select"
                value={activeVer?.id ?? ''}
                onChange={(e) => setActiveVerId(e.target.value)}
                className="px-3 py-1.5 rounded-md bg-surface border border-border-subtle font-mono text-mono-sm text-on-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                {activeTpl.versions.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.name} ({v.date})
                  </option>
                ))}
              </select>
            </div>
          )}
        </header>

        <div className="flex-1 p-6">
          <article
            aria-label="Contenido del documento confirmado"
            className="max-w-3xl mx-auto bg-surface-card border border-border-subtle rounded-md px-10 py-9 flex flex-col gap-5"
          >
            {!activeTpl || !activeVer ? (
              <div className="py-16 flex flex-col items-center justify-center gap-2 text-center">
                <Icon name="description" className="text-headline-md text-on-surface-variant" />
                <p className="font-body text-body-strong text-on-surface">
                  Ningún elemento seleccionado
                </p>
                <p className="font-body text-body-md text-on-surface-variant">
                  Selecciona una plantilla confirmada del menú lateral para consultar su versión emitida.
                </p>
              </div>
            ) : (
              <DocViewer
                file={activeVer.file}
                date={activeVer.date}
                docTitle={activeVer.docTitle || activeTpl.name}
                docSubtitle={activeVer.docSubtitle}
                sections={activeVer.sections}
              />
            )}
          </article>
        </div>
      </main>
    </div>
  );
}
