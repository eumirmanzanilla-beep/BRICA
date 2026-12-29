import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ROUTES } from '../../config/clientConfig';
import { ApiProblemError } from '../../core/http/apiProblem';
import { useAuthSession } from '../../core/http/serverSession';
import { hasAllPermissions } from '../../core/navigation/permissions';
import { Button } from '../../core/ui/Button';
import { Card } from '../../core/ui/Card';
import { FeedbackBanner } from '../../core/ui/FeedbackBanner';
import { StatusBadge } from '../../core/ui/StatusBadge';
import { downloadBlob } from '../../shared/fileDownload';
import {
  downloadDraftDocument,
  downloadFinalDocument,
  downloadGenerationZip,
} from '../api/generationApi';
import { useGenerationWorkflow } from '../application/useGenerationWorkflow';

function originLabel(origin: string): string {
  switch (origin) {
    case 'CLIENT':
      return 'Cliente';
    case 'WORK':
      return 'Obra';
    case 'ADDITIONAL':
      return 'Campo adicional';
    default:
      return origin;
  }
}

export function GenerationPage() {
  const { id: rawId } = useParams<{ id: string }>();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { account } = useAuthSession();

  const workId = Number(rawId);
  const isValidId = Number.isInteger(workId) && workId > 0;
  const packageIdParam = searchParams.get('packageId') ? Number(searchParams.get('packageId')) : null;

  const canWriteDraft = hasAllPermissions(account, ['GENERATION_DRAFT_WRITE']);
  const canConfirm = hasAllPermissions(account, ['GENERATION_CONFIRM']);
  const canDownload = hasAllPermissions(account, ['GENERATED_DOCUMENT_DOWNLOAD']);
  const canWriteWorks = hasAllPermissions(account, ['WORKS_WRITE']);
  const canWriteClients = hasAllPermissions(account, ['CLIENTS_WRITE']);

  const workflow = useGenerationWorkflow(
    isValidId ? workId : 0,
    packageIdParam && Number.isInteger(packageIdParam) ? packageIdParam : null,
    canWriteDraft,
  );

  const [conflictIndex, setConflictIndex] = useState(0);
  const [draftSavedMessage, setDraftSavedMessage] = useState<string | null>(null);
  const [actionBusy, setActionBusy] = useState(false);

  useEffect(() => {
    if (conflictIndex >= workflow.conflicts.length) {
      setConflictIndex(0);
    }
  }, [workflow.conflicts.length, conflictIndex]);

  if (!isValidId) {
    return (
      <div className="p-8 max-w-2xl">
        <FeedbackBanner tone="danger" title="Obra inválida">
          El identificador de obra indicado no es válido.
        </FeedbackBanner>
      </div>
    );
  }

  if (workflow.workLoading || workflow.optionsLoading) {
    return (
      <div className="p-8 max-w-4xl">
        <Card className="p-6">
          <p className="font-body text-body-md text-on-surface-variant">Cargando generación documental…</p>
        </Card>
      </div>
    );
  }

  if (workflow.workError || !workflow.work) {
    return (
      <div className="p-8 max-w-3xl flex flex-col gap-4">
        <FeedbackBanner tone="danger" title="No se pudo cargar la obra">
          {workflow.workError instanceof ApiProblemError
            ? workflow.workError.detail
            : 'No fue posible consultar la obra para generar documentación.'}
        </FeedbackBanner>
        <div>
          <Link
            to={ROUTES.WORKS}
            className="inline-flex items-center px-4 py-2 rounded border border-border-strong bg-surface-card text-on-surface font-label text-label-md"
          >
            Volver a Obras
          </Link>
        </div>
      </div>
    );
  }

  const work = workflow.work;
  const currentConflict = workflow.conflicts[conflictIndex] ?? null;
  const hasSelection = workflow.selectedTemplateIds.length > 0;
  const confirmBlocked = !hasSelection || workflow.conflicts.length > 0 || !canConfirm || workflow.resolving;
  const previewBlocked = !hasSelection || (!canWriteDraft && !workflow.selectionMatchesActiveDraft);

  function buildCompleteInRecordHref(origin: string): string | null {
    const returnTo = encodeURIComponent(`/obras/${workId}/generacion`);
    if (origin === 'CLIENT') {
      return canWriteClients ? `/clientes/${work.clientId}?modo=editar&returnTo=${returnTo}` : null;
    }
    return canWriteWorks ? `/obras/${workId}/editar?step=3&returnTo=${returnTo}` : null;
  }

  async function handlePreviewClick() {
    workflow.clearWorkflowError();
    setDraftSavedMessage(null);
    setActionBusy(true);
    try {
      const draft = await workflow.ensureDraft();
      navigate(`/obras/${workId}/previsualizacion?generationId=${draft.id}`);
    } catch (err) {
      if (err instanceof ApiProblemError) {
        setDraftSavedMessage(null);
      }
    } finally {
      setActionBusy(false);
    }
  }

  async function handleSaveDraftClick() {
    workflow.clearWorkflowError();
    setDraftSavedMessage(null);
    const saved = await workflow.saveDraftMutation.mutateAsync();
    setDraftSavedMessage(`Borrador #${saved.id} guardado correctamente.`);
  }

  async function handleCancelClick() {
    if (workflow.activeDraft && canWriteDraft) {
      await workflow.discardMutation.mutateAsync();
    }
    navigate(ROUTES.WORKS);
  }

  const activeForDownloads = workflow.finalizedGeneration ?? (workflow.selectionMatchesActiveDraft ? workflow.activeDraft : null);
  const isFinalized = Boolean(workflow.finalizedGeneration);

  return (
    <div className="flex flex-col flex-1 min-w-0">
      <header className="bg-surface-card border-b border-border-subtle px-6 py-4 flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <h1 className="font-headline text-headline-lg text-on-surface">Generación documental</h1>
            <StatusBadge tone="neutral" className="font-mono tabular-nums">
              Obra #{work.id}
            </StatusBadge>
            {isFinalized && <StatusBadge tone="success">Confirmada</StatusBadge>}
          </div>
          <p className="font-body text-body-md text-on-surface-variant truncate">
            {work.name} · {work.clientName}
          </p>
        </div>
        <Link
          to={ROUTES.WORKS}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded border border-border-strong bg-surface-card hover:bg-surface-hover text-on-surface font-label text-label-md"
        >
          Volver a Obras
        </Link>
      </header>

      <main className="p-6 max-w-6xl w-full flex flex-col gap-5">
        {workflow.autoRefreshedNotice && (
          <FeedbackBanner
            tone="info"
            title="Borrador actualizado"
            onDismiss={workflow.dismissAutoRefreshedNotice}
          >
            {workflow.autoRefreshedNotice}
          </FeedbackBanner>
        )}

        {draftSavedMessage && (
          <FeedbackBanner tone="success" onDismiss={() => setDraftSavedMessage(null)}>
            {draftSavedMessage}
          </FeedbackBanner>
        )}

        {workflow.workflowError && (
          <FeedbackBanner tone="danger" title="Error en generación" onDismiss={workflow.clearWorkflowError}>
            {workflow.workflowError}
          </FeedbackBanner>
        )}

        {isFinalized && workflow.finalizedGeneration && (
          <FeedbackBanner tone="success" title="Generación confirmada y registrada en Historial">
            La emisión #{workflow.finalizedGeneration.id} se guardó de forma inmutable. Puedes descargar los archivos definitivos o consultarlos en Historial.
          </FeedbackBanner>
        )}

        {workflow.options.length === 0 ? (
          <Card className="p-8 text-center flex flex-col items-center gap-3">
            <span className="material-symbols-outlined text-headline-lg text-on-surface-variant" aria-hidden="true">
              inventory_2
            </span>
            <h2 className="font-headline text-title-md text-on-surface">
              Este cliente no tiene paquetes documentales listos
            </h2>
            <p className="font-body text-body-md text-on-surface-variant max-w-lg">
              Para generar documentos, enlaza al menos un paquete confirmado con plantillas vigentes y versión .docx al cliente{' '}
              <strong>{work.clientName}</strong>.
            </p>
            <div className="flex items-center gap-2">
              <Link
                to={ROUTES.WORKS}
                className="inline-flex items-center px-4 py-2 rounded border border-border-strong bg-surface-card text-on-surface font-label text-label-md"
              >
                Volver a Obras
              </Link>
            </div>
          </Card>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-[1fr_380px] gap-6 items-start">
            {/* Selección de paquete y plantillas */}
            <Card className="p-6 flex flex-col gap-5">
              <div className="flex flex-col gap-1.5">
                <label htmlFor="generation-package-select" className="font-label text-label-md text-on-surface">
                  Paquete documental
                </label>
                <select
                  id="generation-package-select"
                  value={workflow.selectedPackage?.id ?? ''}
                  disabled={isFinalized || !canWriteDraft}
                  onChange={(event) => workflow.handleSelectPackage(Number(event.target.value))}
                  className="px-3 py-2 rounded bg-surface-card border border-border-subtle font-body text-body-md text-on-surface focus:border-engineering-blue focus:outline-none disabled:bg-surface"
                >
                  {workflow.options.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {opt.name} ({opt.templates.length} {opt.templates.length === 1 ? 'plantilla' : 'plantillas'})
                    </option>
                  ))}
                </select>
              </div>

              {workflow.selectedPackage && (
                <fieldset className="flex flex-col gap-2">
                  <legend className="font-label text-label-md text-on-surface mb-1">
                    Plantillas .docx a incluir ({workflow.selectedTemplateIds.length} seleccionadas)
                  </legend>
                  <div className="divide-y divide-border-subtle border border-border-subtle rounded">
                    {workflow.selectedPackage.templates.map((tpl) => {
                      const checked = workflow.selectedTemplateIds.includes(tpl.id);
                      return (
                        <label
                          key={tpl.id}
                          className="px-3.5 py-2.5 flex items-center justify-between gap-3 cursor-pointer hover:bg-surface-hover"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <input
                              type="checkbox"
                              checked={checked}
                              disabled={isFinalized || !canWriteDraft}
                              onChange={() => workflow.handleToggleTemplate(tpl.id)}
                            />
                            <span className="font-body text-body-md text-on-surface truncate">{tpl.name}</span>
                          </div>
                          <span className="font-mono text-mono-sm text-on-surface-variant shrink-0">
                            v{tpl.version}
                          </span>
                        </label>
                      );
                    })}
                  </div>
                </fieldset>
              )}

              {!hasSelection && (
                <FeedbackBanner tone="warning">
                  Selecciona al menos una plantilla para previsualizar o confirmar la generación.
                </FeedbackBanner>
              )}

              {/* Acciones del flujo */}
              <div className="pt-4 border-t border-border-subtle flex flex-wrap items-center justify-between gap-3">
                <Button
                  variant="secondary"
                  onClick={handleCancelClick}
                  disabled={workflow.discardMutation.isPending || workflow.confirmMutation.isPending}
                >
                  Cancelar
                </Button>

                <div className="flex flex-wrap items-center gap-2">
                  {canWriteDraft && !isFinalized && (
                    <Button
                      variant="secondary"
                      disabled={!hasSelection || workflow.saveDraftMutation.isPending || workflow.confirmMutation.isPending}
                      loading={workflow.saveDraftMutation.isPending}
                      onClick={handleSaveDraftClick}
                    >
                      Guardar borrador
                    </Button>
                  )}

                  {!isFinalized && (
                    <Button
                      variant="secondary"
                      disabled={previewBlocked || actionBusy || workflow.confirmMutation.isPending}
                      loading={actionBusy}
                      onClick={handlePreviewClick}
                    >
                      Previsualizar
                    </Button>
                  )}

                  {canConfirm && !isFinalized && (
                    <Button
                      variant="primary"
                      disabled={confirmBlocked || workflow.confirmMutation.isPending}
                      loading={workflow.confirmMutation.isPending}
                      onClick={() => workflow.confirmMutation.mutate()}
                    >
                      Confirmar generación
                    </Button>
                  )}
                </div>
              </div>
            </Card>

            {/* Panel de validación y carrusel de errores (D-004b) */}
            <div className="flex flex-col gap-4">
              {workflow.resolving ? (
                <Card className="p-5">
                  <p className="font-body text-body-md text-on-surface-variant">
                    Verificando marcadores contra el registro de la obra y el cliente…
                  </p>
                </Card>
              ) : !hasSelection ? (
                <Card className="p-5">
                  <p className="font-body text-body-md text-on-surface-variant">
                    Marca una o más plantillas para revisar sus campos requeridos.
                  </p>
                </Card>
              ) : workflow.conflicts.length > 0 && currentConflict ? (
                <Card className="p-5 border-danger/40 bg-danger-tint/40 flex flex-col gap-4">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-on-danger-tint">
                      <span className="material-symbols-outlined text-title-md text-danger" aria-hidden="true">
                        error
                      </span>
                      <h2 className="font-headline text-title-md">Errores detectados</h2>
                    </div>
                    <StatusBadge tone="danger" className="tabular-nums">
                      Error {conflictIndex + 1} de {workflow.conflicts.length}
                    </StatusBadge>
                  </div>

                  <div className="bg-surface-card border border-border-subtle rounded p-3.5 flex flex-col gap-1.5">
                    <p className="font-label text-label-sm text-on-surface-variant">
                      Plantilla: <span className="text-on-surface font-bold">{currentConflict.documentName}</span>
                    </p>
                    <p className="font-mono text-mono-md text-on-surface">{`{{${currentConflict.key}}}`}</p>
                    <div className="flex items-center gap-2 flex-wrap">
                      <StatusBadge tone={currentConflict.status === 'INVALID' ? 'danger' : 'warning'}>
                        {currentConflict.status === 'INVALID' ? 'Valor inválido' : 'Dato faltante'}
                      </StatusBadge>
                      <StatusBadge tone="neutral">Origen: {originLabel(currentConflict.origin)}</StatusBadge>
                    </div>
                    {currentConflict.textValue && (
                      <p className="font-body text-label-sm text-on-surface-variant">
                        Valor actual: <span className="font-mono">{currentConflict.textValue}</span>
                      </p>
                    )}
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <Button
                        variant="secondary"
                        disabled={workflow.conflicts.length <= 1}
                        onClick={() =>
                          setConflictIndex((i) => (i - 1 + workflow.conflicts.length) % workflow.conflicts.length)
                        }
                      >
                        Anterior
                      </Button>
                      <Button
                        variant="secondary"
                        disabled={workflow.conflicts.length <= 1}
                        onClick={() => setConflictIndex((i) => (i + 1) % workflow.conflicts.length)}
                      >
                        Siguiente
                      </Button>
                    </div>

                    {(() => {
                      const href = buildCompleteInRecordHref(currentConflict.origin);
                      return href ? (
                        <Link
                          to={href}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded bg-engineering-blue hover:bg-engineering-blue-hover text-on-primary font-label text-label-sm"
                        >
                          Completar en registro
                        </Link>
                      ) : null;
                    })()}
                  </div>
                </Card>
              ) : (
                <Card className="p-5 border-success/35 bg-success-tint flex flex-col gap-2">
                  <div className="flex items-center gap-2 text-on-success-tint">
                    <span className="material-symbols-outlined text-title-md text-success" aria-hidden="true">
                      check_circle
                    </span>
                    <h2 className="font-headline text-title-md">Sin conflictos detectados</h2>
                  </div>
                  <p className="font-body text-body-md text-on-success-tint">
                    Todos los marcadores requeridos tienen valores válidos. Listo para previsualizar o confirmar la generación.
                  </p>
                </Card>
              )}

              {/* Descargas de borrador o definitivos */}
              {activeForDownloads && canDownload && activeForDownloads.documents.length > 0 && (
                <Card className="p-5 flex flex-col gap-3">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="font-headline text-title-md text-on-surface">
                      {isFinalized ? 'Documentos definitivos' : 'Descargas de borrador'}
                    </h2>
                    {isFinalized && activeForDownloads.documents.length > 1 && (
                      <Button
                        variant="primary"
                        onClick={async () => {
                          const dl = await downloadGenerationZip(
                            workId,
                            activeForDownloads.id,
                            activeForDownloads.documents.map((d) => d.id),
                          );
                          downloadBlob(dl.blob, dl.filename ?? `obra_${workId}_emision_${activeForDownloads.id}.zip`);
                        }}
                      >
                        Descargar .zip
                      </Button>
                    )}
                  </div>

                  <ul className="divide-y divide-border-subtle border border-border-subtle rounded">
                    {activeForDownloads.documents.map((doc) => (
                      <li key={doc.id} className="px-3 py-2 flex items-center justify-between gap-2">
                        <span className="font-body text-body-md text-on-surface truncate">
                          {doc.outputName || doc.templateName}
                        </span>
                        <Button
                          variant="secondary"
                          onClick={async () => {
                            const dl = isFinalized
                              ? await downloadFinalDocument(workId, activeForDownloads.id, doc.id)
                              : await downloadDraftDocument(workId, activeForDownloads.id, doc.id);
                            downloadBlob(dl.blob, dl.filename ?? `${doc.templateName}.docx`);
                          }}
                        >
                          Descargar .docx
                        </Button>
                      </li>
                    ))}
                  </ul>
                </Card>
              )}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
