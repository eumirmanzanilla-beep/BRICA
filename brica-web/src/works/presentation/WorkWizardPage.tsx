import { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { getClient, listClients } from '../../clients/api/clientsApi';
import { clientConfig, ROUTES } from '../../config/clientConfig';
import { ApiProblemError } from '../../core/http/apiProblem';
import { queryKeys } from '../../core/http/queryClient';
import { useAuthSession } from '../../core/http/serverSession';
import { hasAllPermissions } from '../../core/navigation/permissions';
import { Button } from '../../core/ui/Button';
import { Card } from '../../core/ui/Card';
import { FeedbackBanner } from '../../core/ui/FeedbackBanner';
import { InputField, SelectField, TextAreaField } from '../../core/ui/InputField';
import { StatusBadge } from '../../core/ui/StatusBadge';
import { listReferenceFields } from '../../documents/api/referenceFieldsApi';
import { downloadBlob } from '../../shared/fileDownload';
import { formatBytes, formatCurrencyMxn, formatDateMx, formatEffectiveVat, suggestVatAmount } from '../../shared/formatters';
import {
  createWork,
  deleteWorkAttachment,
  downloadWorkAttachment,
  getWorkInformation,
  listWorkAttachments,
  updateWorkDocumentName,
  updateWorkInformation,
  uploadWorkAttachment,
} from '../api/worksApi';
import type { WorkAttachmentKind, WorkStatus } from '../api/workDtos';
import { clearWorkWizardDraftStorage, useWorkWizardDraft } from '../application/useWorkWizardDraft';

const STEP_TITLES = [
  '1. Identificación',
  '2. Documentos base',
  '3. Información técnica',
  '4. Paquete documental',
  '5. Confirmar y guardar',
] as const;

function sanitizeReturnTo(raw: string | null): string | null {
  if (!raw) {
    return null;
  }
  const trimmed = raw.trim();
  if (!trimmed.startsWith('/') || trimmed.startsWith('//')) {
    return null;
  }
  return trimmed;
}

function parseOptionalNumber(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed) {
    return null;
  }
  const normalized = trimmed.replace(/,/g, '');
  const parsed = Number(normalized);
  return Number.isFinite(parsed) ? parsed : null;
}

function humanizeKey(key: string): string {
  return key
    .toLowerCase()
    .split('_')
    .filter(Boolean)
    .map((p) => p.charAt(0).toUpperCase() + p.slice(1))
    .join(' ');
}

