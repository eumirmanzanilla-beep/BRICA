import { useEffect, useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { clientConfig } from '../../config/clientConfig';
import { ApiProblemError } from '../../core/http/apiProblem';
import { queryKeys } from '../../core/http/queryClient';
import { useAuthSession } from '../../core/http/serverSession';
import { hasAllPermissions } from '../../core/navigation/permissions';
import { Button } from '../../core/ui/Button';
import { Card } from '../../core/ui/Card';
import { DocumentPreviewCanvas } from '../../core/ui/DocumentPreviewCanvas';
import { FeedbackBanner } from '../../core/ui/FeedbackBanner';
import { StatusBadge } from '../../core/ui/StatusBadge';
import { downloadBlob } from '../../shared/fileDownload';
import { formatDateTimeMx } from '../../shared/formatters';
import {
  downloadFinalDocument,
  downloadGenerationZip,
  listGlobalHistory,
  previewOutputDocument,
} from '../api/generationApi';
import type { HistoryItemDto } from '../api/generationDtos';

export function HistoryPage() {
  const { account } = useAuthSession();
  const canDownload = hasAllPermissions(account, ['GENERATED_DOCUMENT_DOWNLOAD']);

  const [includeDeleted, setIncludeDeleted] = useState(false);
  const [page, setPage] = useState(0);
  const [selectedHistoryId, setSelectedHistoryId] = useState<number | null>(null);
  const [selectedDocId, setSelectedDocId] = useState<number | null>(null);
  const [downloadError, setDownloadError] = useState<string | null>(null);

  const pageSize = clientConfig.DEFAULT_PAGE_SIZE;

  const historyQuery = useQuery({
    queryKey: queryKeys.generations.history({ page, size: pageSize, includeDeleted }),
    queryFn: () => listGlobalHistory({ page, size: pageSize, includeDeleted }),
  });

  const items: HistoryItemDto[] = useMemo(() => historyQuery.data?.items ?? [], [historyQuery.data]);
  const total = historyQuery.data?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  useEffect(() => {
    const first = items[0];
    if (!first) {
      setSelectedHistoryId(null);
      setSelectedDocId(null);
      return;
    }
    if (!selectedHistoryId || !items.some((item) => item.id === selectedHistoryId)) {
      setSelectedHistoryId(first.id);
      setSelectedDocId(first.documents[0]?.id ?? null);
    }
  }, [items, selectedHistoryId]);

  const selectedItem = useMemo(
    () => items.find((item) => item.id === selectedHistoryId) ?? null,
    [items, selectedHistoryId],
  );

  useEffect(() => {
    if (!selectedItem) {
      setSelectedDocId(null);
      return;
    }
    if (!selectedDocId || !selectedItem.documents.some((d) => d.id === selectedDocId)) {
      setSelectedDocId(selectedItem.documents[0]?.id ?? null);
    }
  }, [selectedItem, selectedDocId]);

  const selectedDoc = useMemo(
    () => selectedItem?.documents.find((d) => d.id === selectedDocId) ?? null,
    [selectedItem, selectedDocId],
  );

  const previewQuery = useQuery({
    queryKey: ['generations', 'output-preview', selectedItem?.workId ?? 0, selectedItem?.id ?? 0, selectedDoc?.id ?? 0],
    queryFn: () => previewOutputDocument(selectedItem!.workId, selectedItem!.id, selectedDoc!.id),
    enabled: Boolean(selectedItem && selectedDoc),
  });

  return (
    <div className="flex flex-col flex-1 min-w-0">
      <header className="bg-surface-card border-b border-border-subtle px-6 py-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-col gap-1">
          <div className="flex items-center gap-2 flex-wrap">
            <h1 className="font-headline text-headline-lg text-on-surface">Historial de generaciones</h1>
            <StatusBadge tone="neutral">
              <span className="material-symbols-outlined text-label-md" aria-hidden="true">lock</span>
              Solo lectura
            </StatusBadge>
          </div>
          <p className="font-body text-body-md text-on-surface-variant">
            Emisiones definitivas registradas de forma inmutable con trazabilidad de obra, paquete y versión.
          </p>
        </div>

        <div className="flex items-center gap-3 flex-wrap">
          <label className="inline-flex items-center gap-2 font-body text-body-md text-on-surface cursor-pointer">
            <input
              type="checkbox"
              checked={includeDeleted}
              onChange={(event) => {
                setIncludeDeleted(event.target.checked);
                setPage(0);
              }}
            />
            <span>Incluir obras dadas de baja lógica</span>
          </label>
          <StatusBadge tone="neutral" className="tabular-nums">
            {total} {total === 1 ? 'emisión' : 'emisiones'}
          </StatusBadge>
        </div>
      </header>

      <main className="p-6 max-w-7xl w-full flex flex-col gap-5">
        {downloadError && (
          <FeedbackBanner tone="danger" onDismiss={() => setDownloadError(null)}>
            {downloadError}
          </FeedbackBanner>
        )}

        {historyQuery.isError && (
          <FeedbackBanner tone="danger" title="Error al cargar historial">
            {historyQuery.error instanceof ApiProblemError
              ? historyQuery.error.detail
              : 'No se pudo consultar el historial de generaciones.'}
          </FeedbackBanner>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-[360px_1fr] gap-6 items-start">
          {/* Maestro de emisiones FINALIZED */}
          <Card className="p-4 flex flex-col gap-3">
            {historyQuery.isLoading ? (
              <p className="font-body text-body-md text-on-surface-variant py-4 text-center">Cargando historial…</p>
            ) : items.length === 0 ? (
              <div className="p-6 text-center flex flex-col items-center gap-2">
                <span className="material-symbols-outlined text-headline-lg text-on-surface-variant" aria-hidden="true">
                  history
                </span>
                <p className="font-headline text-title-md text-on-surface">Sin emisiones definitivas</p>
                <p className="font-body text-label-sm text-on-surface-variant">
                  Las generaciones confirmadas aparecerán aquí de forma permanente.
                </p>
              </div>
            ) : (
              <ul className="flex flex-col gap-2">
                {items.map((item) => {
                  const selected = item.id === selectedHistoryId;
                  return (
                    <li key={item.id}>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedHistoryId(item.id);
                          setSelectedDocId(item.documents[0]?.id ?? null);
                        }}
                        className={`w-full text-left p-3 rounded-md border transition-colors duration-state-change flex flex-col gap-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-engineering-blue ${
                          selected
                            ? 'border-engineering-blue bg-surface-selected'
                            : 'border-border-subtle bg-surface-card hover:bg-surface-hover'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-body text-body-strong text-on-surface truncate">
                            {item.packageName || `Paquete #${item.packageId}`}
                          </span>
                          <span className="font-mono text-mono-sm text-on-surface-variant tabular-nums shrink-0">
                            #{item.id}
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="font-body text-label-sm text-on-surface-variant truncate">
                            Obra #{item.workId} · {item.workName}
                          </span>
                          {item.workDeleted && <StatusBadge tone="danger">Obra dada de baja</StatusBadge>}
                        </div>
                        <div className="flex items-center justify-between gap-2 font-label text-label-sm text-on-surface-variant tabular-nums">
                          <span>{formatDateTimeMx(item.confirmedAt ?? item.updatedAt)}</span>
                          <span>
                            {item.documents.length} {item.documents.length === 1 ? 'doc.' : 'docs.'}
                          </span>
                        </div>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}

            {total > pageSize && (
              <div className="pt-2 border-t border-border-subtle flex items-center justify-between gap-2">
                <span className="font-label text-label-sm text-on-surface-variant tabular-nums">
                  Pág. {page + 1} / {totalPages}
                </span>
                <div className="flex gap-1.5">
                  <Button variant="secondary" disabled={page <= 0} onClick={() => setPage((p) => Math.max(0, p - 1))}>
                    Anterior
                  </Button>
                  <Button variant="secondary" disabled={page + 1 >= totalPages} onClick={() => setPage((p) => p + 1)}>
                    Siguiente
                  </Button>
                </div>
              </div>
            )}
          </Card>

          {/* Detalle solo lectura: documentos emitidos + visor PNG output-preview + descargas */}
          <div className="flex flex-col gap-4 min-w-0">
            {!selectedItem ? (
              <Card className="p-8 text-center">
                <p className="font-body text-body-md text-on-surface-variant">
                  Selecciona una emisión del listado para consultar sus documentos y vista previa.
                </p>
              </Card>
            ) : (
              <>
                <Card className="p-5 flex flex-col gap-3">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h2 className="font-headline text-title-md text-on-surface">
                        {selectedItem.packageName || `Paquete #${selectedItem.packageId}`} · Obra #{selectedItem.workId}
                      </h2>
                      <p className="font-body text-label-sm text-on-surface-variant tabular-nums">
                        {selectedItem.workName} · Emitida {formatDateTimeMx(selectedItem.confirmedAt ?? selectedItem.updatedAt)}
                      </p>
                    </div>
                    {canDownload && selectedItem.documents.length > 0 && (
                      <div className="flex flex-wrap items-center gap-2">
                        {selectedDoc && (
                          <Button
                            variant="secondary"
                            title={`Descargar ${selectedDoc.templateName} (.docx)`}
                            onClick={async () => {
                              setDownloadError(null);
                              try {
                                const dl = await downloadFinalDocument(selectedItem.workId, selectedItem.id, selectedDoc.id);
                                downloadBlob(dl.blob, dl.filename ?? `${selectedDoc.templateName}.docx`);
                              } catch (err) {
                                setDownloadError(
                                  err instanceof ApiProblemError ? err.detail : 'No se pudo descargar el documento.',
                                );
                              }
                            }}
                          >
                            <span className="material-symbols-outlined text-title-md" aria-hidden="true">download</span>
                            Descargar .docx
                          </Button>
                        )}
                        <Button
                          variant="primary"
                          onClick={async () => {
                            setDownloadError(null);
                            try {
                              const dl = await downloadGenerationZip(
                                selectedItem.workId,
                                selectedItem.id,
                                selectedItem.documents.map((d) => d.id),
                              );
                              downloadBlob(
                                dl.blob,
                                dl.filename ?? `obra_${selectedItem.workId}_emision_${selectedItem.id}.zip`,
                              );
                            } catch (err) {
                              setDownloadError(
                                err instanceof ApiProblemError ? err.detail : 'No se pudo descargar el archivo .zip.',
                              );
                            }
                          }}
                        >
                          Descargar .zip
                        </Button>
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap gap-2" role="tablist" aria-label="Documentos emitidos">
                    {selectedItem.documents.map((doc) => {
                      const active = doc.id === selectedDocId;
                      return (
                        <button
                          key={doc.id}
                          type="button"
                          role="tab"
                          aria-selected={active}
                          onClick={() => setSelectedDocId(doc.id)}
                          className={`px-3 py-1.5 rounded border font-label text-label-sm transition-colors duration-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-engineering-blue ${
                            active
                              ? 'bg-primary text-on-primary border-primary'
                              : 'bg-surface-card text-on-surface border-border-subtle hover:bg-surface-hover'
                          }`}
                        >
                          {doc.templateName} (v{doc.version})
                        </button>
                      );
                    })}
                  </div>
                </Card>

                {previewQuery.isError ? (
                  <FeedbackBanner tone="danger" title="No se pudo renderizar la vista previa emitida">
                    {previewQuery.error instanceof ApiProblemError
                      ? previewQuery.error.detail
                      : 'Error al consultar output-preview.'}
                  </FeedbackBanner>
                ) : (
                  <DocumentPreviewCanvas
                    pages={previewQuery.data?.pages ?? []}
                    loading={previewQuery.isLoading}
                    documentTitle={selectedDoc?.templateName ?? 'Documento emitido'}
                  />
                )}
              </>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
