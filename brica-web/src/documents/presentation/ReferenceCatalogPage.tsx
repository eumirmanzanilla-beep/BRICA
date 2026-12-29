import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { clientConfig, ROUTES } from '../../config/clientConfig';
import { ApiProblemError } from '../../core/http/apiProblem';
import { queryKeys } from '../../core/http/queryClient';
import { Button } from '../../core/ui/Button';
import { DataTable, type DataTableColumn } from '../../core/ui/DataTable';
import { FeedbackBanner } from '../../core/ui/FeedbackBanner';
import { InlineConfirmBox } from '../../core/ui/InlineConfirmBox';
import { StatusBadge } from '../../core/ui/StatusBadge';
import { deleteReferenceField, listReferenceFields } from '../api/referenceFieldsApi';
import type { ReferenceDataType, ReferenceFieldDto } from '../api/documentDtos';

const TYPE_LABELS: Record<ReferenceDataType, string> = {
  TEXT: 'Texto',
  DATE: 'Fecha',
  AMOUNT: 'Importe (MXN)',
  NUMBER: 'Número',
  EMAIL: 'Correo',
};

export function ReferenceCatalogPage() {
  const queryClient = useQueryClient();
  const [searchInput, setSearchInput] = useState('');
  const [appliedQuery, setAppliedQuery] = useState('');
  const [page, setPage] = useState(0);
  const [confirmDeleteField, setConfirmDeleteField] = useState<ReferenceFieldDto | null>(null);
  const [banner, setBanner] = useState<{ tone: 'info' | 'success' | 'warning' | 'danger'; title?: string; message: string } | null>(
    null,
  );

  const pageSize = clientConfig.DEFAULT_PAGE_SIZE;

  const catalogQuery = useQuery({
    queryKey: queryKeys.referenceFields.list({ page, size: pageSize, q: appliedQuery || undefined }),
    queryFn: () => listReferenceFields({ page, size: pageSize, q: appliedQuery || undefined }),
  });

  const deleteMutation = useMutation({
    mutationFn: (fieldId: number) => deleteReferenceField(fieldId),
    onSuccess: async () => {
      const deletedName = confirmDeleteField?.key ?? '';
      setConfirmDeleteField(null);
      setBanner({
        tone: 'success',
        message: `Campo {{${deletedName}}} eliminado del catálogo.`,
      });
      await queryClient.invalidateQueries({ queryKey: queryKeys.referenceFields.all });
    },
    onError: (error) => {
      setConfirmDeleteField(null);
      if (error instanceof ApiProblemError) {
        setBanner({ tone: 'danger', title: error.title, message: error.detail });
        return;
      }
      setBanner({ tone: 'danger', title: 'Error', message: 'No se pudo eliminar el campo referencial.' });
    },
  });

  const items = catalogQuery.data?.items ?? [];
  const total = catalogQuery.data?.total ?? 0;

  function handleSearch(event: React.FormEvent) {
    event.preventDefault();
    setPage(0);
    setAppliedQuery(searchInput.trim());
  }

  function handleClear() {
    setSearchInput('');
    setAppliedQuery('');
    setPage(0);
  }

  const columns: DataTableColumn<ReferenceFieldDto>[] = [
    {
      key: 'key',
      header: 'Clave marcador',
      render: (field) => (
        <span className="font-mono text-mono-md text-on-surface">{`{{${field.key}}}`}</span>
      ),
    },
    {
      key: 'visibleName',
      header: 'Etiqueta y descripción',
      render: (field) => (
        <div className="flex flex-col gap-0.5 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="font-body text-body-strong text-on-surface">{field.visibleName}</span>
            <StatusBadge tone={field.systemDefined ? 'neutral' : 'accent'}>
              {field.systemDefined ? 'Sistema' : 'Adicional'}
            </StatusBadge>
          </div>
          {field.description && (
            <span className="font-body text-label-sm text-on-surface-variant truncate">{field.description}</span>
          )}
        </div>
      ),
    },
    {
      key: 'type',
      header: 'Tipo',
      render: (field) => (
        <span className="font-label text-label-sm text-on-surface-variant">
          {TYPE_LABELS[field.type] ?? field.type}
        </span>
      ),
    },
    {
      key: 'actions',
      header: 'Acciones',
      align: 'right',
      render: (field) => (
        <div className="inline-flex items-center justify-end gap-2">
          <Link
            to={`/catalogo/${field.id}/editar`}
            className="inline-flex items-center px-2.5 py-1 rounded border border-border-strong bg-surface-card hover:bg-surface-hover text-on-surface font-label text-label-md transition-colors duration-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-engineering-blue"
          >
            Editar
          </Link>
          {field.systemDefined ? (
            <StatusBadge tone="neutral">Protegido</StatusBadge>
          ) : (
            <Button
              variant="tertiary"
              className="text-danger"
              onClick={() => {
                setBanner(null);
                setConfirmDeleteField(field);
              }}
            >
              Eliminar
            </Button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="flex flex-col flex-1 min-w-0">
      <header className="bg-surface-card border-b border-border-subtle px-6 py-4 flex items-center justify-between gap-4">
        <div className="min-w-0">
          <h1 className="font-headline text-headline-lg text-on-surface">Catálogo documental</h1>
          <p className="font-body text-body-md text-on-surface-variant">
            Marcadores {'{{CLAVE}}'} disponibles para las plantillas .docx de BRICA.
          </p>
        </div>
        <Link
          to={ROUTES.CATALOG_NEW}
          className="inline-flex items-center gap-2 px-4 py-2 rounded bg-engineering-blue hover:bg-engineering-blue-hover text-on-primary font-label text-label-md shrink-0"
        >
          <span className="material-symbols-outlined text-title-md" aria-hidden="true">add</span>
          Nuevo campo
        </Link>
      </header>

      <main className="p-6 flex flex-col gap-4 max-w-6xl w-full">
        <div className="bg-surface-card border border-border-subtle rounded-lg p-4 flex flex-wrap items-center justify-between gap-3">
          <form onSubmit={handleSearch} className="flex flex-wrap items-center gap-2 flex-1 min-w-[260px]">
            <label htmlFor="catalog-search" className="sr-only">
              Buscar campos por clave, etiqueta o descripción
            </label>
            <input
              id="catalog-search"
              type="search"
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
              placeholder="Buscar por {{CLAVE}}, etiqueta o descripción…"
              className="flex-1 min-w-[220px] max-w-md px-3 py-2 rounded bg-surface-card border border-border-subtle font-body text-body-md text-on-surface placeholder:text-on-surface-variant focus:border-engineering-blue focus:ring-1 focus:ring-engineering-blue focus:outline-none"
            />
            <Button type="submit" variant="secondary">
              Buscar
            </Button>
            {(appliedQuery || searchInput) && (
              <Button type="button" variant="tertiary" onClick={handleClear}>
                Limpiar filtros
              </Button>
            )}
          </form>

          <StatusBadge tone="neutral" className="tabular-nums">
            {total} {total === 1 ? 'campo' : 'campos'}
          </StatusBadge>
        </div>

        {banner && (
          <FeedbackBanner tone={banner.tone} title={banner.title} onDismiss={() => setBanner(null)}>
            {banner.message}
          </FeedbackBanner>
        )}

        {confirmDeleteField && (
          <InlineConfirmBox
            title={`Eliminar campo {{${confirmDeleteField.key}}}`}
            description="Si el campo está en uso por alguna versión de plantilla, el servidor bloqueará su eliminación."
            confirmLabel="Confirmar eliminación"
            loading={deleteMutation.isPending}
            onCancel={() => setConfirmDeleteField(null)}
            onConfirm={() => deleteMutation.mutate(confirmDeleteField.id)}
          />
        )}

        <DataTable<ReferenceFieldDto>
          ariaLabel="Catálogo de campos referenciales"
          items={items}
          columns={columns}
          getRowKey={(field) => field.id}
          loading={catalogQuery.isLoading}
          page={page}
          pageSize={pageSize}
          totalItems={total}
          onPageChange={setPage}
          emptyState={
            <div className="flex flex-col items-center text-center gap-3 py-4">
              <p className="font-headline text-title-md text-on-surface">
                {appliedQuery ? 'Sin campos que coincidan con la búsqueda' : 'No hay campos registrados'}
              </p>
              {appliedQuery ? (
                <Button variant="secondary" onClick={handleClear}>
                  Limpiar filtros
                </Button>
              ) : (
                <Link
                  to={ROUTES.CATALOG_NEW}
                  className="inline-flex items-center px-4 py-2 rounded bg-engineering-blue text-on-primary font-label text-label-md"
                >
                  Crear campo referencial
                </Link>
              )}
            </div>
          }
        />
      </main>
    </div>
  );
}
