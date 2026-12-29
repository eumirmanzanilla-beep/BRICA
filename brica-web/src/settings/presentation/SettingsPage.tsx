import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { deleteClient, listClients } from '../../clients/api/clientsApi';
import { clientConfig } from '../../config/clientConfig';
import { ApiProblemError } from '../../core/http/apiProblem';
import { queryKeys } from '../../core/http/queryClient';
import { useAuthSession } from '../../core/http/serverSession';
import { hasAllPermissions } from '../../core/navigation/permissions';
import { Button } from '../../core/ui/Button';
import { Card } from '../../core/ui/Card';
import { FeedbackBanner } from '../../core/ui/FeedbackBanner';
import { InlineConfirmBox } from '../../core/ui/InlineConfirmBox';
import { InputField } from '../../core/ui/InputField';
import { StatusBadge } from '../../core/ui/StatusBadge';
import { formatDateMx } from '../../shared/formatters';
import { deleteWork, listWorks } from '../../works/api/worksApi';

export function SettingsPage() {
  const { account } = useAuthSession();
  const queryClient = useQueryClient();

  const canDeleteWorks = hasAllPermissions(account, ['WORKS_WRITE']);
  const canDeleteClients = hasAllPermissions(account, ['CLIENTS_WRITE']);

  const [showInfoBanner, setShowInfoBanner] = useState(true);
  const [workSearch, setWorkSearch] = useState('');
  const [selectedWorkId, setSelectedWorkId] = useState('');
  const [confirmWorkDelete, setConfirmWorkDelete] = useState(false);

  const [clientSearch, setClientSearch] = useState('');
  const [selectedClientId, setSelectedClientId] = useState('');
  const [confirmClientDelete, setConfirmClientDelete] = useState(false);

  const [feedback, setFeedback] = useState<{ tone: 'success' | 'danger'; title?: string; message: string } | null>(null);

  const worksQuery = useQuery({
    queryKey: queryKeys.works.list({
      page: 0,
      size: clientConfig.SELECTOR_PAGE_SIZE,
      q: workSearch.trim() || undefined,
    }),
    queryFn: () =>
      listWorks({
        page: 0,
        size: clientConfig.SELECTOR_PAGE_SIZE,
        q: workSearch.trim() || undefined,
      }),
    enabled: canDeleteWorks,
  });

  const clientsQuery = useQuery({
    queryKey: queryKeys.clients.list({
      page: 0,
      size: clientConfig.SELECTOR_PAGE_SIZE,
      q: clientSearch.trim() || undefined,
    }),
    queryFn: () =>
      listClients({
        page: 0,
        size: clientConfig.SELECTOR_PAGE_SIZE,
        q: clientSearch.trim() || undefined,
      }),
    enabled: canDeleteClients,
  });

  const works = useMemo(() => worksQuery.data?.items ?? [], [worksQuery.data]);
  const clients = useMemo(() => clientsQuery.data?.items ?? [], [clientsQuery.data]);

  const selectedWork = useMemo(
    () => works.find((w) => String(w.id) === selectedWorkId) ?? null,
    [works, selectedWorkId],
  );
  const selectedClient = useMemo(
    () => clients.find((c) => String(c.id) === selectedClientId) ?? null,
    [clients, selectedClientId],
  );

  const deleteWorkMutation = useMutation({
    mutationFn: (id: number) => deleteWork(id),
    onSuccess: async () => {
      const removedName = selectedWork?.name ?? '';
      setConfirmWorkDelete(false);
      setSelectedWorkId('');
      setFeedback({
        tone: 'success',
        title: 'Baja lógica aplicada',
        message: `La obra "${removedName}" fue dada de baja lógica. Su historial documental emitido se conserva.`,
      });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.works.all }),
        queryClient.invalidateQueries({ queryKey: queryKeys.clients.all }),
        queryClient.invalidateQueries({ queryKey: queryKeys.generations.all }),
      ]);
    },
    onError: (err) => {
      setConfirmWorkDelete(false);
      setFeedback({
        tone: 'danger',
        title: 'No se pudo dar de baja la obra',
        message: err instanceof ApiProblemError ? err.detail : 'Error al ejecutar la baja lógica.',
      });
    },
  });

  const deleteClientMutation = useMutation({
    mutationFn: ({ id, revision }: { id: number; revision: string }) => deleteClient(id, revision),
    onSuccess: async () => {
      const removedName = selectedClient?.name ?? '';
      setConfirmClientDelete(false);
      setSelectedClientId('');
      setFeedback({
        tone: 'success',
        title: 'Baja lógica aplicada',
        message: `El cliente "${removedName}" fue dado de baja lógica. Sus obras e historial documental se conservan.`,
      });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.clients.all }),
        queryClient.invalidateQueries({ queryKey: queryKeys.works.all }),
        queryClient.invalidateQueries({ queryKey: queryKeys.packages.all }),
        queryClient.invalidateQueries({ queryKey: queryKeys.generations.all }),
      ]);
    },
    onError: (err) => {
      setConfirmClientDelete(false);
      setFeedback({
        tone: 'danger',
        title: 'No se pudo dar de baja el cliente',
        message: err instanceof ApiProblemError ? err.detail : 'Error al ejecutar la baja lógica del cliente.',
      });
    },
  });

  return (
    <div className="flex flex-col flex-1 min-w-0">
      <header className="bg-surface-card border-b border-border-subtle px-6 py-4">
        <h1 className="font-headline text-headline-lg text-on-surface">Configuraciones</h1>
        <p className="font-body text-body-md text-on-surface-variant">
          Bajas lógicas controladas en dos pasos para obras y clientes activos.
        </p>
      </header>

      <main className="p-6 max-w-5xl w-full flex flex-col gap-6">
        {showInfoBanner && (
          <FeedbackBanner
            tone="info"
            title="Las bajas son lógicas y conservan el historial"
            onDismiss={() => setShowInfoBanner(false)}
          >
            Dar de baja una obra o un cliente los oculta de los listados operativos sin destruir las generaciones emitidas ni los documentos históricos.
          </FeedbackBanner>
        )}

        {feedback && (
          <FeedbackBanner tone={feedback.tone} title={feedback.title} onDismiss={() => setFeedback(null)}>
            {feedback.message}
          </FeedbackBanner>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
          {canDeleteWorks && (
            <Card className="p-6 flex flex-col gap-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-headline text-title-md text-on-surface">Baja lógica de obra</h2>
                <StatusBadge tone="neutral" className="tabular-nums">
                  {worksQuery.data?.total ?? 0} activas
                </StatusBadge>
              </div>

              {worksQuery.isLoading ? (
                <p className="font-body text-body-md text-on-surface-variant">Cargando obras activas…</p>
              ) : works.length === 0 && !workSearch ? (
                <p className="font-body text-body-md text-on-surface-variant">
                  No hay obras activas disponibles para dar de baja.
                </p>
              ) : (
                <>
                  <InputField
                    label="Filtrar obra"
                    value={workSearch}
                    onChange={(event) => {
                      setWorkSearch(event.target.value);
                      setSelectedWorkId('');
                      setConfirmWorkDelete(false);
                    }}
                    placeholder="Buscar por nombre, cliente o número…"
                  />

                  <div className="flex flex-col gap-1.5">
                    <label htmlFor="settings-work-select" className="font-label text-label-md text-on-surface">
                      Seleccionar obra activa
                    </label>
                    <select
                      id="settings-work-select"
                      value={selectedWorkId}
                      onChange={(event) => {
                        setSelectedWorkId(event.target.value);
                        setConfirmWorkDelete(false);
                      }}
                      className="px-3 py-2 rounded bg-surface-card border border-border-subtle font-body text-body-md text-on-surface"
                    >
                      <option value="">Selecciona una obra…</option>
                      {works.map((work) => (
                        <option key={work.id} value={work.id}>
                          #{work.id} · {work.name} ({work.clientName})
                        </option>
                      ))}
                    </select>
                  </div>

                  {selectedWork && (
                    <dl className="p-3.5 rounded bg-surface border border-border-subtle grid grid-cols-1 gap-1.5 text-body-md">
                      <div>
                        <dt className="font-label text-label-sm text-on-surface-variant">Cliente</dt>
                        <dd className="font-body text-on-surface">{selectedWork.clientName}</dd>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <dt className="font-label text-label-sm text-on-surface-variant">Estado</dt>
                          <dd className="font-body text-on-surface">{selectedWork.status}</dd>
                        </div>
                        <div className="text-right">
                          <dt className="font-label text-label-sm text-on-surface-variant">Actualización</dt>
                          <dd className="font-body text-on-surface tabular-nums">
                            {formatDateMx(selectedWork.updatedAt)}
                          </dd>
                        </div>
                      </div>
                    </dl>
                  )}

                  {selectedWork && !confirmWorkDelete && (
                    <div className="flex justify-end">
                      <Button variant="destructive" onClick={() => setConfirmWorkDelete(true)}>
                        Dar de baja obra
                      </Button>
                    </div>
                  )}

                  {selectedWork && confirmWorkDelete && (
                    <InlineConfirmBox
                      title={`Confirmar baja lógica de obra #${selectedWork.id}`}
                      description={`"${selectedWork.name}" dejará de aparecer en Obras activas. El historial de generaciones emitidas permanecerá disponible en Historial.`}
                      loading={deleteWorkMutation.isPending}
                      onCancel={() => setConfirmWorkDelete(false)}
                      onConfirm={() => deleteWorkMutation.mutate(selectedWork.id)}
                    />
                  )}
                </>
              )}
            </Card>
          )}

          {canDeleteClients && (
            <Card className="p-6 flex flex-col gap-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-headline text-title-md text-on-surface">Baja lógica de cliente</h2>
                <StatusBadge tone="neutral" className="tabular-nums">
                  {clientsQuery.data?.total ?? 0} activos
                </StatusBadge>
              </div>

              {clientsQuery.isLoading ? (
                <p className="font-body text-body-md text-on-surface-variant">Cargando clientes activos…</p>
              ) : clients.length === 0 && !clientSearch ? (
                <p className="font-body text-body-md text-on-surface-variant">
                  No hay clientes activos disponibles para dar de baja.
                </p>
              ) : (
                <>
                  <InputField
                    label="Filtrar cliente"
                    value={clientSearch}
                    onChange={(event) => {
                      setClientSearch(event.target.value);
                      setSelectedClientId('');
                      setConfirmClientDelete(false);
                    }}
                    placeholder="Buscar por nombre o representante legal…"
                  />

                  <div className="flex flex-col gap-1.5">
                    <label htmlFor="settings-client-select" className="font-label text-label-md text-on-surface">
                      Seleccionar cliente activo
                    </label>
                    <select
                      id="settings-client-select"
                      value={selectedClientId}
                      onChange={(event) => {
                        setSelectedClientId(event.target.value);
                        setConfirmClientDelete(false);
                      }}
                      className="px-3 py-2 rounded bg-surface-card border border-border-subtle font-body text-body-md text-on-surface"
                    >
                      <option value="">Selecciona un cliente…</option>
                      {clients.map((client) => (
                        <option key={client.id} value={client.id}>
                          {client.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  {selectedClient && (
                    <dl className="p-3.5 rounded bg-surface border border-border-subtle grid grid-cols-1 gap-1.5 text-body-md">
                      <div>
                        <dt className="font-label text-label-sm text-on-surface-variant">Representante legal</dt>
                        <dd className="font-body text-on-surface">{selectedClient.legalRepresentative}</dd>
                      </div>
                      <div className="flex items-center justify-between gap-2 tabular-nums">
                        <div>
                          <dt className="font-label text-label-sm text-on-surface-variant">Obras registradas</dt>
                          <dd className="font-body text-on-surface">{selectedClient.workCount}</dd>
                        </div>
                        <div className="text-right">
                          <dt className="font-label text-label-sm text-on-surface-variant">Paquetes enlazados</dt>
                          <dd className="font-body text-on-surface">{selectedClient.linkedPackageIds.length}</dd>
                        </div>
                      </div>
                    </dl>
                  )}

                  {selectedClient && !confirmClientDelete && (
                    <div className="flex justify-end">
                      <Button variant="destructive" onClick={() => setConfirmClientDelete(true)}>
                        Dar de baja cliente
                      </Button>
                    </div>
                  )}

                  {selectedClient && confirmClientDelete && (
                    <InlineConfirmBox
                      title={`Confirmar baja lógica de "${selectedClient.name}"`}
                      description="El cliente saldrá de los listados activos. Sus obras seguirán visibles con la insignia Cliente dado de baja y el historial documental se conserva."
                      loading={deleteClientMutation.isPending}
                      onCancel={() => setConfirmClientDelete(false)}
                      onConfirm={() =>
                        deleteClientMutation.mutate({
                          id: selectedClient.id,
                          revision: selectedClient.revision,
                        })
                      }
                    />
                  )}
                </>
              )}
            </Card>
          )}
        </div>
      </main>
    </div>
  );
}
