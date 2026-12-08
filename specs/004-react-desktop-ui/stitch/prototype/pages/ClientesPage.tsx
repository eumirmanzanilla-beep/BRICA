import React, { useMemo, useState } from 'react';
import { Icon } from '../components/Icon';
import { useBrica } from '../context/BricaContext';
import type { ObraStatus } from '../types/brica';

function statusDotColor(status: ObraStatus): string {
  if (status === 'Terminada') return 'bg-success';
  if (status === 'En pausa') return 'bg-danger';
  return 'bg-warning';
}

export function ClientesPage() {
  const { clients, obras, navigate } = useBrica();
  const [search, setSearch] = useState('');
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({
    'cli-1': true,
  });

  const filteredClients = useMemo(() => {
    const q = search.toLowerCase().trim();
    if (!q) return clients;
    return clients.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.representative.toLowerCase().includes(q) ||
        c.contacts.some(
          (cnt) =>
            cnt.name.toLowerCase().includes(q) ||
            cnt.email.toLowerCase().includes(q) ||
            cnt.phone.toLowerCase().includes(q)
        )
    );
  }, [clients, search]);

  const toggleExpand = (clientId: string) => {
    setExpandedIds((prev) => ({
      ...prev,
      [clientId]: !prev[clientId],
    }));
  };

  return (
    <>
      <header className="bg-surface-card border-b border-border-subtle px-6 py-4 flex items-center justify-between gap-4">
        <div className="flex flex-col gap-0.5">
          <h1 className="font-headline text-headline-lg text-on-surface">Clientes</h1>
          <p className="font-body text-body-md text-on-surface-variant">
            Directorio de promotores, entidades públicas y empresas con datos de contacto.
          </p>
        </div>
        <button
          type="button"
          onClick={() => navigate('/cliente-ficha', { id: 'nuevo', query: { modo: 'editar' } })}
          className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded bg-engineering-blue hover:bg-engineering-blue-hover text-on-primary font-label text-label-md border border-engineering-blue transition-colors duration-state-change shrink-0 whitespace-nowrap"
        >
          <Icon name="add" />
          <span>Registrar cliente</span>
        </button>
      </header>

      <main className="p-6 flex flex-col gap-4">
        {/* Barra de búsqueda simple */}
        <section
          aria-label="Buscar clientes"
          className="bg-surface-card border border-border-subtle rounded-lg p-4 flex flex-wrap items-end justify-between gap-4"
        >
          <label className="flex flex-col gap-1.5 w-full max-w-md">
            <span className="font-label text-label-md text-on-surface">Buscar cliente</span>
            <div className="relative flex items-center">
              <Icon
                name="search"
                className="text-title-md text-on-surface-variant absolute left-3 pointer-events-none"
              />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Nombre del cliente o representante legal..."
                className="w-full pl-9 pr-3 py-1.5 rounded bg-surface-card border border-border-subtle font-body text-body-md text-on-surface placeholder:text-on-surface-variant focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              />
            </div>
          </label>
          <span className="font-label text-label-sm text-on-surface-variant shrink-0 tabular-nums">
            {filteredClients.length}{' '}
            {filteredClients.length === 1 ? 'cliente mostrado' : 'clientes mostrados'}
          </span>
        </section>

        {/* Tabla de directorio de clientes */}
        <section aria-label="Directorio de clientes">
          <div className="w-full overflow-x-auto border border-border-subtle rounded-lg bg-surface-card">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="h-11 bg-surface border-b border-border-subtle">
                  <th scope="col" className="px-4 font-label text-label-md text-on-surface-variant">
                    Nombre del cliente
                  </th>
                  <th scope="col" className="px-4 font-label text-label-md text-on-surface-variant">
                    Representante legal
                  </th>
                  <th
                    scope="col"
                    className="px-4 font-label text-label-md text-on-surface-variant text-center"
                  >
                    Obras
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
                {filteredClients.length === 0 ? (
                  <tr>
                    <td
                      colSpan={4}
                      className="px-6 py-10 text-center font-body text-body-md text-on-surface-variant"
                    >
                      No se han encontrado clientes que coincidan con la búsqueda actual.
                    </td>
                  </tr>
                ) : (
                  filteredClients.map((client) => {
                    const isExpanded = !!expandedIds[client.id];
                    const clientObras = obras.filter(
                      (o) => o.clientId === client.id || o.clientName === client.name
                    );
                    return (
                      <React.Fragment key={client.id}>
                        <tr
                          onClick={() => toggleExpand(client.id)}
                          className={`h-11 transition-colors duration-state-change cursor-pointer ${
                            isExpanded ? 'bg-surface-selected hover:bg-surface-hover' : 'hover:bg-surface-hover'
                          }`}
                        >
                          <td className="px-4 font-body text-body-strong text-on-surface">
                            <div className="inline-flex items-center gap-2">
                              <button
                                type="button"
                                aria-expanded={isExpanded}
                                aria-label={`Expandir detalle de ${client.name}`}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  toggleExpand(client.id);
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
                              <span>{client.name}</span>
                            </div>
                          </td>
                          <td className="px-4 font-body text-body-md text-on-surface-variant whitespace-nowrap">
                            {client.representative}
                          </td>
                          <td className="px-4 font-mono text-mono-md text-on-surface text-center tabular-nums">
                            {clientObras.length}
                          </td>
                          <td
                            className="px-4 text-right whitespace-nowrap"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() =>
                                  navigate('/cliente-ficha', {
                                    id: client.id,
                                    query: { modo: 'editar' },
                                  })
                                }
                                className="inline-flex items-center px-2.5 py-1 rounded text-on-surface hover:bg-surface-hover border border-border-subtle font-label text-label-md transition-colors duration-state-change"
                              >
                                Editar
                              </button>
                              <button
                                type="button"
                                onClick={() => navigate('/paquetes')}
                                className="inline-flex items-center px-2.5 py-1 rounded bg-primary hover:bg-primary-hover text-on-primary font-label text-label-md transition-colors duration-state-change"
                              >
                                Paquetes
                              </button>
                            </div>
                          </td>
                        </tr>

                        {isExpanded && (
                          <tr className="bg-surface">
                            <td colSpan={4} className="px-6 py-4">
                              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                                <div className="lg:col-span-5 flex flex-col gap-2">
                                  <span className="font-label text-label-sm text-on-surface-variant">
                                    Obras registradas
                                  </span>
                                  <ul className="border border-border-subtle rounded-md bg-surface-card divide-y divide-border-subtle">
                                    {clientObras.length === 0 ? (
                                      <li className="px-3.5 py-2 font-body text-body-md text-on-surface-variant">
                                        Sin obras registradas actualmente.
                                      </li>
                                    ) : (
                                      clientObras.map((obra) => (
                                        <li key={obra.id} className="px-3.5 py-2 flex items-center gap-2.5">
                                          <span
                                            className={`w-2 h-2 rounded-full shrink-0 ${statusDotColor(
                                              obra.status
                                            )}`}
                                            aria-hidden="true"
                                          />
                                          <button
                                            type="button"
                                            onClick={() =>
                                              navigate('/obra-registro', { id: obra.id })
                                            }
                                            className="font-body text-body-md text-on-surface hover:underline text-left"
                                          >
                                            {obra.name}
                                          </button>
                                        </li>
                                      ))
                                    )}
                                  </ul>
                                </div>

                                <div className="lg:col-span-7 flex flex-col gap-2">
                                  <span className="font-label text-label-sm text-on-surface-variant">
                                    Medios de contacto
                                  </span>
                                  <ul className="border border-border-subtle rounded-md bg-surface-card divide-y divide-border-subtle">
                                    {client.contacts.map((cnt) => (
                                      <li
                                        key={cnt.id}
                                        className="px-3.5 py-2 grid grid-cols-1 sm:grid-cols-3 gap-2 items-center"
                                      >
                                        <span className="font-body text-body-strong text-on-surface">
                                          {cnt.name}
                                        </span>
                                        <span className="font-mono text-mono-sm text-on-surface-variant tabular-nums">
                                          {cnt.phone}
                                        </span>
                                        <span className="font-body text-body-md text-on-surface-variant truncate">
                                          {cnt.email}
                                        </span>
                                      </li>
                                    ))}
                                  </ul>
                                </div>
                              </div>
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </section>
      </main>
    </>
  );
}
