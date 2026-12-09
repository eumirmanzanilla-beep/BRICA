import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link, useSearchParams } from 'react-router-dom';
import { listClients } from '../../clients/api/clientsApi';
import { clientConfig, ROUTES } from '../../config/clientConfig';
import { ApiProblemError } from '../../core/http/apiProblem';
import { queryKeys } from '../../core/http/queryClient';
import { useAuthSession } from '../../core/http/serverSession';
import { hasAllPermissions } from '../../core/navigation/permissions';
import { Button } from '../../core/ui/Button';
import { DataTable, type DataTableColumn } from '../../core/ui/DataTable';
import { FeedbackBanner } from '../../core/ui/FeedbackBanner';
import { StatusBadge, type BadgeTone } from '../../core/ui/StatusBadge';
import { listReferenceFields } from '../../documents/api/referenceFieldsApi';
import { formatCurrencyMxn, formatDateMx, formatEffectiveVat } from '../../shared/formatters';
import { getWorkInformation, listWorks } from '../api/worksApi';
import type { WorkDto, WorkStatus } from '../api/workDtos';

function formatWorkStatus(status: WorkStatus): { label: string; tone: BadgeTone } {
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

function humanizeReferenceKey(key: string): string {
  return key
    .toLowerCase()
    .split('_')
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

function WorkExpandedRow({
  work,
  fieldLabels,
}: {
  work: WorkDto;
  fieldLabels: ReadonlyMap<string, string>;
}) {
  const infoQuery = useQuery({
    queryKey: queryKeys.works.information(work.id),
    queryFn: () => getWorkInformation(work.id),
  });

  if (infoQuery.isLoading) {
    return (
      <p className="font-body text-body-md text-on-surface-variant py-1">
        Cargando detalle técnico de la obra #{work.id}…
      </p>
    );
  }

  if (infoQuery.isError || !infoQuery.data) {
    return (
      <p className="font-body text-body-md text-danger py-1">
        No se pudo cargar la información técnica de la obra.
      </p>
    );
  }

  const { work: loadedWork, documentInformation: doc } = infoQuery.data.data;
  const statusInfo = formatWorkStatus(doc.status);
  const additionalEntries = Object.entries(doc.additionalValues ?? {}).filter(
    ([, val]) => val !== null && val !== undefined && String(val).trim() !== '',
  );

  return (
    <div className="flex flex-col gap-4 py-1">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <h3 className="font-headline text-label-md text-on-surface uppercase tracking-wide">
          Información técnica · Obra #{loadedWork.id}
        </h3>
        <span className="font-label text-label-sm text-on-surface-variant tabular-nums">
          Actualizada: {formatDateMx(loadedWork.updatedAt)}
        </span>
      </div>

      <dl className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-3 bg-surface-card border border-border-subtle rounded p-4">
        <div>
          <dt className="font-label text-label-sm text-on-surface-variant">Ubicación</dt>
          <dd className="font-body text-body-md text-on-surface mt-0.5">{loadedWork.location || '—'}</dd>
        </div>
        <div>
          <dt className="font-label text-label-sm text-on-surface-variant">Número de contrato</dt>
          <dd className="font-mono text-mono-md text-on-surface mt-0.5">{doc.contractNumber || '—'}</dd>
        </div>
        <div>
          <dt className="font-label text-label-sm text-on-surface-variant">Contratista</dt>
          <dd className="font-body text-body-md text-on-surface mt-0.5">{doc.contractor || '—'}</dd>
        </div>
        <div>
          <dt className="font-label text-label-sm text-on-surface-variant">Estado</dt>
          <dd className="mt-0.5">
            <StatusBadge tone={statusInfo.tone}>{statusInfo.label}</StatusBadge>
          </dd>
        </div>
        <div>
          <dt className="font-label text-label-sm text-on-surface-variant">Monto contratado (MXN)</dt>
          <dd className="font-mono text-mono-md text-on-surface tabular-nums mt-0.5">
            {formatCurrencyMxn(doc.contractedAmount)}
          </dd>
        </div>
        <div>
          <dt className="font-label text-label-sm text-on-surface-variant">IVA</dt>
          <dd className="font-mono text-mono-md text-on-surface tabular-nums mt-0.5">
            {formatEffectiveVat(doc.contractedAmount, doc.taxAmount)}
          </dd>
        </div>
        <div>
          <dt className="font-label text-label-sm text-on-surface-variant">Fecha de inicio</dt>
          <dd className="font-body text-body-md text-on-surface tabular-nums mt-0.5">
            {formatDateMx(doc.startDate ?? loadedWork.startDate)}
          </dd>
        </div>
        <div>
          <dt className="font-label text-label-sm text-on-surface-variant">Fecha de terminación</dt>
          <dd className="font-body text-body-md text-on-surface tabular-nums mt-0.5">
            {formatDateMx(doc.endDate ?? loadedWork.endDate)}
          </dd>
        </div>
        <div className="sm:col-span-2 lg:col-span-3">
          <dt className="font-label text-label-sm text-on-surface-variant">Descripción</dt>
          <dd className="font-body text-body-md text-on-surface mt-0.5 whitespace-pre-wrap">
            {loadedWork.description || '—'}
          </dd>
        </div>
      </dl>

      {additionalEntries.length > 0 && (
        <div className="bg-surface-card border border-border-subtle rounded p-4 flex flex-col gap-2">
          <h4 className="font-headline text-label-md text-on-surface">Campos adicionales</h4>
          <dl className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-2">
            {additionalEntries.map(([key, value]) => (
              <div key={key}>
                <dt className="font-label text-label-sm text-on-surface-variant">
                  {fieldLabels.get(key) ?? humanizeReferenceKey(key)}
                </dt>
                <dd className="font-body text-body-md text-on-surface mt-0.5">{value}</dd>
              </div>
            ))}
          </dl>
        </div>
      )}
    </div>
  );
}

export function WorksPage() {
  const { account } = useAuthSession();
  const [searchParams, setSearchParams] = useSearchParams();

  const canWrite = hasAllPermissions(account, ['WORKS_WRITE']);
  const canGenerate = hasAllPermissions(account, ['GENERATION_READ']);
  const canReadClients = hasAllPermissions(account, ['CLIENTS_READ']);
  const canConfigDocs = hasAllPermissions(account, ['DOCUMENT_CONFIG_ADMIN']);

  const initialClientParam = searchParams.get('clientId');
  const [searchInput, setSearchInput] = useState('');
  const [appliedQuery, setAppliedQuery] = useState('');
  const [selectedClientId, setSelectedClientId] = useState<string>(initialClientParam ?? '');
  const [clientFilterQuery, setClientFilterQuery] = useState('');
  const [page, setPage] = useState(0);
  const [expandedIds, setExpandedIds] = useState<Set<number>>(() => new Set());

  const pageSize = clientConfig.DEFAULT_PAGE_SIZE;
  const parsedClientId = selectedClientId ? Number(selectedClientId) : undefined;

  const worksQuery = useQuery({
    queryKey: queryKeys.works.list({
      page,
      size: pageSize,
      q: appliedQuery || undefined,
      clientId: parsedClientId && Number.isInteger(parsedClientId) ? parsedClientId : undefined,
    }),
    queryFn: () =>
      listWorks({
        page,
        size: pageSize,
        q: appliedQuery || undefined,
        clientId: parsedClientId && Number.isInteger(parsedClientId) ? parsedClientId : undefined,
      }),
  });

  const clientsQuery = useQuery({
    queryKey: queryKeys.clients.list({
      page: 0,
      size: clientConfig.SELECTOR_PAGE_SIZE,
      q: clientFilterQuery.trim() || undefined,
    }),
    queryFn: () =>
      listClients({
        page: 0,
        size: clientConfig.SELECTOR_PAGE_SIZE,
        q: clientFilterQuery.trim() || undefined,
      }),
    enabled: canReadClients,
  });

  // Consulta /reference-fields SOLO si tiene DOCUMENT_CONFIG_ADMIN (CA-10)
  const fieldsQuery = useQuery({
    queryKey: queryKeys.referenceFields.list({ page: 0, size: 100 }),
    queryFn: () => listReferenceFields({ page: 0, size: 100 }),
    enabled: canConfigDocs,
  });

  const fieldLabels = useMemo(() => {
    const map = new Map<string, string>();
    for (const field of fieldsQuery.data?.items ?? []) {
      map.set(field.key, field.visibleName || field.key);
    }
    return map;
  }, [fieldsQuery.data]);

  const items = worksQuery.data?.items ?? [];
  const total = worksQuery.data?.total ?? 0;
  const hasManyClients = (clientsQuery.data?.total ?? 0) > clientConfig.SELECTOR_PAGE_SIZE;

  function toggleExpand(workId: number) {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(workId)) {
        next.delete(workId);
      } else {
        next.add(workId);
      }
      return next;
    });
  }

  function handleSearchSubmit(event: React.FormEvent) {
    event.preventDefault();
    setPage(0);
    setAppliedQuery(searchInput.trim());
  }

  function handleClientChange(value: string) {
    setSelectedClientId(value);
    setPage(0);
    const next = new URLSearchParams(searchParams);
    if (value) {
      next.set('clientId', value);
    } else {
      next.delete('clientId');
    }
    setSearchParams(next, { replace: true });
  }

  function handleClearFilters() {
    setSearchInput('');
    setAppliedQuery('');
    setSelectedClientId('');
    setClientFilterQuery('');
    setPage(0);
    if (searchParams.has('clientId')) {
      const next = new URLSearchParams(searchParams);
      next.delete('clientId');
      setSearchParams(next, { replace: true });
    }
  }

  const hasActiveFilters = Boolean(appliedQuery || selectedClientId);

  const columns: DataTableColumn<WorkDto>[] = [
    {
      key: 'id',
      header: 'Núm.',
      render: (work) => {
        const isExpanded = expandedIds.has(work.id);
        return (
          <div className="flex items-center gap-2">
            <button
              type="button"
              aria-expanded={isExpanded}
              aria-label={isExpanded ? `Contraer detalle de ${work.name}` : `Expandir detalle de ${work.name}`}
              onClick={(event) => {
                event.stopPropagation();
                toggleExpand(work.id);
              }}
              className="inline-flex items-center justify-center w-6 h-6 rounded text-on-surface-variant hover:bg-surface-hover hover:text-on-surface transition-colors duration-state-change shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-engineering-blue"
            >
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                {isExpanded ? 'expand_more' : 'chevron_right'}
              </span>
            </button>
            <span className="font-mono text-mono-md text-on-surface-variant tabular-nums">#{work.id}</span>
          </div>
        );
      },
    },
    {
      key: 'name',
      header: 'Obra',
      render: (work) => (
        <div className="flex items-center gap-2 flex-wrap min-w-0">
          <span className="font-body text-body-strong text-on-surface truncate">{work.name}</span>
          {work.hasPendingDocs && <StatusBadge tone="warning">Doc. pendiente</StatusBadge>}
          {work.status === 'CANCELLED' && <StatusBadge tone="danger">Cancelada</StatusBadge>}
        </div>
      ),
    },
    {
      key: 'client',
      header: 'Cliente',
      render: (work) => (
        <div className="flex items-center gap-2 flex-wrap">
          <span className="font-body text-body-md text-on-surface">{work.clientName}</span>
          {work.clientDeleted && <StatusBadge tone="danger">Cliente dado de baja</StatusBadge>}
        </div>
      ),
    },
    {
      key: 'updatedAt',
      header: 'Actualización',
      align: 'right',
      render: (work) => (
        <span className="font-body text-label-sm text-on-surface-variant tabular-nums">
          {formatDateMx(work.updatedAt)}
        </span>
      ),
    },
    {
      key: 'actions',
      header: 'Acciones',
      align: 'right',
      render: (work) => (
        <div
          className="inline-flex items-center justify-end gap-2"
          onClick={(event) => event.stopPropagation()}
        >
          {canWrite && (
            <Link
              to={`/obras/${work.id}/editar`}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-border-strong bg-surface-card hover:bg-surface-hover text-on-surface font-label text-label-md transition-colors duration-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-engineering-blue"
            >
              Editar
            </Link>
          )}
          {canGenerate &&
            (work.clientDeleted ? (
              <button
                type="button"
                disabled
                title="El cliente asociado fue dado de baja lógica."
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-primary text-on-primary font-label text-label-md opacity-45 cursor-not-allowed"
              >
                Exportar
              </button>
            ) : (
              <Link
                to={`/obras/${work.id}/generacion`}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-primary hover:bg-primary-hover text-on-primary font-label text-label-md transition-colors duration-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-engineering-blue"
              >
                Exportar
              </Link>
            ))}
        </div>
      ),
    },
  ];

  const errorMessage =
    worksQuery.error instanceof ApiProblemError
      ? worksQuery.error.detail
      : worksQuery.error
        ? 'No se pudo consultar el listado de obras.'
        : null;

  return (
    <div className="flex flex-col flex-1 min-w-0">
      <header className="bg-surface-card border-b border-border-subtle px-6 py-4 flex items-center justify-between gap-4">
        <div className="min-w-0">
          <h1 className="font-headline text-headline-lg text-on-surface">Obras</h1>
          <p className="font-body text-body-md text-on-surface-variant">
            Expedientes de obra, estado documental y acceso a generación.
          </p>
        </div>
        {canWrite && (
          <Link
            to={ROUTES.WORK_NEW}
            className="inline-flex items-center gap-2 px-4 py-2 rounded bg-engineering-blue hover:bg-engineering-blue-hover text-on-primary font-label text-label-md transition-colors duration-state-change shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-engineering-blue focus-visible:ring-offset-1"
          >
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">add</span>
            Registrar obra
          </Link>
        )}
      </header>

      <main className="p-6 flex flex-col gap-4 max-w-6xl w-full">
        <div className="bg-surface-card border border-border-subtle rounded-lg p-4 flex flex-wrap items-end justify-between gap-3">
          <form onSubmit={handleSearchSubmit} className="flex flex-wrap items-end gap-3 flex-1 min-w-[260px]">
            <div className="flex flex-col gap-1 flex-1 min-w-[220px] max-w-sm">
              <label htmlFor="works-search" className="font-label text-label-sm text-on-surface-variant">
                Buscar obra
              </label>
              <input
                id="works-search"
                type="search"
                value={searchInput}
                onChange={(event) => setSearchInput(event.target.value)}
                placeholder="Nombre de obra, cliente o número…"
                className="w-full px-3 py-2 rounded bg-surface-card border border-border-subtle font-body text-body-md text-on-surface placeholder:text-on-surface-variant focus:border-engineering-blue focus:ring-1 focus:ring-engineering-blue focus:outline-none"
              />
            </div>

            {canReadClients && (
              <div className="flex flex-col gap-1 min-w-[210px]">
                <label htmlFor="works-client-filter" className="font-label text-label-sm text-on-surface-variant">
                  Filtrar por cliente
                </label>
                {hasManyClients && (
                  <input
                    type="search"
                    aria-label="Buscar cliente en selector"
                    value={clientFilterQuery}
                    onChange={(event) => setClientFilterQuery(event.target.value)}
                    placeholder="Filtrar lista de clientes…"
                    className="w-full px-2.5 py-1 mb-1 rounded bg-surface-card border border-border-subtle font-body text-label-sm text-on-surface"
                  />
                )}
                <select
                  id="works-client-filter"
                  value={selectedClientId}
                  onChange={(event) => handleClientChange(event.target.value)}
                  className="px-3 py-2 rounded bg-surface-card border border-border-subtle font-body text-body-md text-on-surface focus:border-engineering-blue focus:ring-1 focus:ring-engineering-blue focus:outline-none"
                >
                  <option value="">Todos los clientes</option>
                  {(clientsQuery.data?.items ?? []).map((client) => (
                    <option key={client.id} value={client.id}>
                      {client.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <Button type="submit" variant="secondary">
              Buscar
            </Button>

            {hasActiveFilters && (
              <Button type="button" variant="tertiary" onClick={handleClearFilters}>
                Limpiar filtros
              </Button>
            )}
          </form>

          <StatusBadge tone="neutral" className="tabular-nums">
            {total} {total === 1 ? 'obra' : 'obras'}
          </StatusBadge>
        </div>

        {errorMessage && (
          <FeedbackBanner tone="danger" title="Error al cargar obras">
            {errorMessage}
          </FeedbackBanner>
        )}

        <DataTable<WorkDto>
          ariaLabel="Listado de obras"
          items={items}
          columns={columns}
          getRowKey={(work) => work.id}
          expandedKeys={expandedIds}
          onRowClick={(work) => toggleExpand(work.id)}
          renderExpandedRow={(work) => <WorkExpandedRow work={work} fieldLabels={fieldLabels} />}
          loading={worksQuery.isLoading}
          page={page}
          pageSize={pageSize}
          totalItems={total}
          onPageChange={(nextPage) => setPage(nextPage)}
          emptyState={
            <div className="flex flex-col items-center text-center gap-3 py-4">
              <span className="material-symbols-outlined text-headline-lg text-on-surface-variant" aria-hidden="true">
                folder_open
              </span>
              <div className="flex flex-col gap-1">
                <p className="font-headline text-title-md text-on-surface">
                  {hasActiveFilters ? 'Sin obras que coincidan con los filtros' : 'No hay obras registradas'}
                </p>
                <p className="font-body text-body-md text-on-surface-variant">
                  {hasActiveFilters
                    ? 'Prueba con otro término de búsqueda o limpia los filtros activos.'
                    : 'Registra tu primera obra para gestionar documentación y expedientes.'}
                </p>
              </div>
              {hasActiveFilters ? (
                <Button variant="secondary" onClick={handleClearFilters}>
                  Limpiar filtros
                </Button>
              ) : (
                canWrite && (
                  <Link
                    to={ROUTES.WORK_NEW}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded bg-engineering-blue hover:bg-engineering-blue-hover text-on-primary font-label text-label-md"
                  >
                    Registrar obra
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
