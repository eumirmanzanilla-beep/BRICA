import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { clientConfig, ROUTES } from '../../config/clientConfig';
import { ApiProblemError } from '../../core/http/apiProblem';
import { queryKeys } from '../../core/http/queryClient';
import { useAuthSession } from '../../core/http/serverSession';
import { hasAllPermissions } from '../../core/navigation/permissions';
import { Button } from '../../core/ui/Button';
import { DataTable, type DataTableColumn } from '../../core/ui/DataTable';
import { FeedbackBanner } from '../../core/ui/FeedbackBanner';
import { StatusBadge } from '../../core/ui/StatusBadge';
import { listWorks } from '../../works/api/worksApi';
import type { WorkStatus } from '../../works/api/workDtos';
import { listClients } from '../api/clientsApi';
import type { ClientDto } from '../api/clientDtos';

function workStatusLabel(status: WorkStatus): { label: string; tone: 'accent' | 'success' | 'warning' | 'danger' | 'neutral' } {
  switch (status) {
    case 'IN_PROGRESS':
      return { label: 'En curso', tone: 'accent' };
    case 'COMPLETED':
      return { label: 'Concluida', tone: 'success' };
    case 'ON_HOLD':
      return { label: 'En pausa', tone: 'warning' };
    case 'CANCELLED':
      return { label: 'Cancelada', tone: 'danger' };
    default:
      return { label: String(status), tone: 'neutral' };
  }
}

