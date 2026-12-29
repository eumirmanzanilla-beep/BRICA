import React, { useMemo, useState } from 'react';
import { DocViewer } from '../components/DocViewer';
import { Icon } from '../components/Icon';
import { useBrica } from '../context/BricaContext';
import type { DocPackage, DocTemplate, TemplateVersion } from '../types/brica';

export function PaquetesPage() {
  const { packages, setPackages, clients, linkClientToPackage, unlinkClientFromPackage } =
    useBrica();

  const [expandedPkgId, setExpandedPkgId] = useState<string | null>(packages[0]?.id ?? 'pkg-1');
  const [activePkgId, setActivePkgId] = useState<string | null>(packages[0]?.id ?? 'pkg-1');
  const [activeTplId, setActiveTplId] = useState<string | null>(
    packages[0]?.templates[0]?.id ?? 'tpl-1'
  );
  const [activeVerId, setActiveVerId] = useState<string | null>(
    packages[0]?.templates[0]?.versions[0]?.id ?? 'v1'
  );

  // Package create/edit form state
  const [pkgFormOpen, setPkgFormOpen] = useState(false);
  const [editingPkgId, setEditingPkgId] = useState<string | null>(null);
  const [pkgNameInput, setPkgNameInput] = useState('');

  // Template inline create/edit state
  const [editingTplCtx, setEditingTplCtx] = useState<{
    pkgId: string;
    tplId: string | null;
  } | null>(null);
  const [tplNameInput, setTplNameInput] = useState('');

  // Version create/edit form state
  const [verFormOpen, setVerFormOpen] = useState(false);
  const [editingVerId, setEditingVerId] = useState<string | null>(null);
  const [verNameInput, setVerNameInput] = useState('');
  const [verFileName, setVerFileName] = useState('Seleccionar .docx');

  // Client linker state
  const [selectedClientToLink, setSelectedClientToLink] = useState<string>(
    clients[0]?.name ?? 'Ayuntamiento de Valdepeñas'
  );

  const sortedPackages = useMemo(() => {
    return [...packages].sort((a, b) => {
      if (a.pinned === b.pinned) return 0;
      return a.pinned ? -1 : 1;
    });
  }, [packages]);

  const activePkg = activePkgId ? packages.find((p) => p.id === activePkgId) ?? null : null;
  const activeTpl =
    activePkg && activeTplId
      ? activePkg.templates.find((t) => t.id === activeTplId) ?? null
      : null;
  const activeVer =
    activeTpl && activeTpl.versions.length > 0
      ? activeTpl.versions.find((v) => v.id === activeVerId) ?? activeTpl.versions[0]
      : null;

  const handleSavePkg = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = pkgNameInput.trim();
    if (!trimmed) return;

    if (editingPkgId) {
      setPackages((prev) =>
        prev.map((p) =>
          p.id === editingPkgId ? { ...p, name: trimmed, updatedAt: '04/12/2026' } : p
        )
      );
    } else {
      const newId = `pkg-${Date.now()}`;
      const newPkg: DocPackage = {
        id: newId,
        name: trimmed,
        pinned: false,
        updatedAt: '04/12/2026',
        clients: [],
        templates: [],
      };
      setPackages((prev) => [newPkg, ...prev]);
      setExpandedPkgId(newId);
      setActivePkgId(newId);
      setActiveTplId(null);
      setActiveVerId(null);
    }
    setPkgFormOpen(false);
  };

  const handleTogglePin = (pkgId: string) => {
    setPackages((prev) =>
      prev.map((p) => (p.id === pkgId ? { ...p, pinned: !p.pinned } : p))
    );
  };

  const handleDeletePkg = (pkgId: string) => {
    if (packages.length <= 1) return;
    const remaining = packages.filter((p) => p.id !== pkgId);
    setPackages(remaining);
    if (activePkgId === pkgId && remaining.length > 0) {
      setActivePkgId(remaining[0].id);
      setExpandedPkgId(remaining[0].id);
      const firstTpl = remaining[0].templates[0] ?? null;
      setActiveTplId(firstTpl?.id ?? null);
      setActiveVerId(firstTpl?.versions[0]?.id ?? null);
    }
  };

  const handleSaveTpl = (e: React.FormEvent, pkg: DocPackage) => {
    e.preventDefault();
    const trimmed = tplNameInput.trim();
    if (!trimmed || !editingTplCtx) return;

    if (editingTplCtx.tplId) {
      setPackages((prev) =>
        prev.map((p) =>
          p.id === pkg.id
            ? {
                ...p,
                updatedAt: '04/12/2026',
                templates: p.templates.map((t) =>
                  t.id === editingTplCtx.tplId
                    ? { ...t, name: trimmed, updatedAt: '04/12/2026' }
                    : t
                ),
              }
            : p
        )
      );
    } else {
      const newTplId = `tpl-${Date.now()}`;
      const newVerId = `v-${Date.now()}`;
      const newTpl: DocTemplate = {
        id: newTplId,
        name: trimmed,
        vigente: true,
        updatedAt: '04/12/2026',
        versions: [
          {
            id: newVerId,
            name: 'v1.0 · Inicial',
            file: `${trimmed.replace(/\s+/g, '_')}_v1.docx`,
            date: '04/12/2026',
            docTitle: trimmed.toUpperCase(),
            docSubtitle: `Plantilla registrada en ${pkg.name}`,
            sections: [
              {
                heading: '1. Contenido inicial',
                paragraphs: ['Documento .docx listo para edición y carga de contenido.'],
              },
            ],
          },
        ],
      };
      setPackages((prev) =>
        prev.map((p) =>
          p.id === pkg.id
            ? { ...p, updatedAt: '04/12/2026', templates: [newTpl, ...p.templates] }
            : p
        )
      );
      setActivePkgId(pkg.id);
      setActiveTplId(newTplId);
      setActiveVerId(newVerId);
    }

    setEditingTplCtx(null);
    setTplNameInput('');
  };

  const handleToggleVigente = (pkgId: string, tplId: string) => {
    setPackages((prev) =>
      prev.map((p) =>
        p.id === pkgId
          ? {
              ...p,
              templates: p.templates.map((t) =>
                t.id === tplId ? { ...t, vigente: !t.vigente, updatedAt: '04/12/2026' } : t
              ),
            }
          : p
      )
    );
  };

  const handleDeleteTpl = (pkgId: string, tplId: string) => {
    setPackages((prev) =>
      prev.map((p) => {
        if (p.id !== pkgId) return p;
        const nextTpls = p.templates.filter((t) => t.id !== tplId);
        if (activeTplId === tplId) {
          setActiveTplId(nextTpls[0]?.id ?? null);
          setActiveVerId(nextTpls[0]?.versions[0]?.id ?? null);
        }
        return { ...p, templates: nextTpls };
      })
    );
  };

  const handleSaveVer = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activePkg || !activeTpl) return;
    const trimmed = verNameInput.trim();
    if (!trimmed) return;
    const file =
      verFileName !== 'Seleccionar .docx'
        ? verFileName
        : editingVerId && activeVer
        ? activeVer.file
        : `${activeTpl.name.replace(/\s+/g, '_')}_nueva.docx`;

    if (editingVerId && activeVer) {
      setPackages((prev) =>
        prev.map((p) =>
          p.id === activePkg.id
            ? {
                ...p,
                templates: p.templates.map((t) =>
                  t.id === activeTpl.id
                    ? {
                        ...t,
                        updatedAt: '04/12/2026',
                        versions: t.versions.map((v) =>
                          v.id === editingVerId
                            ? { ...v, name: trimmed, file, date: '04/12/2026' }
                            : v
                        ),
                      }
                    : t
                ),
              }
            : p
        )
      );
    } else {
      const newVerId = `v-${Date.now()}`;
      const newVer: TemplateVersion = {
        id: newVerId,
        name: trimmed,
        file,
        date: '04/12/2026',
        docTitle: `${activeTpl.name.toUpperCase()} — ${trimmed.toUpperCase()}`,
        docSubtitle: 'Documento .docx actualizado',
        sections: [
          {
            heading: '1. Contenido de la versión',
            paragraphs: [`Contenido del archivo ${file} cargado correctamente.`],
          },
        ],
      };
      setPackages((prev) =>
        prev.map((p) =>
          p.id === activePkg.id
            ? {
                ...p,
                templates: p.templates.map((t) =>
                  t.id === activeTpl.id
                    ? { ...t, updatedAt: '04/12/2026', versions: [newVer, ...t.versions] }
                    : t
                ),
              }
            : p
        )
      );
      setActiveVerId(newVerId);
    }

    setVerFormOpen(false);
  };

  const handleDeleteVer = () => {
    if (!activePkg || !activeTpl || !activeVer || activeTpl.versions.length <= 1) return;
    const nextVersions = activeTpl.versions.filter((v) => v.id !== activeVer.id);
    setPackages((prev) =>
      prev.map((p) =>
        p.id === activePkg.id
          ? {
              ...p,
              templates: p.templates.map((t) =>
                t.id === activeTpl.id ? { ...t, versions: nextVersions } : t
              ),
            }
          : p
      )
    );
    setActiveVerId(nextVersions[0]?.id ?? null);
  };

  return (
    <div className="flex-1 min-w-0 flex flex-col lg:flex-row min-h-screen">
      {/* SIDEBAR EXCLUSIVA DE PAQUETES */}
      <aside
        aria-label="Paquetes y plantillas"
        className="w-full lg:w-[340px] shrink-0 bg-surface border-b lg:border-b-0 lg:border-r border-border-subtle flex flex-col"
      >
        {/* Cabecera de la sidebar de paquetes */}
        <div className="px-4 py-3.5 bg-surface-card border-b border-border-subtle flex items-center justify-between gap-2">
          <div className="flex flex-col">
            <h1 className="font-headline text-title-md text-on-surface">Paquetes</h1>
            <span className="font-label text-label-sm text-on-surface-variant tabular-nums">
              {packages.length} {packages.length === 1 ? 'paquete' : 'paquetes'}
            </span>
          </div>
          <button
            type="button"
            onClick={() => {
              setEditingPkgId(null);
              setPkgNameInput('');
              setPkgFormOpen((v) => !v);
            }}
            title="Crear paquete"
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-surface hover:bg-surface-hover text-on-surface border border-border-subtle font-label text-label-sm transition-colors duration-state-change"
          >
            <Icon name="add" />
            <span>Nuevo</span>
          </button>
        </div>

        {/* Formulario colapsable para crear/editar paquete */}
        {pkgFormOpen && (
          <form
            onSubmit={handleSavePkg}
            className="px-4 py-3 bg-surface-card border-b border-border-subtle flex flex-col gap-2"
          >
            <span className="font-label text-label-sm text-on-surface-variant">
              {editingPkgId ? 'Editar paquete' : 'Nuevo paquete'}
            </span>
            <div className="flex items-center gap-1.5">
              <input
                type="text"
                required
                autoFocus
                value={pkgNameInput}
                onChange={(e) => setPkgNameInput(e.target.value)}
                placeholder="Nombre del paquete..."
                className="w-full px-2.5 py-1.5 rounded bg-surface border border-border-subtle font-body text-body-md text-on-surface placeholder:text-on-surface-variant focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              />
              <button
                type="submit"
                className="px-2.5 py-1.5 rounded bg-primary hover:bg-primary-hover text-on-primary font-label text-label-sm shrink-0 transition-colors duration-state-change"
              >
                Guardar
              </button>
              <button
                type="button"
                onClick={() => setPkgFormOpen(false)}
                className="px-2 py-1.5 rounded bg-surface hover:bg-surface-hover text-on-surface-variant border border-border-subtle font-label text-label-sm shrink-0 transition-colors duration-state-change"
              >
                Cancelar
              </button>
            </div>
          </form>
        )}

        {/* Lista de paquetes */}
        <div className="p-3 flex flex-col gap-2.5">
          {sortedPackages.map((pkg) => {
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
                      <span className="font-label text-label-sm text-on-surface-variant">
                        {tplCountTxt} · {pkg.updatedAt}
                      </span>
                    </div>
                  </div>
                  <div
                    className="flex items-center gap-0.5 shrink-0"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      type="button"
                      onClick={() => handleTogglePin(pkg.id)}
                      title={
                        pkg.pinned ? 'Fijado al inicio (clic para desfijar)' : 'Fijar al inicio'
                      }
                      className={`p-1 rounded ${
                        pkg.pinned
                          ? 'bg-accent-soft text-on-accent-soft'
                          : 'text-on-surface-variant hover:text-on-surface hover:bg-surface'
                      }`}
                    >
                      <Icon name="push_pin" className="text-body-md" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingPkgId(pkg.id);
                        setPkgNameInput(pkg.name);
                        setPkgFormOpen(true);
                      }}
                      title="Editar paquete"
                      className="p-1 rounded text-on-surface-variant hover:text-on-surface hover:bg-surface"
                    >
                      <Icon name="edit" className="text-body-md" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeletePkg(pkg.id)}
                      disabled={packages.length <= 1}
                      title="Eliminar paquete"
                      className="p-1 rounded text-on-surface-variant hover:text-danger hover:bg-surface disabled:opacity-40"
                    >
                      <Icon name="delete" className="text-body-md" />
                    </button>
                  </div>
                </div>

                {isExpanded && (
                  <div className="border-t border-border-subtle bg-surface p-2 flex flex-col gap-1.5 rounded-b-md">
                    <div className="px-1.5 py-1 flex items-center justify-between gap-2">
                      <span className="font-label text-label-sm text-on-surface-variant">
                        Plantillas registradas
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingTplCtx({ pkgId: pkg.id, tplId: null });
                          setTplNameInput('');
                        }}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-surface-card hover:bg-surface-hover text-on-surface border border-border-subtle font-label text-label-sm transition-colors duration-state-change"
                      >
                        <Icon name="add" className="text-body-md" />
                        <span>Añadir</span>
                      </button>
                    </div>

                    {editingTplCtx && editingTplCtx.pkgId === pkg.id && (
                      <form
                        onSubmit={(e) => handleSaveTpl(e, pkg)}
                        className="p-2 rounded bg-surface-card border border-border-subtle flex flex-col gap-2"
                      >
                        <input
                          type="text"
                          required
                          autoFocus
                          value={tplNameInput}
                          onChange={(e) => setTplNameInput(e.target.value)}
                          placeholder="Nombre de la plantilla..."
                          className="w-full px-2 py-1 rounded bg-surface border border-border-subtle font-body text-body-md text-on-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                        />
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => setEditingTplCtx(null)}
                            className="px-2 py-1 rounded bg-surface text-on-surface-variant border border-border-subtle font-label text-label-sm"
                          >
                            Cancelar
                          </button>
                          <button
                            type="submit"
                            className="px-2.5 py-1 rounded bg-primary text-on-primary font-label text-label-sm"
                          >
                            Guardar
                          </button>
                        </div>
                      </form>
                    )}

                    {pkg.templates.length === 0 ? (
                      <p className="px-2 py-2 font-body text-body-md text-on-surface-variant text-center">
                        Sin plantillas registradas.
                      </p>
                    ) : (
                      pkg.templates.map((tpl) => {
                        const isTplSel = isActivePkg && tpl.id === activeTplId;
                        return (
                          <div
                            key={tpl.id}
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
                              setVerFormOpen(false);
                            }}
                            className={`p-2.5 rounded border flex items-start justify-between gap-2 cursor-pointer transition-colors duration-state-change ${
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
                                {tpl.vigente ? (
                                  <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-success-tint text-on-success-tint font-label text-label-sm shrink-0">
                                    <span className="w-1.5 h-1.5 rounded-full bg-success" aria-hidden="true" />
                                    Vigente
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-surface border border-border-subtle text-on-surface-variant font-label text-label-sm shrink-0">
                                    <span className="w-1.5 h-1.5 rounded-full bg-border-strong" aria-hidden="true" />
                                    No vigente
                                  </span>
                                )}
                                <span
                                  className={`font-label text-label-sm ${
                                    isTplSel ? 'text-on-accent-soft' : 'text-on-surface-variant'
                                  }`}
                                >
                                  {tpl.updatedAt}
                                </span>
                              </div>
                            </div>
                            <div
                              className="flex items-center gap-0.5 shrink-0"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <button
                                type="button"
                                onClick={() => handleToggleVigente(pkg.id, tpl.id)}
                                title={tpl.vigente ? 'Marcar no vigente' : 'Marcar vigente'}
                                className="p-1 rounded text-on-surface-variant hover:text-on-surface hover:bg-surface"
                              >
                                <Icon
                                  name={tpl.vigente ? 'toggle_on' : 'toggle_off'}
                                  className="text-body-md"
                                />
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingTplCtx({ pkgId: pkg.id, tplId: tpl.id });
                                  setTplNameInput(tpl.name);
                                }}
                                title="Editar plantilla"
                                className="p-1 rounded text-on-surface-variant hover:text-on-surface hover:bg-surface"
                              >
                                <Icon name="edit" className="text-body-md" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteTpl(pkg.id, tpl.id)}
                                title="Eliminar plantilla"
                                className="p-1 rounded text-on-surface-variant hover:text-danger hover:bg-surface"
                              >
                                <Icon name="delete" className="text-body-md" />
                              </button>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </aside>

      {/* PANEL DERECHO: HEADER INMUTABLE + CONTENIDO .DOCX */}
      <main className="flex-1 min-w-0 flex flex-col bg-surface">
        <header className="bg-surface-card border-b border-border-subtle px-6 py-3.5 flex flex-wrap items-center justify-between gap-4 shrink-0">
          <div className="flex flex-col gap-0.5 min-w-0">
            <div className="flex items-center gap-2 min-w-0">
              <span className="font-label text-label-sm text-on-surface-variant">
                {activePkg ? activePkg.name : 'Paquetes'}
              </span>
              <span className="text-on-surface-variant" aria-hidden="true">
                ·
              </span>
              {!activeTpl ? (
                <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-surface border border-border-subtle text-on-surface-variant font-label text-label-sm shrink-0">
                  Sin selección
                </span>
              ) : activeTpl.vigente ? (
                <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-success-tint text-on-success-tint font-label text-label-sm shrink-0">
                  <span className="w-1.5 h-1.5 rounded-full bg-success shrink-0" aria-hidden="true" />
                  <span>Vigente</span>
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-surface border border-border-subtle text-on-surface-variant font-label text-label-sm shrink-0">
                  <span className="w-1.5 h-1.5 rounded-full bg-border-strong shrink-0" aria-hidden="true" />
                  <span>No vigente</span>
                </span>
              )}
            </div>
            <h2 className="font-headline text-headline-md text-on-surface truncate">
              {activeTpl ? activeTpl.name : 'Sin plantilla seleccionada'}
            </h2>
          </div>

          {activeTpl && (
            <div className="flex items-center gap-2 shrink-0">
              <label htmlFor="ver-select" className="sr-only">
                Versión de la plantilla
              </label>
              <select
                id="ver-select"
                value={activeVer?.id ?? ''}
                onChange={(e) => setActiveVerId(e.target.value)}
                className="px-2.5 py-1.5 rounded-md bg-surface border border-border-subtle font-mono text-mono-sm text-on-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                {activeTpl.versions.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.name} ({v.date})
                  </option>
                ))}
              </select>

              <div className="inline-flex items-center border border-border-subtle rounded-md bg-surface divide-x divide-border-subtle">
                <button
                  type="button"
                  onClick={() => {
                    setEditingVerId(null);
                    setVerNameInput('');
                    setVerFileName('Seleccionar .docx');
                    setVerFormOpen((v) => !v);
                  }}
                  title="Nueva versión"
                  className="p-1.5 text-on-surface-variant hover:text-on-surface hover:bg-surface-hover transition-colors duration-state-change"
                >
                  <Icon name="add" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (!activeVer) return;
                    setEditingVerId(activeVer.id);
                    setVerNameInput(activeVer.name);
                    setVerFileName(activeVer.file);
                    setVerFormOpen(true);
                  }}
                  title="Editar versión"
                  className="p-1.5 text-on-surface-variant hover:text-on-surface hover:bg-surface-hover transition-colors duration-state-change"
                >
                  <Icon name="edit" />
                </button>
                <button
                  type="button"
                  onClick={handleDeleteVer}
                  disabled={!activeVer || activeTpl.versions.length <= 1}
                  title="Eliminar versión"
                  className="p-1.5 text-on-surface-variant hover:text-danger hover:bg-surface-hover transition-colors duration-state-change disabled:opacity-40"
                >
                  <Icon name="delete" />
                </button>
              </div>
            </div>
          )}
        </header>

        {/* Barra discreta de clientes enlazados al paquete activo */}
        {activePkg && (
          <div className="px-6 py-2.5 bg-surface border-b border-border-subtle flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 flex-wrap min-w-0">
              <span className="font-label text-label-sm text-on-surface-variant shrink-0">
                Clientes enlazados:
              </span>
              <div className="flex items-center gap-1.5 flex-wrap">
                {activePkg.clients.length === 0 ? (
                  <span className="font-body text-body-md text-on-surface-variant">
                    Sin clientes enlazados
                  </span>
                ) : (
                  activePkg.clients.map((clientName) => (
                    <span
                      key={clientName}
                      className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-surface-card border border-border-subtle font-label text-label-sm text-on-surface"
                    >
                      <span>{clientName}</span>
                      <button
                        type="button"
                        onClick={() => unlinkClientFromPackage(activePkg.id, clientName)}
                        className="text-on-surface-variant hover:text-danger ml-0.5"
                        title="Desenlazar cliente"
                      >
                        <Icon name="close" className="text-body-md" />
                      </button>
                    </span>
                  ))
                )}
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <label htmlFor="pkg-client-select" className="sr-only">
                Enlazar cliente existente
              </label>
              <select
                id="pkg-client-select"
                value={selectedClientToLink}
                onChange={(e) => setSelectedClientToLink(e.target.value)}
                className="px-2.5 py-1 rounded bg-surface-card border border-border-subtle font-label text-label-sm text-on-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                {clients.map((c) => (
                  <option key={c.id} value={c.name}>
                    {c.name}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => linkClientToPackage(activePkg.id, selectedClientToLink)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-surface-card hover:bg-surface-hover text-on-surface border border-border-subtle font-label text-label-sm transition-colors duration-state-change"
              >
                <Icon name="link" className="text-body-md" />
                <span>Enlazar cliente</span>
              </button>
            </div>
          </div>
        )}

        {/* Formulario discreto colapsable para crear/editar versión */}
        {verFormOpen && activeTpl && (
          <form
            onSubmit={handleSaveVer}
            className="px-6 py-3 bg-surface-card border-b border-border-subtle flex flex-wrap items-center gap-3"
          >
            <span className="font-label text-label-sm text-on-surface-variant shrink-0">
              {editingVerId ? 'Editar versión:' : 'Nueva versión:'}
            </span>
            <input
              type="text"
              required
              autoFocus
              value={verNameInput}
              onChange={(e) => setVerNameInput(e.target.value)}
              placeholder="Ej. v2.1 · Revisión normativa"
              className="w-56 px-2.5 py-1.5 rounded bg-surface border border-border-subtle font-body text-body-md text-on-surface placeholder:text-on-surface-variant focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            />
            <label className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded bg-surface hover:bg-surface-hover border border-dashed border-border-strong cursor-pointer transition-colors duration-state-change">
              <Icon name="upload_file" className="text-title-md text-on-surface-variant" />
              <span className="font-label text-label-sm text-on-surface-variant truncate max-w-[180px]">
                {verFileName}
              </span>
              <input
                type="file"
                accept=".docx,.doc"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) setVerFileName(file.name);
                }}
                className="sr-only"
              />
            </label>
            <div className="flex items-center gap-1.5 ml-auto">
              <button
                type="submit"
                className="px-3 py-1.5 rounded bg-primary hover:bg-primary-hover text-on-primary font-label text-label-sm transition-colors duration-state-change"
              >
                Guardar
              </button>
              <button
                type="button"
                onClick={() => setVerFormOpen(false)}
                className="px-2.5 py-1.5 rounded bg-surface hover:bg-surface-hover text-on-surface-variant border border-border-subtle font-label text-label-sm transition-colors duration-state-change"
              >
                Cancelar
              </button>
            </div>
          </form>
        )}

        {/* BODY: CONTENIDO DEL DOCUMENTO .DOCX */}
        <div className="flex-1 p-6">
          <article
            aria-label="Contenido del documento .docx"
            className="max-w-3xl mx-auto bg-surface-card border border-border-subtle rounded-md px-10 py-9 flex flex-col gap-5"
          >
            {!activeTpl ? (
              <div className="py-16 flex flex-col items-center justify-center gap-2 text-center">
                <Icon name="description" className="text-headline-md text-on-surface-variant" />
                <p className="font-body text-body-strong text-on-surface">
                  Ningún elemento seleccionado
                </p>
                <p className="font-body text-body-md text-on-surface-variant">
                  Selecciona una plantilla del menú lateral para previsualizar su documento .docx.
                </p>
              </div>
            ) : !activeVer ? (
              <p className="py-12 text-center font-body text-body-md text-on-surface-variant">
                Esta plantilla aún no tiene versiones .docx cargadas. Usa el botón + para añadir una.
              </p>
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
