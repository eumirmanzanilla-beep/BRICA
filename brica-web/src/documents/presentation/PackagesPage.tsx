import { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useSearchParams } from 'react-router-dom';
import { listClients } from '../../clients/api/clientsApi';
import { clientConfig } from '../../config/clientConfig';
import { ApiProblemError, type TemplateDiagnostic } from '../../core/http/apiProblem';
import { queryKeys } from '../../core/http/queryClient';
import { useAuthSession } from '../../core/http/serverSession';
import { hasAllPermissions } from '../../core/navigation/permissions';
import { Button } from '../../core/ui/Button';
import { Card } from '../../core/ui/Card';
import { FeedbackBanner } from '../../core/ui/FeedbackBanner';
import { InlineConfirmBox } from '../../core/ui/InlineConfirmBox';
import { InputField } from '../../core/ui/InputField';
import { StatusBadge } from '../../core/ui/StatusBadge';
import { saveBlobAs } from '../../shared/fileDownload';
import { formatDateTimeMx } from '../../shared/formatters';
import {
  changeTemplateVersionAvailability,
  createPackage,
  createPackageTemplate,
  deletePackage,
  deleteTemplate,
  deleteTemplateVersion,
  downloadTemplateVersionFile,
  listPackages,
  listTemplateVersions,
  pinPackage,
  registerTemplateVersionDirect,
  renameTemplateVersion,
  updatePackage,
  updatePackageClients,
  updateTemplate,
} from '../api/packagesApi';
import type { DocumentPackageDto, PackageTemplateDto, TemplateVersionDto } from '../api/documentDtos';

function packageEtag(pkg: DocumentPackageDto): string {
  return `"${pkg.revision}"`;
}

function generateConfirmationUuid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return '00000000-0000-4000-8000-000000000000'.replace(/[08]/g, () =>
    Math.floor(Math.random() * 16).toString(16),
  );
}

