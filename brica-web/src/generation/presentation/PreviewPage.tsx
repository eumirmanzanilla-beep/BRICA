import { useEffect, useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link, Navigate, useParams, useSearchParams } from 'react-router-dom';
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
import { getWork } from '../../works/api/worksApi';
import {
  downloadDraftDocument,
  getGeneration,
  listWorkGenerations,
  previewDraftDocument,
} from '../api/generationApi';

export function PreviewPage() {
  const { id: rawId } = useParams<{ id: string }>();
  const [searchParams] = useSearchParams();
  const { account } = useAuthSession();

  const workId = Number(rawId);
  const isValidWorkId = Number.isInteger(workId) && workId > 0;
  const rawGenId = searchParams.get('generationId');
  const explicitGenId = rawGenId ? Number(rawGenId) : null;
  const hasExplicitGenId = explicitGenId !== null && Number.isInteger(explicitGenId) && explicitGenId > 0;

  const canDownload = hasAllPermissions(account, ['GENERATED_DOCUMENT_DOWNLOAD']);

  const workQuery = useQuery({
    queryKey: queryKeys.works.detail(workId),
    queryFn: () => getWork(workId),
    enabled: isValidWorkId,
  });

  const workGenerationsQuery = useQuery({
    queryKey: queryKeys.generations.workList(workId),
    queryFn: () => listWorkGenerations(workId),
    enabled: isValidWorkId && !hasExplicitGenId,
  });

  const resolvedGenerationId = useMemo(() => {
    if (hasExplicitGenId) {
      return explicitGenId;
    }
    const active = (workGenerationsQuery.data ?? [])
      .filter((g) => g.state === 'DRAFT' || g.state === 'ERROR')
      .sort((a, b) => b.id - a.id);
    return active[0]?.id ?? null;
  }, [hasExplicitGenId, explicitGenId, workGenerationsQuery.data]);

  const generationQuery = useQuery({
    queryKey: queryKeys.generations.detail(workId, resolvedGenerationId ?? 0),
    queryFn: () => getGeneration(workId, resolvedGenerationId!),
    enabled: isValidWorkId && resolvedGenerationId !== null,
  });

  const generation = generationQuery.data?.data ?? null;
  const documents = useMemo(() => generation?.documents ?? [], [generation]);

  const [selectedDocId, setSelectedDocId] = useState<number | null>(null);
  const [userDeselected, setUserDeselected] = useState(false);

  useEffect(() => {
    if (documents.length === 0) {
      setSelectedDocId(null);
      return;
    }
    if (!userDeselected && (selectedDocId === null || !documents.some((d) => d.id === selectedDocId))) {
      setSelectedDocId(documents[0]?.id ?? null);
    }
  }, [documents, selectedDocId, userDeselected]);

  const selectedDoc = useMemo(
    () => documents.find((d) => d.id === selectedDocId) ?? null,
    [documents, selectedDocId],
  );

  const previewQuery = useQuery({
    queryKey: ['generations', 'draft-preview', workId, generation?.id ?? 0, selectedDoc?.id ?? 0],
    queryFn: () => previewDraftDocument(workId, generation!.id, selectedDoc!.id),
    enabled: Boolean(generation && selectedDoc),
  });

  const [downloadError, setDownloadError] = useState<string | null>(null);

  if (!isValidWorkId) {
    return (
      <div className="p-8 max-w-2xl">
        <FeedbackBanner tone="danger" title="Obra inválida">
          El identificador de obra no es válido.
        </FeedbackBanner>
      </div>
    );
  }

  // Reload without ?generationId and no active draft -> redirect to /obras/:id/generacion (CA-22)
  if (!hasExplicitGenId && !workGenerationsQuery.isLoading && resolvedGenerationId === null) {
    return <Navigate to={`/obras/${workId}/generacion`} replace />;
  }

  if (workQuery.isLoading || generationQuery.isLoading || (!hasExplicitGenId && workGenerationsQuery.isLoading)) {
    return (
      <div className="p-8 max-w-4xl">
        <Card className="p-6">
          <p className="font-body text-body-md text-on-surface-variant">Cargando previsualización documental…</p>
        </Card>
      </div>
    );
  }

  const hasConflicts = documents.some((doc) =>
    doc.fields.some((f) => f.status === 'MISSING' || f.status === 'INVALID'),
  );

  const previewError = previewQuery.error;
  const isInvalid409 =
    previewError instanceof ApiProblemError &&
    (previewError.status === 409 || previewError.code === 'GENERATION_VALUES_INVALID');

  async function handleDownloadDraft() {
    if (!generation || !selectedDoc) return;
    setDownloadError(null);
    try {
      const dl = await downloadDraftDocument(workId, generation.id, selectedDoc.id);
      downloadBlob(dl.blob, dl.filename ?? `BORRADOR_${selectedDoc.templateName}.docx`);
    } catch (err) {
      setDownloadError(
        err instanceof ApiProblemError ? err.detail : 'No se pudo descargar el borrador .docx.',
      );
    }
  }

  return (
    <div className="flex flex-col flex-1 min-w-0">
      <header className="bg-surface-card border-b border-border-subtle px-6 py-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-col gap-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <h1 className="font-headline text-headline-lg text-on-surface">Previsualización documental</h1>
            <StatusBadge tone="neutral" className="font-mono tabular-nums">
              Obra #{workId}
            </StatusBadge>
            <StatusBadge tone={hasConflicts ? 'warning' : 'success'}>
              {hasConflicts ? 'Con observaciones' : 'Listo para generar'}
            </StatusBadge>
          </div>
          <p className="font-body text-body-md text-on-surface-variant truncate">
            {workQuery.data?.data.name ?? `Obra #${workId}`} · Borrador #{generation?.id ?? ''}
          </p>
        </div>

        <div className="flex items-center gap-2">
          {selectedDoc && canDownload && !isInvalid409 && (
            <Button variant="secondary" onClick={handleDownloadDraft}>
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">download</span>
              Descargar borrador (.docx)
            </Button>
          )}
          <Link
            to={`/obras/${workId}/generacion`}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded bg-engineering-blue hover:bg-engineering-blue-hover text-on-primary font-label text-label-md"
          >
            Volver a Generación
          </Link>
        </div>
      </header>

      <main className="p-6 max-w-6xl w-full flex flex-col gap-5">
        {downloadError && (
          <FeedbackBanner tone="danger" onDismiss={() => setDownloadError(null)}>
            {downloadError}
          </FeedbackBanner>
        )}

        {/* Carrusel de pestañas desplazable (deseleccionable a estado vacío) */}
        <div
          role="tablist"
          aria-label="Documentos del borrador"
          className="flex items-center gap-2 overflow-x-auto pb-1 border-b border-border-subtle"
        >
          {documents.map((doc) => {
            const active = doc.id === selectedDocId;
            return (
              <button
                key={doc.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  if (active) {
                    setSelectedDocId(null);
                    setUserDeselected(true);
                  } else {
                    setSelectedDocId(doc.id);
                    setUserDeselected(false);
                  }
                }}
                className={`px-3.5 py-2 rounded-t border border-b-0 font-label text-label-md whitespace-nowrap transition-colors duration-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-engineering-blue ${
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

        {!selectedDoc ? (
          <Card className="p-10 text-center flex flex-col items-center gap-2">
            <span className="material-symbols-outlined text-headline-lg text-on-surface-variant" aria-hidden="true">
              preview
            </span>
            <p className="font-headline text-title-md text-on-surface">Ningún documento seleccionado</p>
            <p className="font-body text-body-md text-on-surface-variant">
              Selecciona una pestaña del carrusel superior para renderizar su vista previa compilada.
            </p>
          </Card>
        ) : isInvalid409 ? (
          <FeedbackBanner tone="warning" title="No se puede previsualizar con valores inválidos">
            <div className="flex flex-col gap-2">
              <p>
                {previewError instanceof ApiProblemError
                  ? previewError.detail
                  : 'Existen campos con formato inválido en el registro de la obra o del cliente.'}
              </p>
              <div>
                <Link
                  to={`/obras/${workId}/generacion`}
                  className="inline-flex items-center px-3 py-1.5 rounded bg-engineering-blue text-on-primary font-label text-label-sm"
                >
                  Ir a corregir en Generación
                </Link>
              </div>
            </div>
          </FeedbackBanner>
        ) : previewError ? (
          <FeedbackBanner tone="danger" title="Error al renderizar vista previa">
            {previewError instanceof ApiProblemError
              ? previewError.detail
              : 'No se pudo generar la vista previa PNG del borrador.'}
          </FeedbackBanner>
        ) : (
          <DocumentPreviewCanvas
            pages={previewQuery.data?.pages ?? []}
            loading={previewQuery.isLoading}
            documentTitle={selectedDoc.templateName}
          />
        )}
      </main>
    </div>
  );
}
