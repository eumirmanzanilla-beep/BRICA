import React, { useMemo, useState } from 'react';
import { Icon } from '../components/Icon';
import { useBrica } from '../context/BricaContext';
import type { ObraStatus } from '../types/brica';

function statusChipStyle(status: ObraStatus) {
  if (status === 'Terminada') {
    return {
      pill: 'bg-success-tint text-on-success-tint',
      dot: 'bg-success',
    };
  }
  if (status === 'En pausa') {
    return {
      pill: 'bg-warning-tint text-on-warning-tint',
      dot: 'bg-warning',
    };
  }
  return {
    pill: 'bg-accent-soft text-on-accent-soft',
    dot: 'bg-on-accent-soft',
  };
}

export function ObrasPage() {
  const { obras, clients, navigate } = useBrica();
  const [search, setSearch] = useState('');
  const [clientFilter, setClientFilter] = useState('');
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({
    'EXP-2026-041': true,
  });

  const clientOptions = useMemo(() => {
    const names = new Set<string>();
    clients.forEach((c) => names.add(c.name));
    obras.forEach((o) => names.add(o.clientName));
    return Array.from(names);
  }, [clients, obras]);

  const filteredObras = useMemo(() => {
    const q = search.toLowerCase().trim();
    return obras.filter((o) => {
      const matchText =
        !q ||
        o.code.toLowerCase().includes(q) ||
        o.name.toLowerCase().includes(q) ||
        o.clientName.toLowerCase().includes(q);
      const matchClient = !clientFilter || o.clientName === clientFilter;
      return matchText && matchClient;
    });
  }, [obras, search, clientFilter]);

  const toggleExpand = (obraId: string) => {
    setExpandedIds((prev) => ({
      ...prev,
      [obraId]: !prev[obraId],
    }));
  };

  return (
    <>
      <header className="bg-surface-card border-b border-border-subtle px-6 py-4 flex items-center justify-between gap-4">
        <div className="flex flex-col gap-0.5">
          <h1 className="font-headline text-headline-lg text-on-surface">Obras</h1>
          <p className="font-body text-body-md text-on-surface-variant">
            Listado general de expedientes registrados, clientes asignados y acceso documental.
          </p>
        </div>
        <button
          type="button"
          onClick={() => navigate('/obra-registro')}
          className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded bg-engineering-blue hover:bg-engineering-blue-hover text-on-primary font-label text-label-md border border-engineering-blue transition-colors duration-state-change shrink-0 whitespace-nowrap"
        >
          <Icon name="add" />
          <span>Registrar obra</span>
        </button>
      </header>

      <main className="p-6 flex flex-col gap-4">
        {/* Barra de búsqueda y filtro */}
        <section
          aria-label="Filtros de obras"
          className="bg-surface-card border border-border-subtle rounded-lg p-4 flex flex-wrap items-end justify-between gap-4"
        >
          <div className="flex flex-wrap items-end gap-4 flex-1 min-w-[280px]">
            <label className="flex flex-col gap-1.5 flex-1 min-w-[240px] max-w-md">
              <span className="font-label text-label-md text-on-surface">
                Buscar obra o cliente
              </span>
              <div className="relative flex items-center">
                <Icon
                  name="search"
                  className="text-title-md text-on-surface-variant absolute left-3 pointer-events-none"
                />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Nombre, cliente o código EXP..."
                  className="w-full pl-9 pr-3 py-1.5 rounded bg-surface-card border border-border-subtle font-body text-body-md text-on-surface placeholder:text-on-surface-variant focus:border-engineering-blue focus:ring-1 focus:ring-engineering-blue focus:outline-none"
                />
              </div>
            </label>

            <label className="flex flex-col gap-1.5 min-w-[200px]">
              <span className="font-label text-label-md text-on-surface">Cliente</span>
              <select
                value={clientFilter}
                onChange={(e) => setClientFilter(e.target.value)}
                className="px-3 py-1.5 rounded bg-surface-card border border-border-subtle font-body text-body-md text-on-surface focus:border-engineering-blue focus:ring-1 focus:ring-engineering-blue focus:outline-none"
              >
                <option value="">Todos los clientes</option>
                {clientOptions.map((cName) => (
                  <option key={cName} value={cName}>
                    {cName}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => {
                setSearch('');
                setClientFilter('');
              }}
              className="inline-flex items-center px-3 py-1.5 rounded bg-surface-card hover:bg-surface-hover text-on-surface border border-border-subtle font-label text-label-md transition-colors duration-state-change whitespace-nowrap"
            >
              Limpiar filtros
            </button>
          </div>
        </section>

        {/* Tabla minimalista de obras */}
        <section aria-label="Listado de obras" className="flex flex-col gap-3">
          <div className="w-full overflow-x-auto border border-border-subtle rounded-lg bg-surface-card">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="h-11 bg-surface border-b border-border-subtle">
                  <th
                    scope="col"
                    className="px-4 font-label text-label-md text-on-surface-variant whitespace-nowrap"
                  >
                    Código
                  </th>
                  <th scope="col" className="px-4 font-label text-label-md text-on-surface-variant">
                    Nombre de obra
                  </th>
                  <th scope="col" className="px-4 font-label text-label-md text-on-surface-variant">
                    Cliente
                  </th>
                  <th
                    scope="col"
                    className="px-4 font-label text-label-md text-on-surface-variant whitespace-nowrap"
                  >
                    Actualización
                  </th>
                  <th
                    scope="col"
                    className="px-4 font-label text-label-md text-on-surface-variant whitespace-nowrap"
                  >
                    Estado
                  </th>
                  <th
                    scope="col"
                    className="px-4 font-label text-label-md text-on-surface-variant text-right"
                  >
                    Acciones
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-subtle">
                {filteredObras.map((obra) => {
                  const isExpanded = !!expandedIds[obra.id];
                  const chip = statusChipStyle(obra.status);
                  return (
                    <React.Fragment key={obra.id}>
                      <tr
                        onClick={() => toggleExpand(obra.id)}
                        className={`h-12 transition-colors duration-state-change cursor-pointer ${
                          obra.pendingDocs ? 'bg-surface-selected hover:bg-surface-hover' : 'hover:bg-surface-hover'
                        }`}
                      >
                        <td
                          className={`px-4 font-mono text-mono-md tabular-nums whitespace-nowrap ${
                            isExpanded ? 'text-primary' : 'text-on-surface-variant'
                          }`}
                        >
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              aria-expanded={isExpanded}
                              aria-label={`Expandir detalle de ${obra.code}`}
                              onClick={(e) => {
                                e.stopPropagation();
                                toggleExpand(obra.id);
                              }}
                              className="inline-flex items-center justify-center w-6 h-6 rounded text-on-surface-variant hover:bg-surface-hover hover:text-on-surface transition-colors duration-state-change"
                            >
                              <Icon
                                name="chevron_right"
                                className={`text-title-md transition-transform duration-state-change ${
                                  isExpanded ? 'rotate-90' : ''
                                }`}
                              />
                            </button>
                            <span>{obra.code}</span>
                          </div>
                        </td>
                        <td
                          className={`px-4 font-body text-body-strong ${
                            obra.pendingDocs ? 'text-on-surface-variant' : 'text-on-surface'
                          }`}
                        >
                          <div className="flex items-center gap-2 flex-wrap">
                            <span>{obra.name}</span>
                            {obra.pendingDocs && (
                              <span className="inline-flex items-center px-2 py-0.5 rounded bg-surface border border-border-strong font-label text-label-sm text-on-surface-variant">
                                Doc. pendiente
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="px-4 font-body text-body-md text-on-surface-variant">
                          {obra.clientName}
                        </td>
                        <td className="px-4 font-mono text-mono-sm text-on-surface-variant tabular-nums whitespace-nowrap">
                          {obra.updatedAt}
                        </td>
                        <td className="px-4">
                          <span
                            className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full whitespace-nowrap font-label text-label-sm ${chip.pill}`}
                          >
                            <span
                              className={`w-1.5 h-1.5 rounded-full shrink-0 ${chip.dot}`}
                              aria-hidden="true"
                            />
                            <span>{obra.status}</span>
                          </span>
                        </td>
                        <td
                          className="px-4 text-right whitespace-nowrap"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => navigate('/obra-registro', { id: obra.id })}
                              className="inline-flex items-center px-2.5 py-1 rounded text-on-surface hover:bg-surface-hover border border-border-subtle font-label text-label-md transition-colors duration-state-change"
                            >
                              Editar
                            </button>
                            <button
                              type="button"
                              onClick={() => navigate('/obra-generacion', { id: obra.id })}
                              className="inline-flex items-center px-2.5 py-1 rounded bg-primary hover:bg-primary-hover text-on-primary font-label text-label-md transition-colors duration-state-change"
                            >
                              Exportar
                            </button>
                          </div>
                        </td>
                      </tr>

                      {isExpanded && (
                        <tr className="bg-surface">
                          <td colSpan={6} className="px-6 py-5">
                            <div className="flex items-center justify-between gap-4 mb-4">
                              <div className="flex items-center gap-2">
                                <Icon
                                  name="visibility"
                                  className="text-title-md text-on-surface-variant"
                                />
                                <span className="font-label text-label-md text-on-surface">
                                  Datos técnicos de la obra
                                </span>
                              </div>
                              <span className="px-2 py-0.5 rounded bg-surface-card border border-border-subtle font-label text-label-sm text-on-surface-variant">
                                Solo lectura
                              </span>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                              <label className="flex flex-col gap-1">
                                <span className="font-label text-label-sm text-on-surface-variant">
                                  Ubicación
                                </span>
                                <input
                                  type="text"
                                  readOnly
                                  value={obra.location}
                                  className="px-3 py-1.5 rounded bg-surface-card border border-border-subtle font-body text-body-md text-on-surface cursor-default focus:outline-none"
                                />
                              </label>
                              <label className="flex flex-col gap-1">
                                <span className="font-label text-label-sm text-on-surface-variant">
                                  Número de contrato
                                </span>
                                <input
                                  type="text"
                                  readOnly
                                  value={obra.contractNumber}
                                  className="px-3 py-1.5 rounded bg-surface-card border border-border-subtle font-mono text-mono-sm text-on-surface cursor-default focus:outline-none"
                                />
                              </label>
                              <label className="flex flex-col gap-1">
                                <span className="font-label text-label-sm text-on-surface-variant">
                                  Contratista
                                </span>
                                <input
                                  type="text"
                                  readOnly
                                  value={obra.contractor}
                                  className="px-3 py-1.5 rounded bg-surface-card border border-border-subtle font-body text-body-md text-on-surface cursor-default focus:outline-none"
                                />
                              </label>
                              <label className="flex flex-col gap-1">
                                <span className="font-label text-label-sm text-on-surface-variant">
                                  Monto contratado
                                </span>
                                <input
                                  type="text"
                                  readOnly
                                  value={obra.contractAmount}
                                  className="px-3 py-1.5 rounded bg-surface-card border border-border-subtle font-mono text-mono-sm text-on-surface cursor-default focus:outline-none"
                                />
                              </label>
                              <label className="flex flex-col gap-1">
                                <span className="font-label text-label-sm text-on-surface-variant">
                                  IVA
                                </span>
                                <input
                                  type="text"
                                  readOnly
                                  value={obra.vat}
                                  className="px-3 py-1.5 rounded bg-surface-card border border-border-subtle font-mono text-mono-sm text-on-surface cursor-default focus:outline-none"
                                />
                              </label>
                              <label className="flex flex-col gap-1">
                                <span className="font-label text-label-sm text-on-surface-variant">
                                  Estado
                                </span>
                                <input
                                  type="text"
                                  readOnly
                                  value={obra.status}
                                  className="px-3 py-1.5 rounded bg-surface-card border border-border-subtle font-body text-body-md text-on-surface cursor-default focus:outline-none"
                                />
                              </label>
                              <label className="flex flex-col gap-1">
                                <span className="font-label text-label-sm text-on-surface-variant">
                                  Fecha de inicio
                                </span>
                                <input
                                  type="text"
                                  readOnly
                                  value={obra.startDate}
                                  className="px-3 py-1.5 rounded bg-surface-card border border-border-subtle font-mono text-mono-sm text-on-surface cursor-default focus:outline-none"
                                />
                              </label>
                              <label className="flex flex-col gap-1">
                                <span className="font-label text-label-sm text-on-surface-variant">
                                  Fecha de terminación
                                </span>
                                <input
                                  type="text"
                                  readOnly
                                  value={obra.endDate}
                                  className="px-3 py-1.5 rounded bg-surface-card border border-border-subtle font-mono text-mono-sm text-on-surface cursor-default focus:outline-none"
                                />
                              </label>
                              <label className="flex flex-col gap-1 md:col-span-3">
                                <span className="font-label text-label-sm text-on-surface-variant">
                                  Descripción
                                </span>
                                <textarea
                                  rows={2}
                                  readOnly
                                  value={obra.description}
                                  className="px-3 py-1.5 rounded bg-surface-card border border-border-subtle font-body text-body-md text-on-surface cursor-default focus:outline-none resize-none"
                                />
                              </label>
                            </div>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>

          {filteredObras.length === 0 && (
            <div className="bg-surface-card border border-border-subtle rounded-lg p-10 text-center flex flex-col items-center gap-2">
              <p className="font-body text-body-strong text-on-surface">
                No se han encontrado obras con los filtros actuales.
              </p>
              <p className="font-body text-body-md text-on-surface-variant">
                Pruebe a limpiar la búsqueda o seleccione otro cliente.
              </p>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 px-1">
            <span className="font-label text-label-sm text-on-surface-variant tabular-nums">
              Mostrando {filteredObras.length} de {obras.length} obras registradas
            </span>
            <span className="font-label text-label-sm text-on-surface-variant">
              Las filas con tono más opaco indican documentación pendiente · Haz clic en una obra para ver sus datos técnicos
            </span>
          </div>
        </section>
      </main>
    </>
  );
}