export function PackagesPage() {
  const { account } = useAuthSession();
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();

  const canReadClients = hasAllPermissions(account, ['CLIENTS_READ']);
  const clientFilterParam = searchParams.get('clientId');
  const parsedClientFilter = clientFilterParam ? Number(clientFilterParam) : undefined;

  const [searchInput, setSearchInput] = useState('');
  const [appliedQuery, setAppliedQuery] = useState('');
  const [page, setPage] = useState(0);

  const [selectedPackageId, setSelectedPackageId] = useState<number | null>(null);
  const [selectedTemplateId, setSelectedTemplateId] = useState<number | null>(null);
  const [selectedVersionNumber, setSelectedVersionNumber] = useState<number | null>(null);

  // Inline create/edit states
  const [showNewPackageForm, setShowNewPackageForm] = useState(false);
  const [newPackageName, setNewPackageName] = useState('');
  const [editingPackageId, setEditingPackageId] = useState<number | null>(null);
  const [editingPackageName, setEditingPackageName] = useState('');
  const [confirmDeletePackageId, setConfirmDeletePackageId] = useState<number | null>(null);

  const [showNewTemplateForm, setShowNewTemplateForm] = useState(false);
  const [newTemplateName, setNewTemplateName] = useState('');
  const [editingTemplateId, setEditingTemplateId] = useState<number | null>(null);
  const [editingTemplateName, setEditingTemplateName] = useState('');
  const [confirmDeleteTemplateId, setConfirmDeleteTemplateId] = useState<number | null>(null);

  const [clientSelectorQuery, setClientSelectorQuery] = useState('');
  const [clientToLinkId, setClientToLinkId] = useState('');

  const [showNewVersionForm, setShowNewVersionForm] = useState(false);
  const [newVersionName, setNewVersionName] = useState('');
  const [newVersionFile, setNewVersionFile] = useState<File | null>(null);
  const [uploadDiagnostics, setUploadDiagnostics] = useState<TemplateDiagnostic[]>([]);

  const [renamingVersionNumber, setRenamingVersionNumber] = useState<number | null>(null);
  const [renamingVersionText, setRenamingVersionText] = useState('');
  const [confirmDeleteVersionNumber, setConfirmDeleteVersionNumber] = useState<number | null>(null);

  const [banner, setBanner] = useState<{ tone: 'info' | 'success' | 'warning' | 'danger'; title?: string; message: string } | null>(
    null,
  );

  const pageSize = clientConfig.DEFAULT_PAGE_SIZE;

  const packagesQuery = useQuery({
    queryKey: queryKeys.packages.list({
      page,
      size: pageSize,
      clientId: parsedClientFilter && Number.isInteger(parsedClientFilter) ? parsedClientFilter : undefined,
      q: appliedQuery || undefined,
    }),
    queryFn: () =>
      listPackages({
        page,
        size: pageSize,
        clientId: parsedClientFilter && Number.isInteger(parsedClientFilter) ? parsedClientFilter : undefined,
        q: appliedQuery || undefined,
      }),
  });

  const clientsQuery = useQuery({
    queryKey: queryKeys.clients.list({
      page: 0,
      size: clientConfig.SELECTOR_PAGE_SIZE,
      q: clientSelectorQuery.trim() || undefined,
    }),
    queryFn: () =>
      listClients({
        page: 0,
        size: clientConfig.SELECTOR_PAGE_SIZE,
        q: clientSelectorQuery.trim() || undefined,
      }),
    enabled: canReadClients,
  });

  const packages = useMemo(() => packagesQuery.data?.items ?? [], [packagesQuery.data]);
  const totalPackages = packagesQuery.data?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(totalPackages / pageSize));

  useEffect(() => {
    const first = packages[0];
    if (!first) {
      setSelectedPackageId(null);
      setSelectedTemplateId(null);
      return;
    }
    if (!selectedPackageId || !packages.some((p) => p.id === selectedPackageId)) {
      setSelectedPackageId(first.id);
      const firstActiveTemplate = first.templates.find((t) => !t.deleted) ?? null;
      setSelectedTemplateId(firstActiveTemplate?.id ?? null);
    }
  }, [packages, selectedPackageId]);

  const selectedPackage = useMemo(
    () => packages.find((p) => p.id === selectedPackageId) ?? null,
    [packages, selectedPackageId],
  );

  const activeTemplates = useMemo(
    () => (selectedPackage?.templates ?? []).filter((t) => !t.deleted),
    [selectedPackage],
  );

  useEffect(() => {
    const firstTpl = activeTemplates[0];
    if (!selectedPackage || !firstTpl) {
      setSelectedTemplateId(null);
      return;
    }
    if (!selectedTemplateId || !activeTemplates.some((t) => t.id === selectedTemplateId)) {
      setSelectedTemplateId(firstTpl.id);
    }
  }, [selectedPackage, activeTemplates, selectedTemplateId]);

  const selectedTemplate = useMemo(
    () => activeTemplates.find((t) => t.id === selectedTemplateId) ?? null,
    [activeTemplates, selectedTemplateId],
  );

  const versionsQuery = useQuery({
    queryKey: queryKeys.packages.versions(selectedTemplateId ?? 0),
    queryFn: () => listTemplateVersions(selectedTemplateId!),
    enabled: selectedTemplateId !== null,
  });

  const activeVersions = useMemo(
    () => (versionsQuery.data ?? []).filter((v) => !v.deleted).sort((a, b) => b.number - a.number),
    [versionsQuery.data],
  );

  useEffect(() => {
    const latest = activeVersions[0];
    if (!latest) {
      setSelectedVersionNumber(null);
      return;
    }
    if (selectedVersionNumber === null || !activeVersions.some((v) => v.number === selectedVersionNumber)) {
      setSelectedVersionNumber(latest.number);
    }
  }, [activeVersions, selectedVersionNumber]);

  const selectedVersion: TemplateVersionDto | null = useMemo(
    () => activeVersions.find((v) => v.number === selectedVersionNumber) ?? null,
    [activeVersions, selectedVersionNumber],
  );

  const clientsById = useMemo(() => {
    const map = new Map<number, string>();
    for (const c of clientsQuery.data?.items ?? []) {
      map.set(c.id, c.name);
    }
    return map;
  }, [clientsQuery.data]);

  const availableClientsToLink = useMemo(() => {
    const linked = new Set(selectedPackage?.linkedClientIds ?? []);
    return (clientsQuery.data?.items ?? []).filter((c) => !linked.has(c.id));
  }, [clientsQuery.data, selectedPackage]);

  async function invalidateAllDocCaches() {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: queryKeys.packages.all }),
      queryClient.invalidateQueries({ queryKey: queryKeys.clients.all }),
      queryClient.invalidateQueries({ queryKey: queryKeys.generations.all }),
      ...(selectedTemplateId ? [queryClient.invalidateQueries({ queryKey: queryKeys.packages.versions(selectedTemplateId) })] : []),
    ]);
  }

  function showError(error: unknown, fallback: string) {
    if (error instanceof ApiProblemError) {
      setBanner({ tone: 'danger', title: error.title, message: error.detail });
      return;
    }
    setBanner({ tone: 'danger', title: 'Error', message: fallback });
  }

  const createPackageMutation = useMutation({
    mutationFn: () =>
      createPackage({
        name: newPackageName.trim(),
        templateIds: [],
        confirm: true,
      }),
    onSuccess: async (res) => {
      setNewPackageName('');
      setShowNewPackageForm(false);
      setSelectedPackageId(res.data.id);
      setBanner({ tone: 'success', message: `Paquete "${res.data.name}" creado.` });
      await invalidateAllDocCaches();
    },
    onError: (err) => showError(err, 'No se pudo crear el paquete.'),
  });

  const renamePackageMutation = useMutation({
    mutationFn: (pkg: DocumentPackageDto) =>
      updatePackage(
        pkg.id,
        {
          clientId: pkg.clientId,
          workId: pkg.workId,
          name: editingPackageName.trim(),
          templateIds: pkg.templates.filter((t) => !t.deleted).map((t) => t.id),
          confirm: true,
        },
        packageEtag(pkg),
      ),
    onSuccess: async () => {
      setEditingPackageId(null);
      setEditingPackageName('');
      setBanner({ tone: 'success', message: 'Nombre de paquete actualizado.' });
      await invalidateAllDocCaches();
    },
    onError: (err) => showError(err, 'No se pudo actualizar el paquete.'),
  });

  const pinPackageMutation = useMutation({
    mutationFn: (pkg: DocumentPackageDto) => pinPackage(pkg.id, !pkg.pinned, packageEtag(pkg)),
    onSuccess: async () => {
      await invalidateAllDocCaches();
    },
    onError: (err) => showError(err, 'No se pudo actualizar el fijado del paquete.'),
  });

  const deletePackageMutation = useMutation({
    mutationFn: (pkg: DocumentPackageDto) => deletePackage(pkg.id, packageEtag(pkg)),
    onSuccess: async () => {
      setConfirmDeletePackageId(null);
      setBanner({ tone: 'info', message: 'Paquete dado de baja lógica. El historial emitido se conserva.' });
      await invalidateAllDocCaches();
    },
    onError: (err) => showError(err, 'No se pudo dar de baja el paquete.'),
  });

  const updateClientsMutation = useMutation({
    mutationFn: ({ pkg, clientIds }: { pkg: DocumentPackageDto; clientIds: number[] }) =>
      updatePackageClients(pkg.id, clientIds, packageEtag(pkg)),
    onSuccess: async () => {
      setClientToLinkId('');
      setBanner({ tone: 'success', message: 'Clientes enlazados actualizados.' });
      await invalidateAllDocCaches();
    },
    onError: (err) => showError(err, 'No se pudieron actualizar los clientes enlazados.'),
  });

  const createTemplateMutation = useMutation({
    mutationFn: (pkg: DocumentPackageDto) =>
      createPackageTemplate(pkg.id, { name: newTemplateName.trim() }, packageEtag(pkg)),
    onSuccess: async (res) => {
      setNewTemplateName('');
      setShowNewTemplateForm(false);
      setSelectedTemplateId(res.data.template.id);
      setBanner({ tone: 'success', message: `Plantilla "${res.data.template.name}" agregada al paquete.` });
      await invalidateAllDocCaches();
    },
    onError: (err) => showError(err, 'No se pudo crear la plantilla.'),
  });

  const updateTemplateMutation = useMutation({
    mutationFn: ({ tpl, name, state }: { tpl: PackageTemplateDto; name: string; state: 'CURRENT' | 'UNAVAILABLE' }) =>
      updateTemplate(tpl.id, { name, state }),
    onSuccess: async () => {
      setEditingTemplateId(null);
      setEditingTemplateName('');
      await invalidateAllDocCaches();
    },
    onError: (err) => showError(err, 'No se pudo actualizar la plantilla.'),
  });

  const deleteTemplateMutation = useMutation({
    mutationFn: (templateId: number) => deleteTemplate(templateId),
    onSuccess: async () => {
      setConfirmDeleteTemplateId(null);
      setBanner({ tone: 'info', message: 'Plantilla dada de baja lógica.' });
      await invalidateAllDocCaches();
    },
    onError: (err) => showError(err, 'No se pudo eliminar la plantilla.'),
  });

  const uploadVersionMutation = useMutation({
    mutationFn: async () => {
      if (!selectedTemplateId || !newVersionFile) {
        throw new Error('Selecciona un archivo .docx válido.');
      }
      if (newVersionFile.size > clientConfig.MAX_UPLOAD_BYTES) {
        throw new Error('El archivo .docx supera el límite máximo de 10 MiB.');
      }
      if (!newVersionFile.name.toLowerCase().endsWith('.docx')) {
        throw new Error('Solo se admiten archivos .docx.');
      }
      setUploadDiagnostics([]);
      return registerTemplateVersionDirect(selectedTemplateId, {
        file: newVersionFile,
        name: newVersionName.trim() || newVersionFile.name.replace(/\.docx$/i, ''),
        confirmationId: generateConfirmationUuid(),
      });
    },
    onSuccess: async (res) => {
      setShowNewVersionForm(false);
      setNewVersionName('');
      setNewVersionFile(null);
      setUploadDiagnostics([]);
      setSelectedVersionNumber(res.data.number);
      setBanner({
        tone: 'success',
        title: 'Versión registrada',
        message: `Versión v${res.data.number} ("${res.data.name}") registrada correctamente.`,
      });
      await invalidateAllDocCaches();
    },
    onError: (error) => {
      if (error instanceof ApiProblemError) {
        setUploadDiagnostics(error.diagnostics);
        setBanner({ tone: 'danger', title: error.title, message: error.detail });
        return;
      }
      setBanner({
        tone: 'danger',
        title: 'No se pudo subir la versión',
        message: error instanceof Error ? error.message : 'Error al registrar la versión .docx.',
      });
    },
  });

  const renameVersionMutation = useMutation({
    mutationFn: ({ templateId, number, name }: { templateId: number; number: number; name: string }) =>
      renameTemplateVersion(templateId, number, name),
    onSuccess: async () => {
      setRenamingVersionNumber(null);
      setRenamingVersionText('');
      setBanner({ tone: 'success', message: 'Nombre de versión actualizado sin modificar el archivo .docx.' });
      await invalidateAllDocCaches();
    },
    onError: (err) => showError(err, 'No se pudo renombrar la versión.'),
  });

  const toggleVersionAvailabilityMutation = useMutation({
    mutationFn: ({ templateId, number, current }: { templateId: number; number: number; current: boolean }) =>
      changeTemplateVersionAvailability(templateId, number, current),
    onSuccess: async () => {
      await invalidateAllDocCaches();
    },
    onError: (err) => showError(err, 'No se pudo cambiar la vigencia de la versión.'),
  });

  const deleteVersionMutation = useMutation({
    mutationFn: ({ templateId, number }: { templateId: number; number: number }) =>
      deleteTemplateVersion(templateId, number),
    onSuccess: async () => {
      setConfirmDeleteVersionNumber(null);
      setBanner({ tone: 'info', message: 'Versión dada de baja lógica. El historial generado se conserva.' });
      await invalidateAllDocCaches();
    },
    onError: (err) => showError(err, 'No se pudo eliminar la versión.'),
  });

  const downloadSourceMutation = useMutation({
    mutationFn: async (version: TemplateVersionDto) => {
      const dl = await downloadTemplateVersionFile(version.templateId, version.number);
      return saveBlobAs(dl.blob, dl.filename ?? version.originalName);
    },
    onSuccess: (outcome) => {
      if (outcome === 'saved') {
        setBanner({
          tone: 'info',
          message: 'Copia de trabajo .docx descargada. Al editarla en Word, súbela como nueva versión.',
        });
      }
    },
    onError: (err) => showError(err, 'No se pudo descargar el archivo fuente .docx.'),
  });

  function handleSearchPackages(event: React.FormEvent) {
    event.preventDefault();
    setPage(0);
    setAppliedQuery(searchInput.trim());
  }

  function clearClientFilter() {
    const next = new URLSearchParams(searchParams);
    next.delete('clientId');
    setSearchParams(next, { replace: true });
    setPage(0);
  }

  const hasManyClients = (clientsQuery.data?.total ?? 0) > clientConfig.SELECTOR_PAGE_SIZE;

  return (
    <div className="flex flex-col flex-1 min-w-0">
      <header className="bg-surface-card border-b border-border-subtle px-6 py-4 flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-0">
          <h1 className="font-headline text-headline-lg text-on-surface">Paquetes documentales</h1>
          <p className="font-body text-body-md text-on-surface-variant">
            Administra paquetes, clientes enlazados, plantillas y versiones .docx inmutables.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <StatusBadge tone="neutral" className="tabular-nums">
            {totalPackages} {totalPackages === 1 ? 'paquete' : 'paquetes'}
          </StatusBadge>
          <Button
            variant="primary"
            onClick={() => {
              setBanner(null);
              setShowNewPackageForm((prev) => !prev);
            }}
          >
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">add</span>
            Nuevo paquete
          </Button>
        </div>
      </header>

      <main className="p-6 flex flex-col gap-4 max-w-7xl w-full">
        {banner && (
          <FeedbackBanner tone={banner.tone} title={banner.title} onDismiss={() => setBanner(null)}>
            {banner.message}
          </FeedbackBanner>
        )}

        {parsedClientFilter && (
          <FeedbackBanner tone="info">
            <div className="flex items-center justify-between gap-3 flex-wrap">
              <span>Mostrando paquetes filtrados para el cliente #{parsedClientFilter}.</span>
              <Button variant="secondary" onClick={clearClientFilter}>
                Ver todos los paquetes
              </Button>
            </div>
          </FeedbackBanner>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-[360px_1fr] gap-6 items-start">
          {/* Columna izquierda: Maestro de paquetes y plantillas */}
          <Card className="p-4 flex flex-col gap-4">
            <form onSubmit={handleSearchPackages} className="flex items-center gap-2">
              <label htmlFor="packages-search" className="sr-only">
                Buscar paquetes
              </label>
              <input
                id="packages-search"
                type="search"
                value={searchInput}
                onChange={(event) => setSearchInput(event.target.value)}
                placeholder="Buscar paquete…"
                className="flex-1 min-w-0 px-3 py-1.5 rounded bg-surface-card border border-border-subtle font-body text-body-md text-on-surface focus:border-engineering-blue focus:outline-none"
              />
              <Button type="submit" variant="secondary">
                Buscar
              </Button>
            </form>

            {showNewPackageForm && (
              <form
                onSubmit={(event) => {
                  event.preventDefault();
                  if (!newPackageName.trim()) return;
                  createPackageMutation.mutate();
                }}
                className="p-3 rounded border border-border-strong bg-surface flex flex-col gap-2"
              >
                <InputField
                  label="Nombre del paquete"
                  requiredMark
                  value={newPackageName}
                  onChange={(event) => setNewPackageName(event.target.value)}
                  placeholder="Ej. Paquete Obra Pública Estatal"
                />
                <div className="flex justify-end gap-2">
                  <Button variant="secondary" onClick={() => setShowNewPackageForm(false)}>
                    Cancelar
                  </Button>
                  <Button type="submit" variant="primary" loading={createPackageMutation.isPending}>
                    Crear paquete
                  </Button>
                </div>
              </form>
            )}

            {packagesQuery.isLoading ? (
              <p className="font-body text-body-md text-on-surface-variant py-4 text-center">Cargando paquetes…</p>
            ) : packages.length === 0 ? (
              <div className="p-6 text-center flex flex-col items-center gap-3 border border-dashed border-border-strong rounded">
                <span className="material-symbols-outlined text-headline-lg text-on-surface-variant" aria-hidden="true">
                  inventory_2
                </span>
                <p className="font-headline text-title-md text-on-surface">No hay paquetes disponibles</p>
                <p className="font-body text-label-sm text-on-surface-variant">
                  Crea un paquete para agrupar plantillas .docx y enlazarlo a uno o varios clientes.
                </p>
                <Button variant="primary" onClick={() => setShowNewPackageForm(true)}>
                  Crear primer paquete
                </Button>
              </div>
            ) : (
              <div className="flex flex-col gap-2">
                {packages.map((pkg) => {
                  const isSelected = pkg.id === selectedPackageId;
                  const pkgTemplates = pkg.templates.filter((t) => !t.deleted);
                  return (
                    <div
                      key={pkg.id}
                      className={`rounded-md border transition-colors duration-state-change ${
                        isSelected ? 'border-engineering-blue bg-surface-selected/50' : 'border-border-subtle bg-surface-card'
                      }`}
                    >
                      <div className="p-3 flex items-start justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedPackageId(pkg.id);
                            setConfirmDeletePackageId(null);
                          }}
                          className="text-left flex-1 min-w-0 flex flex-col gap-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-engineering-blue rounded"
                        >
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="font-body text-body-strong text-on-surface truncate">{pkg.name}</span>
                            {pkg.pinned && (
                              <StatusBadge tone="accent">Fijado</StatusBadge>
                            )}
                          </div>
                          <div className="flex items-center gap-2 flex-wrap">
                            <StatusBadge tone={pkg.ready ? 'success' : 'warning'}>
                              {pkg.ready ? 'Listo' : 'En preparación'}
                            </StatusBadge>
                            <span className="font-label text-label-sm text-on-surface-variant tabular-nums">
                              {pkgTemplates.length} {pkgTemplates.length === 1 ? 'plantilla' : 'plantillas'}
                            </span>
                          </div>
                        </button>

                        <div className="flex items-center gap-1 shrink-0">
                          <Button
                            variant="icon"
                            aria-pressed={pkg.pinned}
                            aria-label={pkg.pinned ? `Desfijar paquete ${pkg.name}` : `Fijar paquete ${pkg.name}`}
                            title={pkg.pinned ? 'Desfijar paquete' : 'Fijar al inicio'}
                            onClick={() => pinPackageMutation.mutate(pkg)}
                            disabled={pinPackageMutation.isPending}
                          >
                            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                              push_pin
                            </span>
                          </Button>
                          <Button
                            variant="icon"
                            aria-label={`Renombrar paquete ${pkg.name}`}
                            title="Renombrar paquete"
                            onClick={() => {
                              setEditingPackageId(pkg.id);
                              setEditingPackageName(pkg.name);
                            }}
                          >
                            <span className="material-symbols-outlined text-title-md" aria-hidden="true">edit</span>
                          </Button>
                          <Button
                            variant="icon"
                            aria-label={`Dar de baja paquete ${pkg.name}`}
                            title="Dar de baja paquete"
                            onClick={() => setConfirmDeletePackageId(pkg.id)}
                            className="hover:text-danger"
                          >
                            <span className="material-symbols-outlined text-title-md" aria-hidden="true">delete</span>
                          </Button>
                        </div>
                      </div>

                      {editingPackageId === pkg.id && (
                        <form
                          onSubmit={(event) => {
                            event.preventDefault();
                            if (!editingPackageName.trim()) return;
                            renamePackageMutation.mutate(pkg);
                          }}
                          className="px-3 pb-3 flex flex-col gap-2"
                        >
                          <InputField
                            label="Nuevo nombre del paquete"
                            value={editingPackageName}
                            onChange={(event) => setEditingPackageName(event.target.value)}
                          />
                          <div className="flex justify-end gap-2">
                            <Button variant="secondary" onClick={() => setEditingPackageId(null)}>
                              Cancelar
                            </Button>
                            <Button type="submit" variant="primary" loading={renamePackageMutation.isPending}>
                              Guardar
                            </Button>
                          </div>
                        </form>
                      )}

                      {confirmDeletePackageId === pkg.id && (
                        <div className="px-3 pb-3">
                          <InlineConfirmBox
                            title={`Dar de baja "${pkg.name}"`}
                            description="El paquete dejará de estar activo, pero los documentos emitidos previamente permanecerán en el historial."
                            loading={deletePackageMutation.isPending}
                            onCancel={() => setConfirmDeletePackageId(null)}
                            onConfirm={() => deletePackageMutation.mutate(pkg)}
                          />
                        </div>
                      )}

                      {isSelected && (
                        <div className="border-t border-border-subtle px-3 py-2.5 flex flex-col gap-2 bg-surface-card rounded-b-md">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-label text-label-sm text-on-surface-variant uppercase">Plantillas</span>
                            <Button
                              variant="tertiary"
                              onClick={() => setShowNewTemplateForm((prev) => !prev)}
                            >
                              + Plantilla
                            </Button>
                          </div>

                          {showNewTemplateForm && (
                            <form
                              onSubmit={(event) => {
                                event.preventDefault();
                                if (!newTemplateName.trim()) return;
                                createTemplateMutation.mutate(pkg);
                              }}
                              className="p-2.5 rounded border border-border-subtle bg-surface flex flex-col gap-2"
                            >
                              <InputField
                                label="Nombre de la plantilla"
                                requiredMark
                                value={newTemplateName}
                                onChange={(event) => setNewTemplateName(event.target.value)}
                                placeholder="Ej. Acta de Entrega-Recepción"
                              />
                              <div className="flex justify-end gap-2">
                                <Button variant="secondary" onClick={() => setShowNewTemplateForm(false)}>
                                  Cancelar
                                </Button>
                                <Button type="submit" variant="primary" loading={createTemplateMutation.isPending}>
                                  Agregar
                                </Button>
                              </div>
                            </form>
                          )}

                          {pkgTemplates.length === 0 ? (
                            <p className="font-body text-label-sm text-on-surface-variant">
                              Sin plantillas todavía. Agrega al menos una plantilla con versión .docx para que el paquete quede Listo.
                            </p>
                          ) : (
                            <ul className="flex flex-col gap-1">
                              {pkgTemplates.map((tpl) => {
                                const tplSelected = tpl.id === selectedTemplateId;
                                const isCurrent = tpl.state === 'CURRENT';
                                return (
                                  <li
                                    key={tpl.id}
                                    className={`rounded border px-2.5 py-2 flex flex-col gap-1.5 ${
                                      tplSelected ? 'border-engineering-blue bg-primary-tint' : 'border-border-subtle bg-surface/40'
                                    }`}
                                  >
                                    <div className="flex items-center justify-between gap-2">
                                      <button
                                        type="button"
                                        onClick={() => setSelectedTemplateId(tpl.id)}
                                        className="text-left font-body text-body-md text-on-surface font-bold truncate flex-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-engineering-blue rounded"
                                      >
                                        {tpl.name}
                                      </button>
                                      <StatusBadge tone={isCurrent ? 'success' : 'neutral'}>
                                        {isCurrent ? 'Vigente' : 'No vigente'}
                                      </StatusBadge>
                                    </div>
                                    <div className="flex items-center justify-end gap-1">
                                      <Button
                                        variant="tertiary"
                                        onClick={() =>
                                          updateTemplateMutation.mutate({
                                            tpl,
                                            name: tpl.name,
                                            state: isCurrent ? 'UNAVAILABLE' : 'CURRENT',
                                          })
                                        }
                                      >
                                        {isCurrent ? 'Marcar no vigente' : 'Marcar vigente'}
                                      </Button>
                                      <Button
                                        variant="icon"
                                        aria-label={`Renombrar plantilla ${tpl.name}`}
                                        onClick={() => {
                                          setEditingTemplateId(tpl.id);
                                          setEditingTemplateName(tpl.name);
                                        }}
                                      >
                                        <span className="material-symbols-outlined text-body-md" aria-hidden="true">edit</span>
                                      </Button>
                                      <Button
                                        variant="icon"
                                        aria-label={`Eliminar plantilla ${tpl.name}`}
                                        onClick={() => setConfirmDeleteTemplateId(tpl.id)}
                                        className="hover:text-danger"
                                      >
                                        <span className="material-symbols-outlined text-body-md" aria-hidden="true">delete</span>
                                      </Button>
                                    </div>

                                    {editingTemplateId === tpl.id && (
                                      <form
                                        onSubmit={(event) => {
                                          event.preventDefault();
                                          if (!editingTemplateName.trim()) return;
                                          updateTemplateMutation.mutate({
                                            tpl,
                                            name: editingTemplateName.trim(),
                                            state: isCurrent ? 'CURRENT' : 'UNAVAILABLE',
                                          });
                                        }}
                                        className="flex items-end gap-2 pt-1"
                                      >
                                        <InputField
                                          label="Renombrar plantilla"
                                          value={editingTemplateName}
                                          onChange={(event) => setEditingTemplateName(event.target.value)}
                                          containerClassName="flex-1"
                                        />
                                        <Button type="submit" variant="primary">
                                          Guardar
                                        </Button>
                                      </form>
                                    )}

                                    {confirmDeleteTemplateId === tpl.id && (
                                      <InlineConfirmBox
                                        title={`Dar de baja plantilla "${tpl.name}"`}
                                        description="Las emisiones anteriores conservarán su copia histórica."
                                        loading={deleteTemplateMutation.isPending}
                                        onCancel={() => setConfirmDeleteTemplateId(null)}
                                        onConfirm={() => deleteTemplateMutation.mutate(tpl.id)}
                                      />
                                    )}
                                  </li>
                                );
                              })}
                            </ul>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            {totalPackages > pageSize && (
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

          {/* Columna derecha: Clientes enlazados M:N + Versiones .docx */}
          <div className="flex flex-col gap-5 min-w-0">
            {!selectedPackage ? (
              <Card className="p-8 text-center">
                <p className="font-body text-body-md text-on-surface-variant">
                  Selecciona o crea un paquete en el panel izquierdo para configurar sus clientes y versiones .docx.
                </p>
              </Card>
            ) : (
              <>
                {/* Barra de Clientes enlazados (M:N) */}
                <Card className="p-5 flex flex-col gap-3">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <h2 className="font-headline text-title-md text-on-surface">
                      Clientes enlazados · {selectedPackage.name}
                    </h2>
                    <StatusBadge tone="neutral" className="tabular-nums">
                      {selectedPackage.linkedClientIds.length}{' '}
                      {selectedPackage.linkedClientIds.length === 1 ? 'cliente' : 'clientes'}
                    </StatusBadge>
                  </div>

                  {selectedPackage.workId !== null ? (
                    <FeedbackBanner tone="warning">
                      Este paquete pertenece a la obra #{selectedPackage.workId} (legacy) y no admite enlaces M:N de clientes.
                    </FeedbackBanner>
                  ) : (
                    <>
                      <div className="flex flex-wrap gap-2">
                        {selectedPackage.linkedClientIds.length === 0 ? (
                          <span className="font-body text-label-sm text-on-surface-variant">
                            Sin clientes enlazados todavía. Puedes crear plantillas y enlazar clientes en cualquier momento.
                          </span>
                        ) : (
                          selectedPackage.linkedClientIds.map((cid) => (
                            <span
                              key={cid}
                              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-primary-tint border border-border-subtle font-label text-label-sm text-on-surface"
                            >
                              <span>{clientsById.get(cid) ?? `Cliente #${cid}`}</span>
                              <button
                                type="button"
                                aria-label={`Desenlazar cliente ${clientsById.get(cid) ?? cid}`}
                                onClick={() =>
                                  updateClientsMutation.mutate({
                                    pkg: selectedPackage,
                                    clientIds: selectedPackage.linkedClientIds.filter((id) => id !== cid),
                                  })
                                }
                                className="hover:text-danger rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-engineering-blue"
                              >
                                <span className="material-symbols-outlined text-body-md" aria-hidden="true">close</span>
                              </button>
                            </span>
                          ))
                        )}
                      </div>

                      {canReadClients && (
                        <div className="pt-2 border-t border-border-subtle flex flex-wrap items-end gap-2">
                          {hasManyClients && (
                            <InputField
                              label="Filtrar clientes"
                              value={clientSelectorQuery}
                              onChange={(event) => setClientSelectorQuery(event.target.value)}
                              placeholder="Buscar cliente…"
                              containerClassName="min-w-[180px]"
                            />
                          )}
                          <div className="flex-1 min-w-[220px] flex flex-col gap-1">
                            <label htmlFor="pkg-link-client" className="font-label text-label-sm text-on-surface">
                              Enlazar cliente
                            </label>
                            <select
                              id="pkg-link-client"
                              value={clientToLinkId}
                              onChange={(event) => setClientToLinkId(event.target.value)}
                              className="px-3 py-2 rounded bg-surface-card border border-border-subtle font-body text-body-md text-on-surface"
                            >
                              <option value="">Selecciona un cliente…</option>
                              {availableClientsToLink.map((c) => (
                                <option key={c.id} value={c.id}>
                                  {c.name}
                                </option>
                              ))}
                            </select>
                          </div>
                          <Button
                            variant="secondary"
                            disabled={!clientToLinkId || updateClientsMutation.isPending}
                            onClick={() => {
                              const cid = Number(clientToLinkId);
                              if (!cid || selectedPackage.linkedClientIds.includes(cid)) return;
                              updateClientsMutation.mutate({
                                pkg: selectedPackage,
                                clientIds: [...selectedPackage.linkedClientIds, cid],
                              });
                            }}
                          >
                            Enlazar cliente
                          </Button>
                        </div>
                      )}
                    </>
                  )}
                </Card>

                {/* Panel de versiones .docx de la plantilla seleccionada */}
                <Card className="p-5 flex flex-col gap-4">
                  <div className="flex items-center justify-between gap-3 flex-wrap">
                    <div>
                      <h2 className="font-headline text-title-md text-on-surface">
                        {selectedTemplate ? `Versiones de "${selectedTemplate.name}"` : 'Versiones de plantilla'}
                      </h2>
                      <p className="font-body text-label-sm text-on-surface-variant">
                        Sube un archivo .docx en un solo paso o descarga una copia de trabajo para editar en Word.
                      </p>
                    </div>
                    {selectedTemplate && (
                      <Button
                        variant="primary"
                        onClick={() => {
                          setUploadDiagnostics([]);
                          setShowNewVersionForm((prev) => !prev);
                        }}
                      >
                        <span className="material-symbols-outlined text-title-md" aria-hidden="true">upload_file</span>
                        Nueva versión (.docx)
                      </Button>
                    )}
                  </div>

                  {!selectedTemplate ? (
                    <p className="font-body text-body-md text-on-surface-variant">
                      Agrega o selecciona una plantilla en el paquete para gestionar sus versiones .docx.
                    </p>
                  ) : (
                    <>
                      {showNewVersionForm && (
                        <form
                          onSubmit={(event) => {
                            event.preventDefault();
                            uploadVersionMutation.mutate();
                          }}
                          className="p-4 rounded-md border border-border-strong bg-surface flex flex-col gap-3"
                        >
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                            <InputField
                              label="Nombre de la versión"
                              requiredMark
                              value={newVersionName}
                              onChange={(event) => setNewVersionName(event.target.value)}
                              placeholder="Ej. Formato oficial 2026"
                            />
                            <div className="flex flex-col gap-1.5">
                              <label htmlFor="docx-version-file" className="font-label text-label-md text-on-surface">
                                Archivo .docx (máx. 10 MiB)<span className="text-danger ml-0.5">*</span>
                              </label>
                              <input
                                id="docx-version-file"
                                type="file"
                                accept=".docx"
                                onChange={(event) => setNewVersionFile(event.target.files?.[0] ?? null)}
                                className="font-body text-label-sm text-on-surface"
                              />
                            </div>
                          </div>

                          {uploadDiagnostics.length > 0 && (
                            <div role="alert" className="rounded border border-danger/35 bg-danger-tint p-3 flex flex-col gap-1.5">
                              <p className="font-label text-label-md text-on-danger-tint">
                                Errores detectados en los marcadores de la plantilla (.docx):
                              </p>
                              <ul className="list-disc pl-5 font-body text-label-sm text-on-danger-tint space-y-1">
                                {uploadDiagnostics.map((diag, idx) => (
                                  <li key={`${diag.code}-${idx}`}>
                                    <span className="font-mono">{diag.marker || diag.code}</span>
                                    {diag.location ? ` (${diag.location})` : ''}: {diag.message}
                                  </li>
                                ))}
                              </ul>
                            </div>
                          )}

                          <div className="flex justify-end gap-2">
                            <Button
                              variant="secondary"
                              onClick={() => {
                                setShowNewVersionForm(false);
                                setUploadDiagnostics([]);
                              }}
                            >
                              Cancelar
                            </Button>
                            <Button
                              type="submit"
                              variant="primary"
                              disabled={!newVersionFile}
                              loading={uploadVersionMutation.isPending}
                            >
                              Subir y registrar versión
                            </Button>
                          </div>
                        </form>
                      )}

                      {versionsQuery.isLoading ? (
                        <p className="font-body text-body-md text-on-surface-variant">Cargando versiones…</p>
                      ) : activeVersions.length === 0 ? (
                        <div className="p-6 text-center border border-dashed border-border-strong rounded flex flex-col items-center gap-2">
                          <p className="font-headline text-title-md text-on-surface">Sin versiones activas</p>
                          <p className="font-body text-label-sm text-on-surface-variant">
                            Sube un archivo .docx para habilitar esta plantilla en la generación documental.
                          </p>
                          <Button variant="primary" onClick={() => setShowNewVersionForm(true)}>
                            Subir primera versión (.docx)
                          </Button>
                        </div>
                      ) : (
                        <>
                          {/* Selector de versiones */}
                          <div className="flex flex-wrap gap-2" role="tablist" aria-label="Versiones disponibles">
                            {activeVersions.map((ver) => {
                              const active = ver.number === selectedVersionNumber;
                              return (
                                <button
                                  key={ver.number}
                                  type="button"
                                  role="tab"
                                  aria-selected={active}
                                  onClick={() => {
                                    setSelectedVersionNumber(ver.number);
                                    setRenamingVersionNumber(null);
                                    setConfirmDeleteVersionNumber(null);
                                  }}
                                  className={`px-3 py-1.5 rounded border font-label text-label-sm flex items-center gap-2 transition-colors duration-state-change ${
                                    active
                                      ? 'bg-primary text-on-primary border-primary'
                                      : 'bg-surface-card text-on-surface border-border-subtle hover:bg-surface-hover'
                                  }`}
                                >
                                  <span className="font-mono">v{ver.number}</span>
                                  <span>{ver.name}</span>
                                </button>
                              );
                            })}
                          </div>

                          {selectedVersion && (
                            <div className="border border-border-subtle rounded-md p-4 bg-surface/40 flex flex-col gap-4">
                              <div className="flex flex-wrap items-start justify-between gap-3">
                                <div className="flex flex-col gap-1">
                                  <div className="flex items-center gap-2 flex-wrap">
                                    <span className="font-headline text-title-md text-on-surface">
                                      v{selectedVersion.number} · {selectedVersion.name}
                                    </span>
                                    <StatusBadge tone={selectedVersion.current ? 'success' : 'neutral'}>
                                      {selectedVersion.current ? 'Vigente' : 'No vigente'}
                                    </StatusBadge>
                                  </div>
                                  <p className="font-body text-label-sm text-on-surface-variant">
                                    Archivo original: <span className="font-mono">{selectedVersion.originalName}</span> · Registrada:{' '}
                                    <span className="tabular-nums">{formatDateTimeMx(selectedVersion.registeredAt)}</span>
                                  </p>
                                  <p className="font-mono text-mono-sm text-on-surface-variant" title={selectedVersion.sha256}>
                                    SHA-256: {selectedVersion.sha256.slice(0, 16)}…
                                  </p>
                                </div>

                                <div className="flex flex-wrap items-center gap-2">
                                  <Button
                                    variant="secondary"
                                    loading={downloadSourceMutation.isPending}
                                    onClick={() => downloadSourceMutation.mutate(selectedVersion)}
                                  >
                                    <span className="material-symbols-outlined text-title-md" aria-hidden="true">download</span>
                                    Descargar .docx fuente
                                  </Button>
                                  <Button
                                    variant="secondary"
                                    onClick={() => {
                                      setRenamingVersionNumber(selectedVersion.number);
                                      setRenamingVersionText(selectedVersion.name);
                                    }}
                                  >
                                    Renombrar versión
                                  </Button>
                                  <Button
                                    variant="tertiary"
                                    onClick={() =>
                                      toggleVersionAvailabilityMutation.mutate({
                                        templateId: selectedVersion.templateId,
                                        number: selectedVersion.number,
                                        current: !selectedVersion.current,
                                      })
                                    }
                                  >
                                    {selectedVersion.current ? 'Marcar no vigente' : 'Marcar vigente'}
                                  </Button>
                                  <Button
                                    variant="tertiary"
                                    className="text-danger"
                                    onClick={() => setConfirmDeleteVersionNumber(selectedVersion.number)}
                                  >
                                    Eliminar versión
                                  </Button>
                                </div>
                              </div>

                              {renamingVersionNumber === selectedVersion.number && (
                                <form
                                  onSubmit={(event) => {
                                    event.preventDefault();
                                    if (!renamingVersionText.trim()) return;
                                    renameVersionMutation.mutate({
                                      templateId: selectedVersion.templateId,
                                      number: selectedVersion.number,
                                      name: renamingVersionText.trim(),
                                    });
                                  }}
                                  className="p-3 rounded border border-border-subtle bg-surface-card flex flex-wrap items-end gap-2"
                                >
                                  <InputField
                                    label="Nuevo nombre de la versión (el .docx es inmutable)"
                                    value={renamingVersionText}
                                    onChange={(event) => setRenamingVersionText(event.target.value)}
                                    containerClassName="flex-1 min-w-[220px]"
                                  />
                                  <Button variant="secondary" onClick={() => setRenamingVersionNumber(null)}>
                                    Cancelar
                                  </Button>
                                  <Button type="submit" variant="primary" loading={renameVersionMutation.isPending}>
                                    Guardar nombre
                                  </Button>
                                </form>
                              )}

                              {confirmDeleteVersionNumber === selectedVersion.number && (
                                <InlineConfirmBox
                                  title={`Dar de baja versión v${selectedVersion.number}`}
                                  description="El archivo .docx emitido en generaciones previas permanecerá íntegro en el historial."
                                  loading={deleteVersionMutation.isPending}
                                  onCancel={() => setConfirmDeleteVersionNumber(null)}
                                  onConfirm={() =>
                                    deleteVersionMutation.mutate({
                                      templateId: selectedVersion.templateId,
                                      number: selectedVersion.number,
                                    })
                                  }
                                />
                              )}

                              {/* Marcadores detectados */}
                              <div className="pt-3 border-t border-border-subtle flex flex-col gap-2">
                                <h3 className="font-headline text-label-md text-on-surface">
                                  Marcadores detectados en el .docx
                                </h3>
                                {selectedVersion.staticDocument || selectedVersion.fields.length === 0 ? (
                                  <p className="font-body text-label-sm text-on-surface-variant">
                                    Documento estático: no contiene marcadores dinámicos {'{{CLAVE}}'}.
                                  </p>
                                ) : (
                                  <div className="flex flex-wrap gap-2">
                                    {selectedVersion.fields.map((field) => (
                                      <span
                                        key={field.key}
                                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-surface-card border border-border-subtle font-mono text-mono-sm text-on-surface"
                                        title={field.visibleName}
                                      >
                                        <span>{field.marker}</span>
                                        <span className="font-body text-label-sm text-on-surface-variant">
                                          ({field.visibleName})
                                        </span>
                                      </span>
                                    ))}
                                  </div>
                                )}
                              </div>
                            </div>
                          )}
                        </>
                      )}
                    </>
                  )}
                </Card>
              </>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