export function WorkWizardPage() {
  const { id: rawId } = useParams<{ id: string }>();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { account } = useAuthSession();

  const isNew = !rawId;
  const workId = rawId ? Number(rawId) : null;
  const isValidId = isNew || (workId !== null && Number.isInteger(workId) && workId > 0);

  const rawStepParam = Number(searchParams.get('step') ?? '1');
  const initialStep = Number.isInteger(rawStepParam) && rawStepParam >= 1 && rawStepParam <= 5 ? rawStepParam : 1;
  const returnTo = sanitizeReturnTo(searchParams.get('returnTo'));

  const canReadClients = hasAllPermissions(account, ['CLIENTS_READ']);
  const canConfigDocs = hasAllPermissions(account, ['DOCUMENT_CONFIG_ADMIN']);
  const canGenerate = hasAllPermissions(account, ['GENERATION_READ']);

  const {
    step,
    setStep,
    values,
    setValues,
    updateValues,
    pendingFiles,
    setPendingFiles,
    restoredFromStorage,
    needsFileReattachWarning,
    dismissFileReattachWarning,
    resetDraft,
  } = useWorkWizardDraft(isNew, initialStep);

  const [clientSearch, setClientSearch] = useState('');
  const [showOptionalDocFields, setShowOptionalDocFields] = useState(false);
  const [etag, setEtag] = useState<string | null>(null);
  const [initialDocumentName, setInitialDocumentName] = useState('');
  const [clientDeleted, setClientDeleted] = useState(false);
  const [hydratedEditId, setHydratedEditId] = useState<number | null>(null);
  const [stepErrors, setStepErrors] = useState<Record<string, string>>({});
  const [attachmentError, setAttachmentError] = useState<string | null>(null);
  const [banner, setBanner] = useState<{ tone: 'info' | 'success' | 'warning' | 'danger'; title?: string; message: string } | null>(
    null,
  );
  const [conflict412, setConflict412] = useState(false);

  const clientsQuery = useQuery({
    queryKey: queryKeys.clients.list({ page: 0, size: clientConfig.SELECTOR_PAGE_SIZE, q: clientSearch.trim() || undefined }),
    queryFn: () => listClients({ page: 0, size: clientConfig.SELECTOR_PAGE_SIZE, q: clientSearch.trim() || undefined }),
    enabled: isNew && canReadClients,
  });

  const editInfoQuery = useQuery({
    queryKey: queryKeys.works.information(workId ?? 0),
    queryFn: () => getWorkInformation(workId!),
    enabled: !isNew && isValidId && workId !== null,
  });

  const editAttachmentsQuery = useQuery({
    queryKey: queryKeys.works.attachments(workId ?? 0),
    queryFn: () => listWorkAttachments(workId!),
    enabled: !isNew && isValidId && workId !== null,
  });

  const selectedClientQuery = useQuery({
    queryKey: queryKeys.clients.detail(values.clientId ?? 0),
    queryFn: () => getClient(values.clientId!),
    enabled: canReadClients && values.clientId !== null && values.clientId > 0,
  });

  const refFieldsQuery = useQuery({
    queryKey: queryKeys.referenceFields.list({ page: 0, size: 100 }),
    queryFn: () => listReferenceFields({ page: 0, size: 100 }),
    enabled: canConfigDocs,
  });

  useEffect(() => {
    if (!isNew && editInfoQuery.data && hydratedEditId !== editInfoQuery.data.data.work.id) {
      const { work, documentInformation: doc } = editInfoQuery.data.data;
      setValues({
        name: work.name,
        clientId: work.clientId,
        clientName: work.clientName,
        location: work.location ?? '',
        contractNumber: doc.contractNumber ?? '',
        contractor: doc.contractor ?? '',
        status: doc.status,
        contractedAmount: doc.contractedAmount !== null && doc.contractedAmount !== undefined ? String(doc.contractedAmount) : '',
        taxAmount: doc.taxAmount !== null && doc.taxAmount !== undefined ? String(doc.taxAmount) : '',
        taxManuallyEdited: doc.taxAmount !== null && doc.taxAmount !== undefined,
        startDate: doc.startDate ?? work.startDate ?? '',
        endDate: doc.endDate ?? work.endDate ?? '',
        description: work.description ?? '',
        amountBeforeTax: doc.amountBeforeTax !== null && doc.amountBeforeTax !== undefined ? String(doc.amountBeforeTax) : '',
        actualEndDate: doc.actualEndDate ?? '',
        documentName: work.documentName ?? '',
        additionalValues: { ...(doc.additionalValues ?? {}) },
        selectedPackageId: null,
        hadPendingFilesBeforeReload: false,
        createdWorkId: work.id,
      });
      setInitialDocumentName(work.documentName ?? '');
      setClientDeleted(work.clientDeleted);
      setEtag(editInfoQuery.data.etag);
      setHydratedEditId(work.id);
      setConflict412(false);
    }
  }, [isNew, editInfoQuery.data, hydratedEditId, setValues]);

  const readyPackages = useMemo(() => {
    return (selectedClientQuery.data?.data.linkedPackages ?? []).filter((pkg) => pkg.ready);
  }, [selectedClientQuery.data]);

  const additionalFieldDefinitions = useMemo(() => {
    const byKey = new Map<string, { key: string; label: string; type: string; description: string | null }>();
    for (const field of refFieldsQuery.data?.items ?? []) {
      if (field.origin === 'ADDITIONAL') {
        byKey.set(field.key, {
          key: field.key,
          label: field.visibleName || humanizeKey(field.key),
          type: field.type,
          description: field.description,
        });
      }
    }
    for (const existingKey of Object.keys(values.additionalValues)) {
      if (!byKey.has(existingKey)) {
        byKey.set(existingKey, {
          key: existingKey,
          label: humanizeKey(existingKey),
          type: 'TEXT',
          description: null,
        });
      }
    }
    return Array.from(byKey.values());
  }, [refFieldsQuery.data, values.additionalValues]);

  const directUploadMutation = useMutation({
    mutationFn: async ({ kind, file }: { kind: WorkAttachmentKind; file: File }) => {
      return uploadWorkAttachment(workId!, kind, file);
    },
    onSuccess: async () => {
      setAttachmentError(null);
      await queryClient.invalidateQueries({ queryKey: queryKeys.works.attachments(workId!) });
      await queryClient.invalidateQueries({ queryKey: queryKeys.works.all });
    },
    onError: (error) => {
      setAttachmentError(
        error instanceof ApiProblemError ? error.detail : 'No se pudo subir el archivo adjunto.',
      );
    },
  });

  const directDeleteAttachmentMutation = useMutation({
    mutationFn: async (attachmentId: number) => deleteWorkAttachment(workId!, attachmentId),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: queryKeys.works.attachments(workId!) });
      await queryClient.invalidateQueries({ queryKey: queryKeys.works.all });
    },
    onError: (error) => {
      setAttachmentError(
        error instanceof ApiProblemError ? error.detail : 'No se pudo eliminar el archivo adjunto.',
      );
    },
  });

  function validateFileSelection(kind: WorkAttachmentKind, file: File): string | null {
    if (file.size > clientConfig.MAX_UPLOAD_BYTES) {
      return `El archivo "${file.name}" supera el límite máximo de 10 MiB.`;
    }
    const lower = file.name.toLowerCase();
    if (kind === 'CONTRACT' && !(lower.endsWith('.pdf') || lower.endsWith('.docx'))) {
      return 'El contrato debe ser un archivo .pdf o .docx.';
    }
    if (kind === 'BASE_BUDGET' && !(lower.endsWith('.xlsx') || lower.endsWith('.xls') || lower.endsWith('.pdf'))) {
      return 'El presupuesto base debe ser un archivo .xlsx, .xls o .pdf.';
    }
    return null;
  }

  function handleFilePicked(kind: WorkAttachmentKind, file: File | null) {
    setAttachmentError(null);
    if (!file) {
      return;
    }
    const err = validateFileSelection(kind, file);
    if (err) {
      setAttachmentError(err);
      return;
    }
    if (!isNew && workId) {
      directUploadMutation.mutate({ kind, file });
      return;
    }
    if (kind === 'CONTRACT') {
      setPendingFiles((prev) => ({ ...prev, contractFile: file, contractUploaded: false }));
    } else {
      setPendingFiles((prev) => ({ ...prev, budgetFile: file, budgetUploaded: false }));
    }
  }

  function validateStep1(): boolean {
    const errs: Record<string, string> = {};
    if (!values.name.trim()) {
      errs.name = 'El nombre de la obra es obligatorio.';
    }
    if (!values.clientId) {
      errs.clientId = 'Selecciona un cliente para la obra.';
    }
    setStepErrors(errs);
    return Object.keys(errs).length === 0;
  }

  function validateStep3(): boolean {
    const errs: Record<string, string> = {};
    if (values.startDate && values.endDate && values.endDate < values.startDate) {
      errs.endDate = 'La fecha de terminación no puede ser anterior a la fecha de inicio.';
    }
    if (values.contractedAmount.trim() && parseOptionalNumber(values.contractedAmount) === null) {
      errs.contractedAmount = 'Ingresa un monto numérico válido.';
    }
    if (values.taxAmount.trim() && parseOptionalNumber(values.taxAmount) === null) {
      errs.taxAmount = 'Ingresa un monto de IVA válido.';
    }
    if (values.amountBeforeTax.trim() && parseOptionalNumber(values.amountBeforeTax) === null) {
      errs.amountBeforeTax = 'Ingresa un monto antes de IVA válido.';
    }
    setStepErrors(errs);
    return Object.keys(errs).length === 0;
  }

  function handleContinueFrom(currentStep: number) {
    setBanner(null);
    if (currentStep === 1 && !validateStep1()) {
      return;
    }
    if (currentStep === 3 && !validateStep3()) {
      return;
    }
    setStepErrors({});
    setStep(Math.min(5, currentStep + 1));
  }

  function handleContractedAmountChange(rawValue: string) {
    setStepErrors((prev) => ({ ...prev, contractedAmount: '' }));
    if (values.taxManuallyEdited) {
      updateValues({ contractedAmount: rawValue });
      return;
    }
    const suggested = suggestVatAmount(parseOptionalNumber(rawValue));
    updateValues({
      contractedAmount: rawValue,
      taxAmount: suggested !== null ? suggested.toFixed(2) : '',
    });
  }

  const saveMutation = useMutation({
    mutationFn: async () => {
      if (!validateStep1() || !validateStep3()) {
        throw new Error('VALIDATION_BLOCKED');
      }

      const cleanedAdditional: Record<string, string> = {};
      for (const [k, v] of Object.entries(values.additionalValues)) {
        if (v !== undefined && v !== null) {
          cleanedAdditional[k] = v;
        }
      }

      const completePayload = {
        name: values.name.trim(),
        location: values.location.trim() || null,
        description: values.description.trim() || null,
        documentInformation: {
          contractNumber: values.contractNumber.trim() || null,
          contractor: values.contractor.trim() || null,
          contractedAmount: parseOptionalNumber(values.contractedAmount),
          amountBeforeTax: parseOptionalNumber(values.amountBeforeTax),
          taxAmount: parseOptionalNumber(values.taxAmount),
          startDate: values.startDate || null,
          endDate: values.endDate || null,
          actualEndDate: values.actualEndDate || null,
          status: values.status,
          additionalValues: cleanedAdditional,
        },
      };

      let targetWorkId: number;
      let currentEtag: string;

      if (isNew) {
        if (values.createdWorkId) {
          targetWorkId = values.createdWorkId;
          const latest = await getWorkInformation(targetWorkId);
          currentEtag = latest.etag ?? '';
        } else {
          const created = await createWork({
            clientId: values.clientId!,
            name: values.name.trim(),
            location: values.location.trim() || null,
            description: values.description.trim() || null,
            startDate: values.startDate || null,
            endDate: values.endDate || null,
          });
          targetWorkId = created.data.id;
          currentEtag = created.etag ?? '';
          updateValues({ createdWorkId: targetWorkId });
          if (!currentEtag) {
            const latest = await getWorkInformation(targetWorkId);
            currentEtag = latest.etag ?? '';
          }
        }
      } else {
        targetWorkId = workId!;
        currentEtag = etag ?? editInfoQuery.data?.etag ?? '';
      }

      const updatedInfo = await updateWorkInformation(targetWorkId, completePayload, currentEtag);
      let nextEtag = updatedInfo.etag ?? currentEtag;
      setEtag(nextEtag);

      const trimmedDocName = values.documentName.trim();
      const shouldUpdateDocName = isNew
        ? trimmedDocName.length > 0
        : trimmedDocName !== initialDocumentName.trim();

      if (shouldUpdateDocName) {
        const docNameRes = await updateWorkDocumentName(targetWorkId, trimmedDocName, nextEtag);
        nextEtag = docNameRes.etag ?? nextEtag;
        setEtag(nextEtag);
        setInitialDocumentName(trimmedDocName);
      }

      if (isNew) {
        if (pendingFiles.contractFile && !pendingFiles.contractUploaded) {
          await uploadWorkAttachment(targetWorkId, 'CONTRACT', pendingFiles.contractFile);
          setPendingFiles((prev) => ({ ...prev, contractUploaded: true }));
        }
        if (pendingFiles.budgetFile && !pendingFiles.budgetUploaded) {
          await uploadWorkAttachment(targetWorkId, 'BASE_BUDGET', pendingFiles.budgetFile);
          setPendingFiles((prev) => ({ ...prev, budgetUploaded: true }));
        }
      }

      return targetWorkId;
    },
    onSuccess: async (savedWorkId) => {
      if (isNew) {
        clearWorkWizardDraftStorage();
      }
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.works.all }),
        queryClient.invalidateQueries({ queryKey: queryKeys.clients.all }),
        queryClient.invalidateQueries({ queryKey: queryKeys.generations.all }),
      ]);

      if (returnTo) {
        navigate(returnTo);
        return;
      }
      if (values.selectedPackageId && canGenerate && !clientDeleted) {
        navigate(`/obras/${savedWorkId}/generacion?packageId=${values.selectedPackageId}`);
        return;
      }
      navigate(ROUTES.WORKS);
    },
    onError: (error) => {
      if (error instanceof Error && error.message === 'VALIDATION_BLOCKED') {
        setBanner({
          tone: 'danger',
          title: 'Revisa los pasos anteriores',
          message: 'Corrige los campos marcados antes de guardar la obra.',
        });
        return;
      }
      if (error instanceof ApiProblemError) {
        if (error.status === 412 || error.status === 428) {
          setConflict412(true);
          setBanner({
            tone: 'warning',
            title: 'Obra modificada en otra sesión',
            message:
              error.detail ||
              'La obra cambió en el servidor. Tus cambios siguen en pantalla; recarga la versión vigente para continuar.',
          });
          return;
        }
        setBanner({
          tone: 'danger',
          title: error.title,
          message: error.detail,
        });
        return;
      }
      setBanner({
        tone: 'danger',
        title: 'No se pudo completar el guardado',
        message: 'Puedes reintentar; si la obra ya fue registrada, se reanudará sin duplicarla.',
      });
    },
  });

  async function handleReloadLatestEdit() {
    const refetched = await editInfoQuery.refetch();
    if (refetched.data) {
      setHydratedEditId(null);
      setBanner({
        tone: 'info',
        title: 'Versión vigente recargada',
        message: 'Se cargaron los datos más recientes del servidor.',
      });
    }
  }

  function handleCancelWizard() {
    if (isNew) {
      resetDraft();
    }
    navigate(returnTo ?? ROUTES.WORKS);
  }

  if (!isValidId) {
    return (
      <div className="p-8 max-w-2xl">
        <FeedbackBanner tone="danger" title="Obra inválida">
          El identificador de obra indicado no es válido.
        </FeedbackBanner>
      </div>
    );
  }

  if (!isNew && editInfoQuery.isLoading) {
    return (
      <div className="p-8 max-w-4xl">
        <Card className="p-6">
          <p className="font-body text-body-md text-on-surface-variant">Cargando información de la obra…</p>
        </Card>
      </div>
    );
  }

  if (!isNew && editInfoQuery.isError) {
    return (
      <div className="p-8 max-w-3xl flex flex-col gap-4">
        <FeedbackBanner tone="danger" title="No se pudo cargar la obra">
          {editInfoQuery.error instanceof ApiProblemError
            ? editInfoQuery.error.detail
            : 'Ocurrió un error al consultar la obra.'}
        </FeedbackBanner>
        <div>
          <Link
            to={returnTo ?? ROUTES.WORKS}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded border border-border-strong bg-surface-card hover:bg-surface-hover font-label text-label-md text-on-surface"
          >
            Volver a Obras
          </Link>
        </div>
      </div>
    );
  }

  const hasManyClients = (clientsQuery.data?.total ?? 0) > clientConfig.SELECTOR_PAGE_SIZE;
  const existingAttachments = editAttachmentsQuery.data ?? [];
  const selectedPackageObj = readyPackages.find((p) => p.id === values.selectedPackageId) ?? null;

  return (
    <div className="flex flex-col flex-1 min-w-0">
      <header className="bg-surface-card border-b border-border-subtle px-6 py-4 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-headline text-headline-lg text-on-surface">
            {isNew ? 'Registrar obra' : `Editar obra #${workId}`}
          </h1>
          <p className="font-body text-body-md text-on-surface-variant">
            {isNew
              ? 'Asistente guiado en 5 pasos. La obra se registra al confirmar en el Paso 5.'
              : 'Actualiza los documentos base, datos técnicos y campos adicionales de la obra.'}
          </p>
        </div>
        <Button variant="secondary" onClick={handleCancelWizard}>
          Cancelar y volver
        </Button>
      </header>

      <main className="p-6 max-w-5xl w-full flex flex-col gap-6">
        {/* Stepper horizontal sincronizado */}
        <nav aria-label="Progreso del asistente de obra" className="bg-surface-card border border-border-subtle rounded-lg p-4">
          <ol className="grid grid-cols-2 sm:grid-cols-5 gap-2">
            {STEP_TITLES.map((title, index) => {
              const stepNum = index + 1;
              const isCurrent = step === stepNum;
              const isPast = step > stepNum;
              return (
                <li key={title}>
                  <button
                    type="button"
                    aria-current={isCurrent ? 'step' : undefined}
                    onClick={() => setStep(stepNum)}
                    className={`w-full text-left px-3 py-2 rounded border transition-colors duration-state-change font-label text-label-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-engineering-blue ${
                      isCurrent
                        ? 'bg-primary text-on-primary border-primary'
                        : isPast
                          ? 'bg-success-tint text-on-success-tint border-success/30 hover:bg-success-tint/80'
                          : 'bg-surface text-on-surface-variant border-border-subtle hover:bg-surface-hover'
                    }`}
                  >
                    {title}
                  </button>
                </li>
              );
            })}
          </ol>
        </nav>

        {isNew && restoredFromStorage && (
          <FeedbackBanner tone="info" title="Borrador local recuperado">
            Se restauraron los datos capturados previamente en este equipo.
          </FeedbackBanner>
        )}

        {isNew && needsFileReattachWarning && (
          <FeedbackBanner
            tone="warning"
            title="Vuelve a adjuntar tus archivos"
            onDismiss={dismissFileReattachWarning}
          >
            Al recargar la página se conservan los textos del formulario, pero debes volver a seleccionar el contrato o presupuesto en el Paso 2.
          </FeedbackBanner>
        )}

        {banner && (
          <FeedbackBanner
            tone={banner.tone}
            title={banner.title}
            onDismiss={conflict412 ? undefined : () => setBanner(null)}
          >
            <div className="flex flex-col gap-2">
              <p>{banner.message}</p>
              {conflict412 && (
                <div>
                  <Button variant="secondary" onClick={handleReloadLatestEdit}>
                    Recargar versión vigente
                  </Button>
                </div>
              )}
            </div>
          </FeedbackBanner>
        )}

        {/* Paso 1: Identificación */}
        <Card className="p-5 flex flex-col gap-4">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <h2 className="font-headline text-title-md text-on-surface">Paso 1 · Identificación de la obra</h2>
              {step !== 1 && (
                <p className="font-body text-label-sm text-on-surface-variant truncate">
                  {values.name ? `${values.name} · Cliente: ${values.clientName || `#${values.clientId ?? ''}`}` : 'Pendiente de capturar'}
                </p>
              )}
            </div>
            {step !== 1 && (
              <Button variant="secondary" onClick={() => setStep(1)}>
                Cambiar
              </Button>
            )}
          </div>

          {step === 1 && (
            <div className="flex flex-col gap-4 pt-2 border-t border-border-subtle">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <InputField
                  label="Nombre de la obra"
                  requiredMark
                  value={values.name}
                  onChange={(event) => {
                    updateValues({ name: event.target.value });
                    setStepErrors((prev) => ({ ...prev, name: '' }));
                  }}
                  placeholder="Ej. Pavimentación Av. Juárez Tramo Norte"
                  error={stepErrors.name || undefined}
                />

                {isNew ? (
                  <div className="flex flex-col gap-1.5">
                    {hasManyClients && (
                      <InputField
                        label="Filtrar lista de clientes"
                        value={clientSearch}
                        onChange={(event) => setClientSearch(event.target.value)}
                        placeholder="Buscar cliente por nombre…"
                      />
                    )}
                    <SelectField
                      label="Cliente"
                      requiredMark
                      value={values.clientId ? String(values.clientId) : ''}
                      onChange={(event) => {
                        const chosenId = event.target.value ? Number(event.target.value) : null;
                        const found = (clientsQuery.data?.items ?? []).find((c) => c.id === chosenId);
                        updateValues({
                          clientId: chosenId,
                          clientName: found?.name ?? '',
                          selectedPackageId: null,
                        });
                        setStepErrors((prev) => ({ ...prev, clientId: '' }));
                      }}
                      error={stepErrors.clientId || undefined}
                    >
                      <option value="">Selecciona un cliente…</option>
                      {(clientsQuery.data?.items ?? []).map((client) => (
                        <option key={client.id} value={client.id}>
                          {client.name}
                        </option>
                      ))}
                    </SelectField>
                  </div>
                ) : (
                  <InputField
                    label="Cliente"
                    requiredMark
                    value={values.clientName || `Cliente #${values.clientId ?? ''}`}
                    readOnly
                    disabled
                    hint="El cliente no puede cambiarse al editar una obra existente."
                  />
                )}
              </div>

              <div className="flex justify-end">
                <Button variant="primary" onClick={() => handleContinueFrom(1)}>
                  Continuar al Paso 2
                </Button>
              </div>
            </div>
          )}
        </Card>

        {/* Paso 2: Documentos base */}
        <Card className="p-5 flex flex-col gap-4">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <h2 className="font-headline text-title-md text-on-surface">Paso 2 · Documentos base (Contrato y Presupuesto)</h2>
              {step !== 2 && (
                <p className="font-body text-label-sm text-on-surface-variant truncate">
                  {isNew
                    ? [
                        pendingFiles.contractFile ? `Contrato: ${pendingFiles.contractFile.name}` : null,
                        pendingFiles.budgetFile ? `Presupuesto: ${pendingFiles.budgetFile.name}` : null,
                      ]
                        .filter(Boolean)
                        .join(' · ') || 'Opcional (la obra quedará marcada como Doc. pendiente si omites ambos)'
                    : `${existingAttachments.length} ${existingAttachments.length === 1 ? 'adjunto registrado' : 'adjuntos registrados'}`}
                </p>
              )}
            </div>
            {step !== 2 && (
              <Button variant="secondary" onClick={() => setStep(2)}>
                Cambiar
              </Button>
            )}
          </div>

          {step === 2 && (
            <div className="flex flex-col gap-4 pt-2 border-t border-border-subtle">
              {clientDeleted && (
                <FeedbackBanner tone="warning" title="Cliente dado de baja">
                  No se pueden cargar nuevos adjuntos porque el cliente de esta obra fue dado de baja lógica.
                </FeedbackBanner>
              )}

              {attachmentError && (
                <FeedbackBanner tone="danger" onDismiss={() => setAttachmentError(null)}>
                  {attachmentError}
                </FeedbackBanner>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="p-4 rounded border border-border-subtle bg-surface/50 flex flex-col gap-2">
                  <label htmlFor="work-contract-file" className="font-label text-label-md text-on-surface">
                    Contrato (.pdf, .docx · máx. 10 MiB)
                  </label>
                  <input
                    id="work-contract-file"
                    type="file"
                    accept=".pdf,.docx"
                    disabled={clientDeleted || directUploadMutation.isPending}
                    onChange={(event) => handleFilePicked('CONTRACT', event.target.files?.[0] ?? null)}
                    className="font-body text-label-sm text-on-surface"
                  />
                  {isNew && pendingFiles.contractFile && (
                    <div className="flex items-center justify-between gap-2 text-label-sm text-on-surface-variant">
                      <span className="truncate">
                        {pendingFiles.contractFile.name} ({formatBytes(pendingFiles.contractFile.size)})
                      </span>
                      <Button
                        variant="tertiary"
                        onClick={() => setPendingFiles((prev) => ({ ...prev, contractFile: null, contractUploaded: false }))}
                      >
                        Quitar
                      </Button>
                    </div>
                  )}
                </div>

                <div className="p-4 rounded border border-border-subtle bg-surface/50 flex flex-col gap-2">
                  <label htmlFor="work-budget-file" className="font-label text-label-md text-on-surface">
                    Presupuesto base (.xlsx, .xls, .pdf · máx. 10 MiB)
                  </label>
                  <input
                    id="work-budget-file"
                    type="file"
                    accept=".xlsx,.xls,.pdf"
                    disabled={clientDeleted || directUploadMutation.isPending}
                    onChange={(event) => handleFilePicked('BASE_BUDGET', event.target.files?.[0] ?? null)}
                    className="font-body text-label-sm text-on-surface"
                  />
                  {isNew && pendingFiles.budgetFile && (
                    <div className="flex items-center justify-between gap-2 text-label-sm text-on-surface-variant">
                      <span className="truncate">
                        {pendingFiles.budgetFile.name} ({formatBytes(pendingFiles.budgetFile.size)})
                      </span>
                      <Button
                        variant="tertiary"
                        onClick={() => setPendingFiles((prev) => ({ ...prev, budgetFile: null, budgetUploaded: false }))}
                      >
                        Quitar
                      </Button>
                    </div>
                  )}
                </div>
              </div>

              {!isNew && existingAttachments.length > 0 && (
                <div className="flex flex-col gap-2">
                  <h3 className="font-label text-label-md text-on-surface">Adjuntos actuales</h3>
                  <ul className="divide-y divide-border-subtle border border-border-subtle rounded">
                    {existingAttachments.map((att) => (
                      <li key={att.id} className="px-3.5 py-2.5 flex items-center justify-between gap-3">
                        <div className="min-w-0 flex items-center gap-2">
                          <StatusBadge tone="neutral">
                            {att.kind === 'CONTRACT' ? 'Contrato' : 'Presupuesto'}
                          </StatusBadge>
                          <span className="font-body text-body-md text-on-surface truncate">{att.originalName}</span>
                          <span className="font-label text-label-sm text-on-surface-variant tabular-nums">
                            {formatBytes(att.sizeBytes)}
                          </span>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <Button
                            variant="tertiary"
                            onClick={async () => {
                              const dl = await downloadWorkAttachment(workId!, att.id);
                              downloadBlob(dl.blob, dl.filename ?? att.originalName);
                            }}
                          >
                            Descargar
                          </Button>
                          {!clientDeleted && (
                            <Button
                              variant="tertiary"
                              onClick={() => directDeleteAttachmentMutation.mutate(att.id)}
                              disabled={directDeleteAttachmentMutation.isPending}
                            >
                              Eliminar
                            </Button>
                          )}
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="flex items-center justify-between pt-2">
                <Button variant="secondary" onClick={() => setStep(1)}>
                  Anterior
                </Button>
                <Button variant="primary" onClick={() => handleContinueFrom(2)}>
                  Continuar al Paso 3
                </Button>
              </div>
            </div>
          )}
        </Card>

        {/* Paso 3: Información técnica */}
        <Card className="p-5 flex flex-col gap-4">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <h2 className="font-headline text-title-md text-on-surface">Paso 3 · Información técnica y económica</h2>
              {step !== 3 && (
                <p className="font-body text-label-sm text-on-surface-variant truncate">
                  {[
                    values.contractNumber ? `Contrato ${values.contractNumber}` : null,
                    values.contractedAmount ? `Monto ${formatCurrencyMxn(parseOptionalNumber(values.contractedAmount))}` : null,
                    values.taxAmount ? `IVA ${formatEffectiveVat(parseOptionalNumber(values.contractedAmount), parseOptionalNumber(values.taxAmount))}` : null,
                  ]
                    .filter(Boolean)
                    .join(' · ') || 'Datos técnicos opcionales o pendientes'}
                </p>
              )}
            </div>
            {step !== 3 && (
              <Button variant="secondary" onClick={() => setStep(3)}>
                Cambiar
              </Button>
            )}
          </div>

          {step === 3 && (
            <div className="flex flex-col gap-5 pt-2 border-t border-border-subtle">
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                <InputField
                  label="Ubicación"
                  value={values.location}
                  onChange={(event) => updateValues({ location: event.target.value })}
                  placeholder="Ej. Ciudad de México"
                />
                <InputField
                  label="Número de contrato"
                  value={values.contractNumber}
                  onChange={(event) => updateValues({ contractNumber: event.target.value })}
                  placeholder="Ej. OP-2026-041"
                />
                <InputField
                  label="Contratista"
                  value={values.contractor}
                  onChange={(event) => updateValues({ contractor: event.target.value })}
                  placeholder="Razón social del contratista"
                />
                <SelectField
                  label="Estado de la obra"
                  value={values.status}
                  onChange={(event) => updateValues({ status: event.target.value as WorkStatus })}
                >
                  <option value="IN_PROGRESS">En curso</option>
                  <option value="COMPLETED">Concluida</option>
                  <option value="ON_HOLD">En pausa</option>
                  {values.status === 'CANCELLED' && <option value="CANCELLED">Cancelada</option>}
                </SelectField>
                <InputField
                  label="Monto contratado (MXN)"
                  inputMode="decimal"
                  value={values.contractedAmount}
                  onChange={(event) => handleContractedAmountChange(event.target.value)}
                  placeholder="Ej. 485000.00"
                  error={stepErrors.contractedAmount || undefined}
                />
                <InputField
                  label="IVA (16% MXN)"
                  inputMode="decimal"
                  value={values.taxAmount}
                  onChange={(event) => {
                    updateValues({ taxAmount: event.target.value, taxManuallyEdited: true });
                    setStepErrors((prev) => ({ ...prev, taxAmount: '' }));
                  }}
                  placeholder="Se sugiere al 16%"
                  hint="Sugerido automáticamente al 16% del monto contratado; puedes editarlo."
                  error={stepErrors.taxAmount || undefined}
                />
                <InputField
                  label="Fecha de inicio"
                  type="date"
                  value={values.startDate}
                  onChange={(event) => {
                    updateValues({ startDate: event.target.value });
                    setStepErrors((prev) => ({ ...prev, endDate: '' }));
                  }}
                />
                <InputField
                  label="Fecha de terminación"
                  type="date"
                  value={values.endDate}
                  onChange={(event) => {
                    updateValues({ endDate: event.target.value });
                    setStepErrors((prev) => ({ ...prev, endDate: '' }));
                  }}
                  error={stepErrors.endDate || undefined}
                />
              </div>

              <TextAreaField
                label="Descripción de la obra"
                value={values.description}
                onChange={(event) => updateValues({ description: event.target.value })}
                placeholder="Alcance general de los trabajos…"
              />

              {/* Bloque plegable discreto: Campos documentales opcionales */}
              <div className="border-t border-border-subtle pt-3">
                <button
                  type="button"
                  aria-expanded={showOptionalDocFields}
                  onClick={() => setShowOptionalDocFields((prev) => !prev)}
                  className="inline-flex items-center gap-1.5 font-label text-label-md text-on-surface-variant hover:text-on-surface rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-engineering-blue"
                >
                  <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                    {showOptionalDocFields ? 'expand_more' : 'chevron_right'}
                  </span>
                  Campos documentales opcionales
                </button>
                {showOptionalDocFields && (
                  <div className="mt-3 grid grid-cols-1 md:grid-cols-3 gap-4">
                    <InputField
                      label="Monto antes de IVA (MXN)"
                      inputMode="decimal"
                      value={values.amountBeforeTax}
                      onChange={(event) => {
                        updateValues({ amountBeforeTax: event.target.value });
                        setStepErrors((prev) => ({ ...prev, amountBeforeTax: '' }));
                      }}
                      error={stepErrors.amountBeforeTax || undefined}
                    />
                    <InputField
                      label="Fecha de terminación real"
                      type="date"
                      value={values.actualEndDate}
                      onChange={(event) => updateValues({ actualEndDate: event.target.value })}
                    />
                    <InputField
                      label="Denominación documental de la obra"
                      value={values.documentName}
                      onChange={(event) => updateValues({ documentName: event.target.value })}
                      placeholder="Nombre extendido para plantillas"
                    />
                  </div>
                )}
              </div>

              {/* Bloque dinámico: Campos adicionales */}
              {additionalFieldDefinitions.length > 0 && (
                <div className="border-t border-border-subtle pt-4 flex flex-col gap-3">
                  <h3 className="font-headline text-title-md text-on-surface">Campos adicionales</h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {additionalFieldDefinitions.map((field) => (
                      <InputField
                        key={field.key}
                        label={field.label}
                        type={field.type === 'DATE' ? 'date' : field.type === 'EMAIL' ? 'email' : 'text'}
                        inputMode={field.type === 'NUMBER' || field.type === 'AMOUNT' ? 'decimal' : undefined}
                        value={values.additionalValues[field.key] ?? ''}
                        hint={field.description ?? undefined}
                        onChange={(event) =>
                          updateValues({
                            additionalValues: {
                              ...values.additionalValues,
                              [field.key]: event.target.value,
                            },
                          })
                        }
                      />
                    ))}
                  </div>
                </div>
              )}

              <div className="flex items-center justify-between pt-2">
                <Button variant="secondary" onClick={() => setStep(2)}>
                  Anterior
                </Button>
                <Button variant="primary" onClick={() => handleContinueFrom(3)}>
                  Continuar al Paso 4
                </Button>
              </div>
            </div>
          )}
        </Card>

        {/* Paso 4: Paquete documental */}
        <Card className="p-5 flex flex-col gap-4">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <h2 className="font-headline text-title-md text-on-surface">Paso 4 · Paquete documental</h2>
              {step !== 4 && (
                <p className="font-body text-label-sm text-on-surface-variant truncate">
                  {selectedPackageObj
                    ? `Paquete seleccionado: ${selectedPackageObj.name}`
                    : readyPackages.length === 0
                      ? 'Sin paquetes listos (podrás guardar y generar después)'
                      : 'Sin paquete seleccionado'}
                </p>
              )}
            </div>
            {step !== 4 && (
              <Button variant="secondary" onClick={() => setStep(4)}>
                Cambiar
              </Button>
            )}
          </div>

          {step === 4 && (
            <div className="flex flex-col gap-4 pt-2 border-t border-border-subtle">
              {!values.clientId ? (
                <FeedbackBanner tone="warning">
                  Selecciona primero un cliente en el Paso 1 para consultar sus paquetes documentales listos.
                </FeedbackBanner>
              ) : selectedClientQuery.isLoading ? (
                <p className="font-body text-body-md text-on-surface-variant">Consultando paquetes del cliente…</p>
              ) : readyPackages.length === 0 ? (
                <FeedbackBanner tone="info" title="Este cliente no tiene paquetes listos todavía">
                  Puedes guardar la obra sin bloquear el alta y configurar o enlazar paquetes documentales posteriormente.
                </FeedbackBanner>
              ) : (
                <fieldset className="flex flex-col gap-2">
                  <legend className="font-label text-label-md text-on-surface mb-1">
                    Selecciona un paquete listo para abrir generación al guardar (opcional)
                  </legend>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {readyPackages.map((pkg) => {
                      const checked = values.selectedPackageId === pkg.id;
                      return (
                        <label
                          key={pkg.id}
                          className={`p-4 rounded-md border cursor-pointer flex items-start gap-3 transition-colors duration-state-change ${
                            checked
                              ? 'border-engineering-blue bg-primary-tint'
                              : 'border-border-subtle bg-surface-card hover:bg-surface-hover'
                          }`}
                        >
                          <input
                            type="radio"
                            name="work-package-choice"
                            checked={checked}
                            onChange={() => updateValues({ selectedPackageId: pkg.id })}
                            className="mt-1"
                          />
                          <div className="flex flex-col gap-1">
                            <span className="font-body text-body-strong text-on-surface">{pkg.name}</span>
                            <span className="font-label text-label-sm text-on-surface-variant tabular-nums">
                              {pkg.activeTemplateCount} {pkg.activeTemplateCount === 1 ? 'plantilla vigente' : 'plantillas vigentes'}
                            </span>
                          </div>
                        </label>
                      );
                    })}
                  </div>
                  {values.selectedPackageId && (
                    <div>
                      <Button variant="tertiary" onClick={() => updateValues({ selectedPackageId: null })}>
                        Guardar sin abrir generación todavía
                      </Button>
                    </div>
                  )}
                </fieldset>
              )}

              <div className="flex items-center justify-between pt-2">
                <Button variant="secondary" onClick={() => setStep(3)}>
                  Anterior
                </Button>
                <Button variant="primary" onClick={() => handleContinueFrom(4)}>
                  Continuar al Paso 5
                </Button>
              </div>
            </div>
          )}
        </Card>

        {/* Paso 5: Confirmar y guardar */}
        <Card className="p-5 flex flex-col gap-4">
          <h2 className="font-headline text-title-md text-on-surface">Paso 5 · Resumen y guardado</h2>

          {step === 5 && (
            <div className="flex flex-col gap-4 pt-2 border-t border-border-subtle">
              <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-surface p-4 rounded border border-border-subtle">
                <div>
                  <dt className="font-label text-label-sm text-on-surface-variant">Obra</dt>
                  <dd className="font-body text-body-strong text-on-surface">{values.name || '—'}</dd>
                </div>
                <div>
                  <dt className="font-label text-label-sm text-on-surface-variant">Cliente</dt>
                  <dd className="font-body text-body-md text-on-surface">{values.clientName || '—'}</dd>
                </div>
                <div>
                  <dt className="font-label text-label-sm text-on-surface-variant">Monto contratado / IVA</dt>
                  <dd className="font-mono text-mono-md text-on-surface tabular-nums">
                    {formatCurrencyMxn(parseOptionalNumber(values.contractedAmount))} · IVA{' '}
                    {formatEffectiveVat(parseOptionalNumber(values.contractedAmount), parseOptionalNumber(values.taxAmount))}
                  </dd>
                </div>
                <div>
                  <dt className="font-label text-label-sm text-on-surface-variant">Fechas</dt>
                  <dd className="font-body text-body-md text-on-surface tabular-nums">
                    {formatDateMx(values.startDate)} — {formatDateMx(values.endDate)}
                  </dd>
                </div>
              </dl>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                <Button variant="secondary" onClick={() => setStep(4)} disabled={saveMutation.isPending}>
                  Anterior
                </Button>
                <Button
                  variant="primary"
                  loading={saveMutation.isPending}
                  onClick={() => saveMutation.mutate()}
                >
                  {isNew
                    ? values.selectedPackageId && canGenerate
                      ? 'Guardar obra y abrir generación'
                      : 'Guardar obra'
                    : returnTo
                      ? 'Guardar cambios y regresar'
                      : 'Guardar cambios'}
                </Button>
              </div>
            </div>
          )}
        </Card>
      </main>
    </div>
  );
}