function ClientExpandedRow({ client, canReadWorks }: { client: ClientDto; canReadWorks: boolean }) {
  const worksQuery = useQuery({
    queryKey: queryKeys.works.list({ clientId: client.id, page: 0, size: 50 }),
    queryFn: () => listWorks({ clientId: client.id, page: 0, size: 50 }),
    enabled: canReadWorks,
  });

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-6 py-1">
      <section aria-label={`Obras registradas de ${client.name}`} className="flex flex-col gap-2">
        <div className="flex items-center justify-between gap-2">
          <h3 className="font-headline text-label-md text-on-surface uppercase tracking-wide">
            Obras registradas
          </h3>
          {canReadWorks && (
            <Link
              to={`${ROUTES.WORKS}?clientId=${client.id}`}
              className="font-label text-label-sm text-engineering-blue hover:underline"
            >
              Ver en Obras
            </Link>
          )}
        </div>
        {!canReadWorks ? (
          <p className="font-body text-body-md text-on-surface-variant tabular-nums">
            {client.workCount} {client.workCount === 1 ? 'obra registrada' : 'obras registradas'}.
          </p>
        ) : worksQuery.isLoading ? (
          <p className="font-body text-body-md text-on-surface-variant">Cargando obras registradas…</p>
        ) : worksQuery.isError ? (
          <p className="font-body text-body-md text-danger">No se pudieron cargar las obras del cliente.</p>
        ) : (worksQuery.data?.items.length ?? 0) === 0 ? (
          <p className="font-body text-body-md text-on-surface-variant">Sin obras registradas todavía.</p>
        ) : (
          <ul className="divide-y divide-border-subtle border border-border-subtle rounded bg-surface-card">
            {worksQuery.data!.items.map((work) => {
              const badge = workStatusLabel(work.status);
              return (
                <li key={work.id} className="px-3 py-2 flex items-center justify-between gap-2">
                  <div className="min-w-0 flex items-center gap-2">
                    <span className="font-mono text-mono-sm text-on-surface-variant tabular-nums shrink-0">
                      #{work.id}
                    </span>
                    <span className="font-body text-body-md text-on-surface truncate">{work.name}</span>
                  </div>
                  <StatusBadge tone={badge.tone}>{badge.label}</StatusBadge>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section aria-label={`Medios de contacto de ${client.name}`} className="flex flex-col gap-2">
        <h3 className="font-headline text-label-md text-on-surface uppercase tracking-wide">
          Medios de contacto
        </h3>
        {client.contacts.length === 0 ? (
          <p className="font-body text-body-md text-on-surface-variant">Sin medios de contacto registrados.</p>
        ) : (
          <ul className="divide-y divide-border-subtle border border-border-subtle rounded bg-surface-card">
            {client.contacts.map((contact) => (
              <li key={contact.id} className="px-3 py-2 flex flex-col gap-0.5">
                <span className="font-body text-body-strong text-on-surface">{contact.name}</span>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 font-body text-label-sm text-on-surface-variant">
                  <span className="inline-flex items-center gap-1 tabular-nums">
                    <span className="material-symbols-outlined text-body-md" aria-hidden="true">call</span>
                    {contact.phone}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span className="material-symbols-outlined text-body-md" aria-hidden="true">mail</span>
                    {contact.email}
                  </span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

export function ClientsPage() {
  const { account } = useAuthSession();
  const canWrite = hasAllPermissions(account, ['CLIENTS_WRITE']);
  const canConfigDocs = hasAllPermissions(account, ['DOCUMENT_CONFIG_ADMIN']);
  const canReadWorks = hasAllPermissions(account, ['WORKS_READ']);

  const [searchInput, setSearchInput] = useState('');
  const [appliedQuery, setAppliedQuery] = useState('');
  const [page, setPage] = useState(0);
  const [expandedIds, setExpandedIds] = useState<Set<number>>(() => new Set());

  const pageSize = clientConfig.DEFAULT_PAGE_SIZE;

  const clientsQuery = useQuery({
    queryKey: queryKeys.clients.list({ page, size: pageSize, q: appliedQuery || undefined }),
    queryFn: () => listClients({ page, size: pageSize, q: appliedQuery || undefined }),
  });

  const items = clientsQuery.data?.items ?? [];
  const total = clientsQuery.data?.total ?? 0;

  function toggleExpand(clientId: number) {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(clientId)) {
        next.delete(clientId);
      } else {
        next.add(clientId);
      }
      return next;
    });
  }

  function handleSearchSubmit(event: React.FormEvent) {
    event.preventDefault();
    setPage(0);
    setAppliedQuery(searchInput.trim());
  }

  function handleClearSearch() {
    setSearchInput('');
    setAppliedQuery('');
    setPage(0);
  }

  const columns: DataTableColumn<ClientDto>[] = [
    {
      key: 'name',
      header: 'Cliente / Razón social',
      render: (client) => {
        const isExpanded = expandedIds.has(client.id);
        return (
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              aria-expanded={isExpanded}
              aria-label={isExpanded ? `Contraer detalle de ${client.name}` : `Expandir detalle de ${client.name}`}
              onClick={(event) => {
                event.stopPropagation();
                toggleExpand(client.id);
              }}
              className="inline-flex items-center justify-center w-6 h-6 rounded text-on-surface-variant hover:bg-surface-hover hover:text-on-surface transition-colors duration-state-change shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-engineering-blue"
            >
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                {isExpanded ? 'expand_more' : 'chevron_right'}
              </span>
            </button>
            <Link
              to={`/clientes/${client.id}`}
              onClick={(event) => event.stopPropagation()}
              className="font-body text-body-strong text-on-surface hover:text-engineering-blue hover:underline truncate"
            >
              {client.name}
            </Link>
          </div>
        );
      },
    },
    {
      key: 'legalRepresentative',
      header: 'Representante legal',
      render: (client) => (
        <span className="font-body text-body-md text-on-surface-variant">{client.legalRepresentative}</span>
      ),
    },
    {
      key: 'workCount',
      header: 'Obras',
      align: 'right',
      render: (client) => (
        <span className="font-mono text-mono-md text-on-surface tabular-nums">{client.workCount}</span>
      ),
    },
    {
      key: 'actions',
      header: 'Acciones',
      align: 'right',
      render: (client) => (
        <div
          className="inline-flex items-center justify-end gap-2"
          onClick={(event) => event.stopPropagation()}
        >
          {canWrite && (
            <Link
              to={`/clientes/${client.id}?modo=editar`}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-border-strong bg-surface-card hover:bg-surface-hover text-on-surface font-label text-label-md transition-colors duration-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-engineering-blue"
            >
              Editar
            </Link>
          )}
          {canConfigDocs && (
            <Link
              to={`${ROUTES.PACKAGES}?clientId=${client.id}`}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-primary hover:bg-primary-hover text-on-primary font-label text-label-md transition-colors duration-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-engineering-blue"
            >
              Paquetes
            </Link>
          )}
        </div>
      ),
    },
  ];

  const errorMessage =
    clientsQuery.error instanceof ApiProblemError
      ? clientsQuery.error.detail
      : clientsQuery.error
        ? 'No se pudo consultar el directorio de clientes.'
        : null;

  return (
    <div className="flex flex-col flex-1 min-w-0">
      <header className="bg-surface-card border-b border-border-subtle px-6 py-4 flex items-center justify-between gap-4">
        <div className="min-w-0">
          <h1 className="font-headline text-headline-lg text-on-surface">Clientes</h1>
          <p className="font-body text-body-md text-on-surface-variant">
            Directorio de clientes registrados, contactos y obras asociadas.
          </p>
        </div>
        {canWrite && (
          <Link
            to={ROUTES.CLIENT_NEW}
            className="inline-flex items-center gap-2 px-4 py-2 rounded bg-engineering-blue hover:bg-engineering-blue-hover text-on-primary font-label text-label-md transition-colors duration-state-change shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-engineering-blue focus-visible:ring-offset-1"
          >
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">person_add</span>
            Registrar cliente
          </Link>
        )}
      </header>

      <main className="p-6 flex flex-col gap-4 max-w-6xl w-full">
        <div className="bg-surface-card border border-border-subtle rounded-lg p-4 flex flex-wrap items-center justify-between gap-3">
          <form onSubmit={handleSearchSubmit} className="flex flex-wrap items-center gap-2 flex-1 min-w-[260px]">
            <label htmlFor="clients-search" className="sr-only">
              Buscar clientes por nombre o representante legal
            </label>
            <div className="relative flex-1 min-w-[220px] max-w-md">
              <span
                className="material-symbols-outlined text-title-md text-on-surface-variant absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              >
                search
              </span>
              <input
                id="clients-search"
                type="search"
                value={searchInput}
                onChange={(event) => setSearchInput(event.target.value)}
                placeholder="Buscar por nombre o representante legal…"
                className="w-full pl-9 pr-3 py-2 rounded bg-surface-card border border-border-subtle font-body text-body-md text-on-surface placeholder:text-on-surface-variant focus:border-engineering-blue focus:ring-1 focus:ring-engineering-blue focus:outline-none"
              />
            </div>
            <Button type="submit" variant="secondary">
              Buscar
            </Button>
            {(appliedQuery || searchInput) && (
              <Button type="button" variant="tertiary" onClick={handleClearSearch}>
                Limpiar filtros
              </Button>
            )}
          </form>

          <StatusBadge tone="neutral" className="tabular-nums">
            {total} {total === 1 ? 'cliente' : 'clientes'}
          </StatusBadge>
        </div>

        {errorMessage && (
          <FeedbackBanner tone="danger" title="Error al cargar clientes">
            {errorMessage}
          </FeedbackBanner>
        )}

        <DataTable<ClientDto>
          ariaLabel="Listado de clientes"
          items={items}
          columns={columns}
          getRowKey={(client) => client.id}
          expandedKeys={expandedIds}
          onRowClick={(client) => toggleExpand(client.id)}
          renderExpandedRow={(client) => <ClientExpandedRow client={client} canReadWorks={canReadWorks} />}
          loading={clientsQuery.isLoading}
          page={page}
          pageSize={pageSize}
          totalItems={total}
          onPageChange={(nextPage) => setPage(nextPage)}
          emptyState={
            <div className="flex flex-col items-center text-center gap-3 py-4">
              <span className="material-symbols-outlined text-headline-lg text-on-surface-variant" aria-hidden="true">
                groups
              </span>
              <div className="flex flex-col gap-1">
                <p className="font-headline text-title-md text-on-surface">
                  {appliedQuery ? 'Sin coincidencias en Clientes' : 'No hay clientes registrados'}
                </p>
                <p className="font-body text-body-md text-on-surface-variant">
                  {appliedQuery
                    ? 'Intenta con otro nombre o representante legal.'
                    : 'Registra el primer cliente para asociar obras y paquetes documentales.'}
                </p>
              </div>
              {appliedQuery ? (
                <Button variant="secondary" onClick={handleClearSearch}>
                  Limpiar filtros
                </Button>
              ) : (
                canWrite && (
                  <Link
                    to={ROUTES.CLIENT_NEW}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded bg-engineering-blue hover:bg-engineering-blue-hover text-on-primary font-label text-label-md"
                  >
                    Registrar cliente
                  </Link>
                )
              )}
            </div>
          }
        />
      </main>
    </div>
  );
}
