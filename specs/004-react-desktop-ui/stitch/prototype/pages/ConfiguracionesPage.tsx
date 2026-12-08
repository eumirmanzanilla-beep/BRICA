import React, { useState } from 'react';
import { Icon } from '../components/Icon';
import { useBrica } from '../context/BricaContext';

export function ConfiguracionesPage() {
  const { obras, clients, deleteObra, deleteClient } = useBrica();

  const [selectedObraId, setSelectedObraId] = useState('');
  const [confirmObraOpen, setConfirmObraOpen] = useState(false);

  const [selectedClienteId, setSelectedClienteId] = useState('');
  const [confirmClienteOpen, setConfirmClienteOpen] = useState(false);

  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);

  const selectedObra = obras.find((o) => o.id === selectedObraId);
  const selectedClient = clients.find((c) => c.id === selectedClienteId);

  const handleConfirmDeleteObra = () => {
    if (!selectedObra) return;
    const removed = deleteObra(selectedObra.id);
    setSelectedObraId('');
    setConfirmObraOpen(false);
    if (removed) {
      setFeedbackMsg(`Obra "${removed.code} — ${removed.name}" eliminada correctamente.`);
    }
  };

  const handleConfirmDeleteClient = () => {
    if (!selectedClient) return;
    const removed = deleteClient(selectedClient.id);
    setSelectedClienteId('');
    setConfirmClienteOpen(false);
    if (removed) {
      setFeedbackMsg(`Cliente "${removed.name}" eliminado correctamente.`);
    }
  };

  return (
    <>
      <header className="bg-surface-card border-b border-border-subtle px-6 py-4 flex items-center justify-between gap-4">
        <div className="flex flex-col gap-0.5">
          <h1 className="font-headline text-headline-lg text-on-surface">Configuraciones</h1>
          <p className="font-body text-body-md text-on-surface-variant">
            Administración del sistema y eliminación permanente de obras y clientes.
          </p>
        </div>
      </header>

      <main className="p-6 flex flex-col gap-6 max-w-4xl">
        {/* Aviso de resultado */}
        {feedbackMsg && (
          <div
            role="status"
            aria-live="polite"
            className="bg-success-tint border border-success/30 rounded-lg px-4 py-3 flex items-center justify-between gap-3"
          >
            <div className="flex items-center gap-2.5">
              <Icon name="check_circle" className="text-title-md text-on-success-tint" />
              <p className="font-body text-body-md text-on-success-tint">{feedbackMsg}</p>
            </div>
            <button
              type="button"
              onClick={() => setFeedbackMsg(null)}
              aria-label="Cerrar aviso"
              className="inline-flex items-center justify-center p-1 rounded text-on-success-tint hover:bg-success/10 transition-colors duration-state-change"
            >
              <Icon name="close" />
            </button>
          </div>
        )}

        {/* Tarjeta: Eliminar una obra */}
        <section
          aria-labelledby="titulo-eliminar-obra"
          className="bg-surface-card border border-border-subtle rounded-lg p-6 flex flex-col gap-5"
        >
          <div className="flex items-start justify-between gap-4 border-b border-border-subtle pb-4">
            <div className="flex flex-col gap-1">
              <div className="flex items-center gap-2">
                <Icon name="folder_delete" className="text-title-md text-danger" />
                <h2
                  id="titulo-eliminar-obra"
                  className="font-headline text-headline-md text-on-surface"
                >
                  Eliminar una obra
                </h2>
              </div>
              <p className="font-body text-body-md text-on-surface-variant">
                Seleccione una obra registrada para eliminarla permanentemente junto con sus documentos asociados.
              </p>
            </div>
          </div>

          <div className="flex flex-col gap-4">
            <div className="flex flex-col gap-1.5">
              <label htmlFor="select-obra" className="font-label text-label-md text-on-surface">
                Obra a eliminar
              </label>
              <select
                id="select-obra"
                disabled={obras.length === 0}
                value={selectedObraId}
                onChange={(e) => {
                  setSelectedObraId(e.target.value);
                  setConfirmObraOpen(false);
                }}
                className="w-full rounded border border-border-strong bg-surface-card px-3 py-2 text-body-md text-on-surface focus:border-primary focus:ring-0"
              >
                <option value="">Seleccione una obra...</option>
                {obras.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.code} — {o.name} ({o.clientName})
                  </option>
                ))}
              </select>
            </div>

            {selectedObra && (
              <div className="bg-surface border border-border-subtle rounded-md p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex flex-col gap-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-mono text-mono-md text-on-surface bg-surface-card border border-border-subtle px-2 py-0.5 rounded">
                      {selectedObra.code}
                    </span>
                    <span className="font-body font-bold text-body-md text-on-surface">
                      {selectedObra.name}
                    </span>
                  </div>
                  <p className="font-label text-label-sm text-on-surface-variant">
                    Cliente: {selectedObra.clientName} · Alta: {selectedObra.updatedAt} ·{' '}
                    {selectedObra.docsCount ?? 3} documentos
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setConfirmObraOpen(true)}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded bg-danger hover:bg-on-danger-tint text-on-danger font-label text-label-md transition-colors duration-state-change shrink-0 whitespace-nowrap"
                >
                  <Icon name="delete" />
                  <span>Eliminar obra</span>
                </button>
              </div>
            )}

            {confirmObraOpen && selectedObra && (
              <div className="bg-danger-tint border border-danger/30 rounded-md p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-start gap-2.5">
                  <Icon name="warning" className="text-title-md text-on-danger-tint shrink-0 mt-0.5" />
                  <p className="font-body text-body-md text-on-danger-tint">
                    Esta acción eliminará la obra y todas sus generaciones registradas de forma irreversible. ¿Desea continuar?
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setConfirmObraOpen(false)}
                    className="inline-flex items-center justify-center px-3.5 py-2 rounded bg-surface-card hover:bg-surface-hover text-on-surface border border-border-strong font-label text-label-md transition-colors duration-state-change"
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    onClick={handleConfirmDeleteObra}
                    className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded bg-danger hover:bg-on-danger-tint text-on-danger font-label text-label-md transition-colors duration-state-change whitespace-nowrap"
                  >
                    Confirmar eliminación
                  </button>
                </div>
              </div>
            )}

            {obras.length === 0 && (
              <p className="text-body-md text-on-surface-variant">
                No hay más obras disponibles para eliminar.
              </p>
            )}
          </div>
        </section>

        {/* Tarjeta: Eliminar un cliente */}
        <section
          aria-labelledby="titulo-eliminar-cliente"
          className="bg-surface-card border border-border-subtle rounded-lg p-6 flex flex-col gap-5"
        >
          <div className="flex items-start justify-between gap-4 border-b border-border-subtle pb-4">
            <div className="flex flex-col gap-1">
              <div className="flex items-center gap-2">
                <Icon name="person_remove" className="text-title-md text-danger" />
                <h2
                  id="titulo-eliminar-cliente"
                  className="font-headline text-headline-md text-on-surface"
                >
                  Eliminar un cliente
                </h2>
              </div>
              <p className="font-body text-body-md text-on-surface-variant">
                Seleccione un cliente del directorio para darlo de baja permanentemente del sistema.
              </p>
            </div>
          </div>

          <div className="flex flex-col gap-4">
            <div className="flex flex-col gap-1.5">
              <label htmlFor="select-cliente" className="font-label text-label-md text-on-surface">
                Cliente a eliminar
              </label>
              <select
                id="select-cliente"
                disabled={clients.length === 0}
                value={selectedClienteId}
                onChange={(e) => {
                  setSelectedClienteId(e.target.value);
                  setConfirmClienteOpen(false);
                }}
                className="w-full rounded border border-border-strong bg-surface-card px-3 py-2 text-body-md text-on-surface focus:border-primary focus:ring-0"
              >
                <option value="">Seleccione un cliente...</option>
                {clients.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.cif})
                  </option>
                ))}
              </select>
            </div>

            {selectedClient && (
              <div className="bg-surface border border-border-subtle rounded-md p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex flex-col gap-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-mono text-mono-md text-on-surface bg-surface-card border border-border-subtle px-2 py-0.5 rounded">
                      {selectedClient.cif}
                    </span>
                    <span className="font-body font-bold text-body-md text-on-surface">
                      {selectedClient.name}
                    </span>
                  </div>
                  <p className="font-label text-label-sm text-on-surface-variant tabular-nums">
                    {
                      obras.filter(
                        (o) =>
                          o.clientId === selectedClient.id ||
                          o.clientName === selectedClient.name
                      ).length
                    }{' '}
                    obras asociadas · {selectedClient.linkedPackageIds.length} paquetes vinculados
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setConfirmClienteOpen(true)}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded bg-danger hover:bg-on-danger-tint text-on-danger font-label text-label-md transition-colors duration-state-change shrink-0 whitespace-nowrap"
                >
                  <Icon name="delete" />
                  <span>Eliminar cliente</span>
                </button>
              </div>
            )}

            {confirmClienteOpen && selectedClient && (
              <div className="bg-danger-tint border border-danger/30 rounded-md p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-start gap-2.5">
                  <Icon name="warning" className="text-title-md text-on-danger-tint shrink-0 mt-0.5" />
                  <p className="font-body text-body-md text-on-danger-tint">
                    Esta acción eliminará el cliente seleccionado y su vinculación con obras y paquetes. ¿Desea continuar?
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setConfirmClienteOpen(false)}
                    className="inline-flex items-center justify-center px-3.5 py-2 rounded bg-surface-card hover:bg-surface-hover text-on-surface border border-border-strong font-label text-label-md transition-colors duration-state-change"
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    onClick={handleConfirmDeleteClient}
                    className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded bg-danger hover:bg-on-danger-tint text-on-danger font-label text-label-md transition-colors duration-state-change whitespace-nowrap"
                  >
                    Confirmar eliminación
                  </button>
                </div>
              </div>
            )}

            {clients.length === 0 && (
              <p className="text-body-md text-on-surface-variant">
                No hay más clientes disponibles para eliminar.
              </p>
            )}
          </div>
        </section>
      </main>
    </>
  );
}
