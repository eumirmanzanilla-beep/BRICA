import { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { clientConfig, ROUTES } from '../../config/clientConfig';
import { ApiProblemError } from '../../core/http/apiProblem';
import { queryKeys } from '../../core/http/queryClient';
import { useAuthSession } from '../../core/http/serverSession';
import { hasAllPermissions } from '../../core/navigation/permissions';
import { Button } from '../../core/ui/Button';
import { Card } from '../../core/ui/Card';
import { FeedbackBanner } from '../../core/ui/FeedbackBanner';
import { InputField } from '../../core/ui/InputField';
import { StatusBadge } from '../../core/ui/StatusBadge';
import { listPackages } from '../../documents/api/packagesApi';
import { listWorks } from '../../works/api/worksApi';
import { createClient, getClient, updateClient } from '../api/clientsApi';
import type { ClientContactInput, ClientDto, LinkedPackageSummaryDto } from '../api/clientDtos';

interface ContactDraft {
  localKey: string;
  id?: number;
  name: string;
  phone: string;
  email: string;
}

interface ContactValidationError {
  name?: string;
  phone?: string;
  email?: string;
}

const EMAIL_PATTERN = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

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

function makeContactKey(): string {
  return `contact-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function toContactDrafts(client: ClientDto): ContactDraft[] {
  return client.contacts.map((contact) => ({
    localKey: `id-${contact.id}`,
    id: contact.id,
    name: contact.name,
    phone: contact.phone,
    email: contact.email,
  }));
}

export function ClientDetailPage() {
  const { id: rawId } = useParams<{ id: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { account } = useAuthSession();

  const isNew = !rawId;
  const clientId = rawId ? Number(rawId) : null;
  const isValidId = isNew || (clientId !== null && Number.isInteger(clientId) && clientId > 0);

  const canWrite = hasAllPermissions(account, ['CLIENTS_WRITE']);
  const canConfigDocs = hasAllPermissions(account, ['DOCUMENT_CONFIG_ADMIN']);
  const canReadWorks = hasAllPermissions(account, ['WORKS_READ']);

  const returnTo = sanitizeReturnTo(searchParams.get('returnTo'));
  const requestedEdit = searchParams.get('modo') === 'editar';

  const [isEditing, setIsEditing] = useState<boolean>(isNew || (requestedEdit && canWrite));
  const [name, setName] = useState('');
  const [legalRepresentative, setLegalRepresentative] = useState('');
  const [documentName, setDocumentName] = useState('');
  const [showDocOptions, setShowDocOptions] = useState(false);
  const [contacts, setContacts] = useState<ContactDraft[]>([]);
  const [selectedPackages, setSelectedPackages] = useState<LinkedPackageSummaryDto[]>([]);
  const [etag, setEtag] = useState<string | null>(null);
  const [hydratedClientId, setHydratedClientId] = useState<number | null>(null);

  const [packageSearchInput, setPackageSearchInput] = useState('');
  const [packageSearchApplied, setPackageSearchApplied] = useState('');
  const [packageSelectId, setPackageSelectId] = useState('');

  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [contactErrors, setContactErrors] = useState<Record<string, ContactValidationError>>({});
  const [banner, setBanner] = useState<{ tone: 'success' | 'danger' | 'warning' | 'info'; title?: string; message: string } | null>(
    null,
  );
  const [conflictDetected, setConflictDetected] = useState(false);

  const clientQuery = useQuery({
    queryKey: queryKeys.clients.detail(clientId ?? 0),
    queryFn: () => getClient(clientId!),
    enabled: !isNew && isValidId && clientId !== null,
  });

  const worksQuery = useQuery({
    queryKey: queryKeys.works.list({ clientId: clientId ?? 0, page: 0, size: 50 }),
    queryFn: () => listWorks({ clientId: clientId!, page: 0, size: 50 }),
    enabled: !isNew && isValidId && clientId !== null && canReadWorks,
  });

  const packagesQuery = useQuery({
    queryKey: queryKeys.packages.list({ page: 0, size: clientConfig.SELECTOR_PAGE_SIZE, q: packageSearchApplied || undefined }),
    queryFn: () => listPackages({ page: 0, size: clientConfig.SELECTOR_PAGE_SIZE, q: packageSearchApplied || undefined }),
    enabled: isEditing && canConfigDocs,
  });

  function hydrateFromClient(loaded: ClientDto, responseEtag: string | null) {
    setName(loaded.name);
    setLegalRepresentative(loaded.legalRepresentative);
    setDocumentName(loaded.documentName ?? '');
    setContacts(toContactDrafts(loaded));
    setSelectedPackages(loaded.linkedPackages ?? []);
    setEtag(responseEtag ?? loaded.revision);
    setHydratedClientId(loaded.id);
    setConflictDetected(false);
    setFieldErrors({});
    setContactErrors({});
  }

  useEffect(() => {
    if (!isNew && clientQuery.data && hydratedClientId !== clientQuery.data.data.id) {
      hydrateFromClient(clientQuery.data.data, clientQuery.data.etag);
    }
  }, [isNew, clientQuery.data, hydratedClientId]);

  useEffect(() => {
    if (isNew) {
      setIsEditing(true);
    } else if (requestedEdit && canWrite) {
      setIsEditing(true);
    }
  }, [isNew, requestedEdit, canWrite]);

  const availablePackagesToAdd = useMemo(() => {
    const linkedIds = new Set(selectedPackages.map((p) => p.id));
    return (packagesQuery.data?.items ?? []).filter((pkg) => pkg.workId === null && !linkedIds.has(pkg.id));
  }, [packagesQuery.data, selectedPackages]);

  const saveMutation = useMutation({
    mutationFn: async () => {
      const normalizedContacts: ClientContactInput[] = contacts.map((contact) => ({
        ...(contact.id ? { id: contact.id } : {}),
        name: contact.name.trim(),
        phone: contact.phone.trim(),
        email: contact.email.trim(),
      }));
      const trimmedDocName = documentName.trim();
      const basePayload = {
        name: name.trim(),
        legalRepresentative: legalRepresentative.trim(),
        documentName: trimmedDocName ? trimmedDocName : null,
        contacts: normalizedContacts,
        ...(canConfigDocs ? { linkedPackageIds: selectedPackages.map((p) => p.id) } : {}),
      };

      if (isNew) {
        return createClient(basePayload);
      }
      const matchTag = etag ?? clientQuery.data?.etag ?? clientQuery.data?.data.revision ?? '';
      return updateClient(clientId!, basePayload, matchTag);
    },
    onSuccess: async (result) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.clients.all }),
        queryClient.invalidateQueries({ queryKey: queryKeys.packages.all }),
        queryClient.invalidateQueries({ queryKey: queryKeys.works.all }),
        queryClient.invalidateQueries({ queryKey: queryKeys.generations.all }),
      ]);

      if (returnTo) {
        navigate(returnTo);
        return;
      }

      if (isNew) {
        navigate(`/clientes/${result.data.id}`, { replace: true });
        return;
      }

      hydrateFromClient(result.data, result.etag);
      setIsEditing(false);
      if (searchParams.has('modo')) {
        const nextParams = new URLSearchParams(searchParams);
        nextParams.delete('modo');
        setSearchParams(nextParams, { replace: true });
      }
      setBanner({
        tone: 'success',
        title: 'Cambios guardados',
        message: 'La ficha del cliente se actualizó correctamente.',
      });
    },
    onError: (error) => {
      if (error instanceof ApiProblemError) {
        if (error.status === 412 || error.status === 428) {
          setConflictDetected(true);
          setBanner({
            tone: 'warning',
            title: 'Registro actualizado en otra sesión',
            message:
              error.detail ||
              'El cliente cambió desde la última lectura. Tus cambios siguen en pantalla; recarga la versión vigente para continuar.',
          });
          return;
        }
        if (Object.keys(error.errors).length > 0) {
          setFieldErrors(error.errors);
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
        title: 'No se pudo guardar el cliente',
        message: 'Ocurrió un error al comunicarse con el servidor.',
      });
    },
  });

  function validateForm(): boolean {
    const nextFieldErrors: Record<string, string> = {};
    const nextContactErrors: Record<string, ContactValidationError> = {};

    if (!name.trim()) {
      nextFieldErrors.name = 'El nombre o razón social es obligatorio.';
    }
    if (!legalRepresentative.trim()) {
      nextFieldErrors.legalRepresentative = 'El representante legal es obligatorio.';
    }

    for (const contact of contacts) {
      const cErr: ContactValidationError = {};
      if (!contact.name.trim()) {
        cErr.name = 'El nombre del contacto es obligatorio.';
      }
      if (!contact.phone.trim()) {
        cErr.phone = 'El teléfono es obligatorio.';
      }
      const trimmedEmail = contact.email.trim();
      if (!trimmedEmail) {
        cErr.email = 'El correo electrónico es obligatorio.';
      } else if (!EMAIL_PATTERN.test(trimmedEmail)) {
        cErr.email = 'Ingresa un correo electrónico válido.';
      }
      if (Object.keys(cErr).length > 0) {
        nextContactErrors[contact.localKey] = cErr;
      }
    }

    setFieldErrors(nextFieldErrors);
    setContactErrors(nextContactErrors);
    return Object.keys(nextFieldErrors).length === 0 && Object.keys(nextContactErrors).length === 0;
  }

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setBanner(null);
    if (!validateForm()) {
      return;
    }
    saveMutation.mutate();
  }

  function handleAddContact() {
    setContacts((prev) => [...prev, { localKey: makeContactKey(), name: '', phone: '', email: '' }]);
  }

  function handleContactChange(localKey: string, field: 'name' | 'phone' | 'email', value: string) {
    setContacts((prev) =>
      prev.map((item) => (item.localKey === localKey ? { ...item, [field]: value } : item)),
    );
    setContactErrors((prev) => {
      if (!prev[localKey]?.[field]) {
        return prev;
      }
      const next = { ...prev };
      next[localKey] = { ...next[localKey], [field]: undefined };
      return next;
    });
  }

  function handleRemoveContact(localKey: string) {
    setContacts((prev) => prev.filter((item) => item.localKey !== localKey));
    setContactErrors((prev) => {
      const next = { ...prev };
      delete next[localKey];
      return next;
    });
  }

  function handleLinkPackage() {
    const pkgId = Number(packageSelectId);
    if (!pkgId) {
      return;
    }
    const found = (packagesQuery.data?.items ?? []).find((p) => p.id === pkgId);
    if (!found) {
      return;
    }
    if (selectedPackages.some((p) => p.id === found.id)) {
      return;
    }
    const activeCount = found.templates.filter((t) => !t.deleted && t.state === 'CURRENT').length;
    setSelectedPackages((prev) => [
      ...prev,
      { id: found.id, name: found.name, ready: found.ready, activeTemplateCount: activeCount },
    ]);
    setPackageSelectId('');
  }

  function handleUnlinkPackage(pkgId: number) {
    setSelectedPackages((prev) => prev.filter((p) => p.id !== pkgId));
  }

  async function handleReloadLatest() {
    const refetched = await clientQuery.refetch();
    if (refetched.data) {
      hydrateFromClient(refetched.data.data, refetched.data.etag);
      setBanner({
        tone: 'info',
        title: 'Versión vigente recargada',
        message: 'Se cargaron los datos actuales del servidor. Puedes volver a aplicar tus cambios.',
      });
    }
  }

  function handleCancelEdit() {
    if (returnTo) {
      navigate(returnTo);
      return;
    }
    if (isNew) {
      navigate(ROUTES.CLIENTS);
      return;
    }
    if (clientQuery.data) {
      hydrateFromClient(clientQuery.data.data, clientQuery.data.etag);
    }
    setIsEditing(false);
    setBanner(null);
    if (searchParams.has('modo')) {
      const nextParams = new URLSearchParams(searchParams);
      nextParams.delete('modo');
      setSearchParams(nextParams, { replace: true });
    }
  }

  if (!isValidId) {
    return (
      <div className="p-8 max-w-2xl">
        <FeedbackBanner tone="danger" title="Cliente inválido">
          El identificador de cliente indicado en la URL no es válido.
        </FeedbackBanner>
      </div>
    );
  }

  if (!isNew && clientQuery.isLoading) {
    return (
      <div className="p-8 max-w-4xl">
        <Card className="p-6">
          <p className="font-body text-body-md text-on-surface-variant">Cargando ficha de cliente…</p>
        </Card>
      </div>
    );
  }

  if (!isNew && clientQuery.isError) {
    const detail =
      clientQuery.error instanceof ApiProblemError
        ? clientQuery.error.detail
        : 'No se pudo cargar la ficha del cliente.';
    return (
      <div className="p-8 max-w-3xl flex flex-col gap-4">
        <FeedbackBanner tone="danger" title="No se encontró el cliente">
          {detail}
        </FeedbackBanner>
        <div>
          <Link
            to={returnTo ?? ROUTES.CLIENTS}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded border border-border-strong bg-surface-card hover:bg-surface-hover font-label text-label-md text-on-surface"
          >
            Volver a Clientes
          </Link>
        </div>
      </div>
    );
  }

  const clientData = clientQuery.data?.data ?? null;
  const displayedPackages = isEditing ? selectedPackages : (clientData?.linkedPackages ?? []);

  return (
    <div className="flex flex-col flex-1 min-w-0">
      <header className="bg-surface-card border-b border-border-subtle px-6 py-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-col gap-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <h1 className="font-headline text-headline-lg text-on-surface truncate">
              {isNew ? 'Registrar cliente' : clientData?.name ?? 'Ficha de cliente'}
            </h1>
            {!isNew && !isEditing && (
              <StatusBadge tone="neutral">
                <span className="material-symbols-outlined text-label-md" aria-hidden="true">lock</span>
                Modo visualización
              </StatusBadge>
            )}
            {isEditing && (
              <StatusBadge tone="accent">
                {isNew ? 'Nuevo registro' : 'Modo edición activo'}
              </StatusBadge>
            )}
          </div>
          <p className="font-body text-body-md text-on-surface-variant">
            {isNew
              ? 'Captura los datos generales, medios de contacto y paquetes documentales del cliente.'
              : 'Consulta y administración de datos generales, obras registradas, contactos y paquetes.'}
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <Link
            to={returnTo ?? ROUTES.CLIENTS}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded border border-border-strong bg-surface-card hover:bg-surface-hover text-on-surface font-label text-label-md transition-colors duration-state-change"
          >
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">arrow_back</span>
            {returnTo ? 'Volver' : 'Volver a Clientes'}
          </Link>
          {!isNew && !isEditing && canWrite && (
            <Button
              variant="primary"
              onClick={() => {
                setBanner(null);
                setIsEditing(true);
              }}
            >
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">edit</span>
              Editar
            </Button>
          )}
        </div>
      </header>

      <main className="p-6 max-w-4xl w-full flex flex-col gap-6">
        {banner && (
          <FeedbackBanner
            tone={banner.tone}
            title={banner.title}
            onDismiss={conflictDetected ? undefined : () => setBanner(null)}
          >
            <div className="flex flex-col gap-2">
              <p>{banner.message}</p>
              {conflictDetected && (
                <div>
                  <Button variant="secondary" onClick={handleReloadLatest}>
                    Recargar versión vigente
                  </Button>
                </div>
              )}
            </div>
          </FeedbackBanner>
        )}

        <form onSubmit={handleSubmit} className="flex flex-col gap-6" noValidate>
          <Card className="p-6 flex flex-col gap-4">
            <h2 className="font-headline text-title-md text-on-surface">Información general</h2>

            {isEditing ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <InputField
                  label="Nombre o razón social"
                  requiredMark
                  value={name}
                  onChange={(event) => {
                    setName(event.target.value);
                    setFieldErrors((prev) => ({ ...prev, name: '' }));
                  }}
                  placeholder="Ej. Constructora del Valle S.A. de C.V."
                  error={fieldErrors.name || undefined}
                />
                <InputField
                  label="Representante legal"
                  requiredMark
                  value={legalRepresentative}
                  onChange={(event) => {
                    setLegalRepresentative(event.target.value);
                    setFieldErrors((prev) => ({ ...prev, legalRepresentative: '' }));
                  }}
                  placeholder="Ej. Ing. Laura Méndez Rojas"
                  error={fieldErrors.legalRepresentative || undefined}
                />
              </div>
            ) : (
              <dl className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <dt className="font-label text-label-sm text-on-surface-variant">Nombre o razón social</dt>
                  <dd className="font-body text-body-strong text-on-surface mt-0.5">{clientData?.name}</dd>
                </div>
                <div>
                  <dt className="font-label text-label-sm text-on-surface-variant">Representante legal</dt>
                  <dd className="font-body text-body-md text-on-surface mt-0.5">{clientData?.legalRepresentative}</dd>
                </div>
              </dl>
            )}

            <div className="border-t border-border-subtle pt-3">
              <button
                type="button"
                aria-expanded={showDocOptions}
                onClick={() => setShowDocOptions((prev) => !prev)}
                className="inline-flex items-center gap-1.5 font-label text-label-md text-on-surface-variant hover:text-on-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-engineering-blue rounded"
              >
                <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                  {showDocOptions ? 'expand_more' : 'chevron_right'}
                </span>
                Denominación documental del cliente (opcional)
              </button>

              {showDocOptions && (
                <div className="mt-3">
                  {isEditing ? (
                    <InputField
                      label="Denominación documental del cliente"
                      value={documentName}
                      onChange={(event) => setDocumentName(event.target.value)}
                      hint="Nombre extendido que se insertará en documentos cuando difiera del nombre corto."
                      error={fieldErrors.documentName || undefined}
                    />
                  ) : (
                    <p className="font-body text-body-md text-on-surface">
                      {clientData?.documentName?.trim() || 'Sin denominación documental específica (usa el nombre principal).'}
                    </p>
                  )}
                </div>
              )}
            </div>
          </Card>

          {!isNew && (
            <Card className="p-6 flex flex-col gap-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-headline text-title-md text-on-surface">Obras registradas</h2>
                <StatusBadge tone="neutral" className="tabular-nums">
                  {clientData?.workCount ?? 0} {(clientData?.workCount ?? 0) === 1 ? 'obra' : 'obras'}
                </StatusBadge>
              </div>
              {!canReadWorks ? (
                <p className="font-body text-body-md text-on-surface-variant">
                  Este cliente tiene {clientData?.workCount ?? 0} obras registradas.
                </p>
              ) : worksQuery.isLoading ? (
                <p className="font-body text-body-md text-on-surface-variant">Cargando obras…</p>
              ) : (worksQuery.data?.items.length ?? 0) === 0 ? (
                <p className="font-body text-body-md text-on-surface-variant">No hay obras registradas para este cliente.</p>
              ) : (
                <ul className="divide-y divide-border-subtle border border-border-subtle rounded">
                  {worksQuery.data!.items.map((work) => (
                    <li key={work.id} className="px-3.5 py-2.5 flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="font-mono text-mono-sm text-on-surface-variant tabular-nums">#{work.id}</span>
                        <span className="font-body text-body-md text-on-surface truncate">{work.name}</span>
                      </div>
                      <Link
                        to={`${ROUTES.WORKS}?clientId=${clientId}`}
                        className="font-label text-label-sm text-engineering-blue hover:underline shrink-0"
                      >
                        Abrir en Obras
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          )}

          <Card className="p-6 flex flex-col gap-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="font-headline text-title-md text-on-surface">Medios de contacto</h2>
                <p className="font-body text-label-sm text-on-surface-variant">
                  Opcionales. Puedes guardar el cliente sin contactos o añadir tantos como necesites.
                </p>
              </div>
              {isEditing && (
                <Button variant="secondary" onClick={handleAddContact}>
                  <span className="material-symbols-outlined text-title-md" aria-hidden="true">add</span>
                  Agregar contacto
                </Button>
              )}
            </div>

            {isEditing ? (
              contacts.length === 0 ? (
                <p className="font-body text-body-md text-on-surface-variant">
                  Sin contactos añadidos todavía.
                </p>
              ) : (
                <div className="flex flex-col gap-3">
                  {contacts.map((contact, idx) => {
                    const rowError = contactErrors[contact.localKey] ?? {};
                    return (
                      <div
                        key={contact.localKey}
                        className="p-4 rounded-md border border-border-subtle bg-surface/50 grid grid-cols-1 md:grid-cols-[1fr_1fr_1fr_auto] gap-3 items-start"
                      >
                        <InputField
                          label={`Nombre de contacto ${idx + 1}`}
                          requiredMark
                          value={contact.name}
                          onChange={(event) => handleContactChange(contact.localKey, 'name', event.target.value)}
                          placeholder="Ej. Arq. Carlos Ruiz"
                          error={rowError.name}
                        />
                        <InputField
                          label={`Teléfono ${idx + 1}`}
                          requiredMark
                          value={contact.phone}
                          onChange={(event) => handleContactChange(contact.localKey, 'phone', event.target.value)}
                          placeholder="Ej. 55 1234 5678"
                          error={rowError.phone}
                        />
                        <InputField
                          label={`Correo electrónico ${idx + 1}`}
                          requiredMark
                          type="email"
                          value={contact.email}
                          onChange={(event) => handleContactChange(contact.localKey, 'email', event.target.value)}
                          placeholder="contacto@empresa.mx"
                          error={rowError.email}
                        />
                        <div className="pt-6">
                          <Button
                            variant="icon"
                            aria-label={`Eliminar contacto ${idx + 1}`}
                            title="Eliminar contacto"
                            onClick={() => handleRemoveContact(contact.localKey)}
                            className="text-on-surface-variant hover:text-danger"
                          >
                            <span className="material-symbols-outlined text-title-md" aria-hidden="true">delete</span>
                          </Button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )
            ) : (clientData?.contacts.length ?? 0) === 0 ? (
              <p className="font-body text-body-md text-on-surface-variant">Sin medios de contacto registrados.</p>
            ) : (
              <ul className="divide-y divide-border-subtle border border-border-subtle rounded">
                {clientData!.contacts.map((contact) => (
                  <li key={contact.id} className="px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2">
                    <span className="font-body text-body-strong text-on-surface">{contact.name}</span>
                    <div className="flex flex-wrap items-center gap-4 font-body text-body-md text-on-surface-variant">
                      <span className="tabular-nums">{contact.phone}</span>
                      <span>{contact.email}</span>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card className="p-6 flex flex-col gap-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="font-headline text-title-md text-on-surface">Paquetes enlazados</h2>
                <p className="font-body text-label-sm text-on-surface-variant">
                  Paquetes documentales disponibles al generar documentación para obras de este cliente.
                </p>
              </div>
              <StatusBadge tone="neutral" className="tabular-nums">
                {displayedPackages.length} {displayedPackages.length === 1 ? 'paquete' : 'paquetes'}
              </StatusBadge>
            </div>

            {displayedPackages.length === 0 ? (
              <p className="font-body text-body-md text-on-surface-variant">
                Este cliente aún no tiene paquetes documentales enlazados.
              </p>
            ) : (
              <ul className="divide-y divide-border-subtle border border-border-subtle rounded">
                {displayedPackages.map((pkg) => (
                  <li key={pkg.id} className="px-3.5 py-2.5 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0 flex-wrap">
                      <span className="font-body text-body-strong text-on-surface">{pkg.name}</span>
                      <StatusBadge tone={pkg.ready ? 'success' : 'warning'}>
                        {pkg.ready ? 'Listo' : 'En preparación'}
                      </StatusBadge>
                      <span className="font-label text-label-sm text-on-surface-variant tabular-nums">
                        {pkg.activeTemplateCount} {pkg.activeTemplateCount === 1 ? 'plantilla' : 'plantillas'}
                      </span>
                    </div>
                    {isEditing && canConfigDocs && (
                      <Button
                        variant="icon"
                        aria-label={`Desenlazar paquete ${pkg.name}`}
                        title="Desenlazar paquete"
                        onClick={() => handleUnlinkPackage(pkg.id)}
                        className="text-on-surface-variant hover:text-danger"
                      >
                        <span className="material-symbols-outlined text-title-md" aria-hidden="true">link_off</span>
                      </Button>
                    )}
                  </li>
                ))}
              </ul>
            )}

            {isEditing && canConfigDocs && (
              <div className="pt-3 border-t border-border-subtle flex flex-col gap-3">
                <div className="flex flex-wrap items-end gap-2">
                  <div className="flex-1 min-w-[200px]">
                    <InputField
                      label="Filtrar paquetes disponibles"
                      value={packageSearchInput}
                      onChange={(event) => setPackageSearchInput(event.target.value)}
                      placeholder="Buscar paquete por nombre…"
                    />
                  </div>
                  <Button
                    variant="secondary"
                    onClick={() => setPackageSearchApplied(packageSearchInput.trim())}
                  >
                    Filtrar
                  </Button>
                </div>

                <div className="flex flex-wrap items-end gap-2">
                  <div className="flex-1 min-w-[240px] flex flex-col gap-1.5">
                    <label htmlFor="link-package-select" className="font-label text-label-md text-on-surface">
                      Enlazar paquete existente
                    </label>
                    <select
                      id="link-package-select"
                      value={packageSelectId}
                      onChange={(event) => setPackageSelectId(event.target.value)}
                      className="w-full px-3 py-2 rounded bg-surface-card border border-border-subtle font-body text-body-md text-on-surface focus:border-engineering-blue focus:ring-1 focus:ring-engineering-blue focus:outline-none"
                    >
                      <option value="">Selecciona un paquete…</option>
                      {availablePackagesToAdd.map((pkg) => (
                        <option key={pkg.id} value={pkg.id}>
                          {pkg.name} {pkg.ready ? '(Listo)' : '(En preparación)'}
                        </option>
                      ))}
                    </select>
                  </div>
                  <Button
                    variant="secondary"
                    onClick={handleLinkPackage}
                    disabled={!packageSelectId}
                  >
                    <span className="material-symbols-outlined text-title-md" aria-hidden="true">add_link</span>
                    Enlazar paquete
                  </Button>
                </div>
              </div>
            )}
          </Card>

          {isEditing && (
            <div className="flex items-center justify-end gap-3 pt-2">
              <Button variant="secondary" onClick={handleCancelEdit} disabled={saveMutation.isPending}>
                Cancelar
              </Button>
              <Button type="submit" variant="primary" loading={saveMutation.isPending}>
                {isNew ? 'Guardar cliente' : 'Guardar cambios'}
              </Button>
            </div>
          )}
        </form>
      </main>
    </div>
  );
}
