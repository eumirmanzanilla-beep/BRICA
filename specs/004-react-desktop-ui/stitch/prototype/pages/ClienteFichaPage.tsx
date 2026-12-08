import React, { useEffect, useState } from 'react';
import { Icon } from '../components/Icon';
import { useBrica } from '../context/BricaContext';
import type { Client, ClientContact, ObraStatus } from '../types/brica';

function obraBadgeStyle(status: ObraStatus) {
  if (status === 'Terminada') {
    return {
      container: 'bg-success-tint/70 text-on-success-tint',
      dot: 'bg-success',
    };
  }
  if (status === 'En pausa') {
    return {
      container: 'bg-danger-tint/70 text-on-danger-tint',
      dot: 'bg-danger',
    };
  }
  return {
    container: 'bg-warning-tint/70 text-on-warning-tint',
    dot: 'bg-warning',
  };
}

export function ClienteFichaPage() {
  const { clients, obras, packages, route, navigate, saveClient } = useBrica();
  const isNew = !route.id || route.id === 'nuevo';
  const existingClient = isNew ? undefined : clients.find((c) => c.id === route.id) || clients[0];

  const [isEditing, setIsEditing] = useState(
    isNew || route.query.modo === 'editar'
  );
  const [name, setName] = useState(existingClient?.name ?? '');
  const [representative, setRepresentative] = useState(existingClient?.representative ?? '');
  const [contacts, setContacts] = useState<ClientContact[]>(
    existingClient?.contacts ?? [
      { id: `cnt-${Date.now()}`, name: '', phone: '', email: '' },
    ]
  );
  const [linkedPkgIds, setLinkedPkgIds] = useState<string[]>(
    existingClient?.linkedPackageIds ?? ['pkg-1', 'pkg-2']
  );
  const [selectedPkgToAdd, setSelectedPkgToAdd] = useState<string>(packages[0]?.id ?? 'pkg-1');
  const [saveFeedback, setSaveFeedback] = useState(false);

  useEffect(() => {
    if (isNew) {
      setName('');
      setRepresentative('');
      setContacts([{ id: `cnt-${Date.now()}`, name: '', phone: '', email: '' }]);
      setLinkedPkgIds([]);
      setIsEditing(true);
    } else if (existingClient) {
      setName(existingClient.name);
      setRepresentative(existingClient.representative);
      setContacts(existingClient.contacts);
      setLinkedPkgIds(existingClient.linkedPackageIds);
      setIsEditing(route.query.modo === 'editar');
    }
    setSaveFeedback(false);
  }, [route.id, route.query.modo, isNew, existingClient]);

  const clientObras = existingClient
    ? obras.filter(
        (o) => o.clientId === existingClient.id || o.clientName === existingClient.name
      )
    : [];

  const handleAddContact = () => {
    setContacts((prev) => [
      ...prev,
      { id: `cnt-${Date.now()}`, name: '', phone: '', email: '' },
    ]);
  };

  const handleUpdateContact = (id: string, field: keyof ClientContact, value: string) => {
    setContacts((prev) =>
      prev.map((c) => (c.id === id ? { ...c, [field]: value } : c))
    );
  };

  const handleRemoveContact = (id: string) => {
    if (contacts.length <= 1) return;
    setContacts((prev) => prev.filter((c) => c.id !== id));
  };

  const handleLinkPackage = () => {
    if (selectedPkgToAdd && !linkedPkgIds.includes(selectedPkgToAdd)) {
      setLinkedPkgIds((prev) => [...prev, selectedPkgToAdd]);
    }
  };

  const handleUnlinkPackage = (pkgId: string) => {
    setLinkedPkgIds((prev) => prev.filter((id) => id !== pkgId));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !representative.trim()) return;

    const newClient: Client = {
      id: existingClient ? existingClient.id : `cli-${Date.now()}`,
      cif: existingClient?.cif ?? `B${Math.floor(10000000 + Math.random() * 89999999)}`,
      name: name.trim(),
      representative: representative.trim(),
      contacts: contacts.filter((c) => c.name.trim() || c.phone.trim() || c.email.trim()),
      linkedPackageIds: linkedPkgIds,
    };

    if (newClient.contacts.length === 0) {
      newClient.contacts = [
        {
          id: `cnt-${Date.now()}`,
          name: representative.trim(),
          phone: '—',
          email: '—',
        },
      ];
    }

    saveClient(newClient);
    setSaveFeedback(true);
    if (isNew) {
      navigate('/cliente-ficha', { id: newClient.id, query: { modo: 'editar' } });
    }
  };

  return (
    <>
      <header className="bg-surface-card border-b border-border-subtle px-6 py-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-col gap-1">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => navigate('/clientes')}
              className="inline-flex items-center gap-1 font-label text-label-md text-primary hover:underline"
            >
              <Icon name="arrow_back" />
              <span>Volver a Clientes</span>
            </button>
            <span className="text-border-strong" aria-hidden="true">
              |
            </span>
            <span className="font-mono text-mono-md text-on-surface-variant">
              {isNew ? 'Nuevo cliente' : existingClient?.cif}
            </span>
          </div>
          <h1 className="font-headline text-headline-lg text-on-surface">
            {isNew ? 'Registrar cliente' : existingClient?.name || 'Ficha de cliente'}
          </h1>
        </div>

        {!isNew && (
          <div className="inline-flex items-center gap-1 p-1 bg-surface border border-border-subtle rounded-lg shrink-0">
            <button
              type="button"
              onClick={() => setIsEditing(false)}
              className={`px-3 py-1.5 rounded-md font-label text-label-sm transition-colors whitespace-nowrap ${
                !isEditing
                  ? 'bg-surface-card text-on-surface shadow-sm'
                  : 'text-on-surface-variant hover:text-on-surface'
              }`}
            >
              Visualizar
            </button>
            <button
              type="button"
              onClick={() => setIsEditing(true)}
              className={`px-3 py-1.5 rounded-md font-label text-label-sm transition-colors whitespace-nowrap ${
                isEditing
                  ? 'bg-surface-card text-on-surface shadow-sm'
                  : 'text-on-surface-variant hover:text-on-surface'
              }`}
            >
              Editar
            </button>
          </div>
        )}
      </header>

      <main className="p-6 flex flex-col gap-6">
        {/* Aviso de estado del modo actual */}
        <div className="bg-surface-card border border-border-subtle rounded-lg px-4 py-3 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <Icon
              name={isEditing ? 'edit' : 'lock'}
              className="text-title-md text-on-surface-variant"
            />
            <span className="font-body text-body-md text-on-surface-variant">
              {isEditing
                ? 'Modo edición activo: modifique los datos generales, medios de contacto o paquetes enlazados.'
                : 'Modo visualización: los campos están bloqueados para evitar cambios accidentales.'}
            </span>
          </div>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full whitespace-nowrap bg-success-tint text-on-success-tint font-label text-label-sm shrink-0">
            <span className="w-1.5 h-1.5 rounded-full bg-success shrink-0" aria-hidden="true" />
            <span>Cliente activo</span>
          </span>
        </div>

        {/* Formulario unificado */}
        <form
          onSubmit={handleSubmit}
          className="bg-surface-card border border-border-subtle rounded-lg p-6 flex flex-col gap-6"
        >
          {/* Cabecera interna del formulario */}
          <div className="pb-4 border-b border-border-subtle flex items-start justify-between gap-4">
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-md bg-surface border border-border-subtle flex items-center justify-center text-on-surface shrink-0">
                <Icon name="business" />
              </div>
              <div className="flex flex-col gap-0.5">
                <h2 className="font-headline text-title-md text-on-surface">
                  Información general
                </h2>
                <p className="font-body text-body-md text-on-surface-variant">
                  Datos de identificación del cliente, obras vinculadas y medios de contacto.
                </p>
              </div>
            </div>
            <span className="font-label text-label-sm text-on-surface-variant shrink-0 pt-1">
              Los campos con <span className="text-danger font-bold">*</span> son obligatorios
            </span>
          </div>

          {/* 1. Información general */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-md text-on-surface">
                Nombre del cliente <span className="text-danger" aria-hidden="true">*</span>
              </span>
              <input
                type="text"
                required
                disabled={!isEditing}
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  setSaveFeedback(false);
                }}
                placeholder="Ej. Ayuntamiento de Valdepeñas"
                className="w-full px-3.5 py-2.5 rounded-md border font-body text-body-md text-on-surface placeholder:text-on-surface-variant focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary transition-colors duration-state-change bg-surface-card border-border-strong disabled:bg-surface disabled:text-on-surface-variant"
              />
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-md text-on-surface">
                Representante legal <span className="text-danger" aria-hidden="true">*</span>
              </span>
              <input
                type="text"
                required
                disabled={!isEditing}
                value={representative}
                onChange={(e) => {
                  setRepresentative(e.target.value);
                  setSaveFeedback(false);
                }}
                placeholder="Nombre y apellidos"
                className="w-full px-3.5 py-2.5 rounded-md border font-body text-body-md text-on-surface placeholder:text-on-surface-variant focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary transition-colors duration-state-change bg-surface-card border-border-strong disabled:bg-surface disabled:text-on-surface-variant"
              />
            </label>
          </div>

          {/* 2. Obras registradas */}
          <div className="pt-5 border-t border-border-subtle flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-headline text-title-md text-on-surface">Obras registradas</h3>
              <span className="font-label text-label-sm text-on-surface-variant tabular-nums">
                {clientObras.length} {clientObras.length === 1 ? 'obra' : 'obras'}
              </span>
            </div>
            {clientObras.length === 0 ? (
              <p className="font-body text-body-md text-on-surface-variant">
                Este cliente aún no tiene obras registradas.
              </p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {clientObras.map((obra) => {
                  const st = obraBadgeStyle(obra.status);
                  return (
                    <button
                      key={obra.id}
                      type="button"
                      onClick={() => navigate('/obra-registro', { id: obra.id })}
                      className={`inline-flex items-center gap-2 px-3 py-1 rounded-full font-label text-label-md transition-opacity hover:opacity-85 ${st.container}`}
                    >
                      <span className={`w-2 h-2 rounded-full shrink-0 ${st.dot}`} aria-hidden="true" />
                      <span>{obra.name}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* 3. Medios de contacto */}
          <div className="pt-5 border-t border-border-subtle flex flex-col gap-3">
            <div className="flex items-center justify-between gap-4">
              <div className="flex flex-col">
                <h3 className="font-headline text-title-md text-on-surface">Medios de contacto</h3>
                <p className="font-body text-body-md text-on-surface-variant">
                  Registra una o más personas de contacto con su teléfono y correo.
                </p>
              </div>
              {isEditing && (
                <button
                  type="button"
                  onClick={handleAddContact}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-surface hover:bg-surface-hover text-on-surface border border-border-subtle font-label text-label-sm shrink-0 transition-colors duration-state-change"
                >
                  <Icon name="add" />
                  <span>Añadir contacto</span>
                </button>
              )}
            </div>

            <div className="flex flex-col gap-3">
              {contacts.map((cnt) => (
                <div
                  key={cnt.id}
                  className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end p-3.5 rounded-md bg-surface border border-border-subtle"
                >
                  <label className="md:col-span-4 flex flex-col gap-1">
                    <span className="font-label text-label-sm text-on-surface-variant">Nombre</span>
                    <input
                      type="text"
                      required
                      disabled={!isEditing}
                      value={cnt.name}
                      onChange={(e) => handleUpdateContact(cnt.id, 'name', e.target.value)}
                      placeholder="Nombre completo"
                      className="w-full px-3 py-2 rounded bg-surface-card border border-border-strong font-body text-body-md text-on-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:bg-surface disabled:text-on-surface-variant"
                    />
                  </label>
                  <label className="md:col-span-3 flex flex-col gap-1">
                    <span className="font-label text-label-sm text-on-surface-variant">Número</span>
                    <input
                      type="tel"
                      required
                      disabled={!isEditing}
                      value={cnt.phone}
                      onChange={(e) => handleUpdateContact(cnt.id, 'phone', e.target.value)}
                      placeholder="Teléfono"
                      className="w-full px-3 py-2 rounded bg-surface-card border border-border-strong font-mono text-mono-sm text-on-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:bg-surface disabled:text-on-surface-variant"
                    />
                  </label>
                  <label className="md:col-span-4 flex flex-col gap-1">
                    <span className="font-label text-label-sm text-on-surface-variant">Correo</span>
                    <input
                      type="email"
                      required
                      disabled={!isEditing}
                      value={cnt.email}
                      onChange={(e) => handleUpdateContact(cnt.id, 'email', e.target.value)}
                      placeholder="correo@ejemplo.es"
                      className="w-full px-3 py-2 rounded bg-surface-card border border-border-strong font-body text-body-md text-on-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:bg-surface disabled:text-on-surface-variant"
                    />
                  </label>
                  <div className="md:col-span-1 flex justify-end">
                    {isEditing && (
                      <button
                        type="button"
                        onClick={() => handleRemoveContact(cnt.id)}
                        disabled={contacts.length <= 1}
                        className="p-2 rounded text-on-surface-variant hover:text-danger hover:bg-surface-hover transition-colors duration-state-change disabled:opacity-40"
                        title="Eliminar contacto"
                      >
                        <Icon name="delete" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* 4. Paquetes documentales enlazados */}
          <div className="pt-5 border-t border-border-subtle flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex flex-col">
                <h3 className="font-headline text-title-md text-on-surface">Paquetes enlazados</h3>
                <p className="font-body text-body-md text-on-surface-variant">
                  Enlaza paquetes existentes a este cliente para reutilizarlos al registrar sus obras.
                </p>
              </div>
              {isEditing && (
                <div className="flex items-center gap-2 shrink-0">
                  <label htmlFor="link-pkg-select" className="sr-only">
                    Seleccionar paquete existente
                  </label>
                  <select
                    id="link-pkg-select"
                    value={selectedPkgToAdd}
                    onChange={(e) => setSelectedPkgToAdd(e.target.value)}
                    className="px-3 py-1.5 rounded-md bg-surface border border-border-subtle font-body text-body-md text-on-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                  >
                    {packages.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} ({p.templates.length}{' '}
                        {p.templates.length === 1 ? 'plantilla' : 'plantillas'})
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={handleLinkPackage}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-surface hover:bg-surface-hover text-on-surface border border-border-subtle font-label text-label-sm shrink-0 transition-colors duration-state-change"
                  >
                    <Icon name="link" />
                    <span>Enlazar paquete</span>
                  </button>
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {linkedPkgIds.length === 0 ? (
                <div className="md:col-span-3 p-4 rounded-md bg-surface border border-dashed border-border-strong text-center font-body text-body-md text-on-surface-variant">
                  Sin paquetes enlazados. Selecciona un paquete existente arriba para vincularlo a este cliente.
                </div>
              ) : (
                linkedPkgIds.map((id) => {
                  const pkg = packages.find((p) => p.id === id);
                  if (!pkg) return null;
                  const tplCount = pkg.templates.filter((t) => t.vigente).length;
                  return (
                    <div
                      key={pkg.id}
                      className="p-3.5 rounded-md bg-surface border border-border-subtle flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <Icon name="inventory_2" className="text-title-md text-primary shrink-0" />
                        <div className="flex flex-col min-w-0">
                          <span className="font-body text-body-strong text-on-surface truncate">
                            {pkg.name}
                          </span>
                          <span className="font-label text-label-sm text-on-surface-variant">
                            {tplCount}{' '}
                            {tplCount === 1 ? 'plantilla vigente' : 'plantillas vigentes'}
                          </span>
                        </div>
                      </div>
                      {isEditing && (
                        <button
                          type="button"
                          onClick={() => handleUnlinkPackage(pkg.id)}
                          className="p-1.5 rounded text-on-surface-variant hover:text-danger hover:bg-surface-hover transition-colors duration-state-change shrink-0"
                          title="Desenlazar paquete"
                        >
                          <Icon name="link_off" />
                        </button>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Barra de acciones */}
          <div className="pt-4 border-t border-border-subtle flex flex-wrap items-center justify-between gap-4">
            {saveFeedback && (
              <span className="inline-flex items-center gap-1.5 font-label text-label-md text-success">
                <Icon name="check_circle" />
                <span>Datos del cliente confirmados.</span>
              </span>
            )}
            <div className="flex items-center gap-3 ml-auto">
              <button
                type="button"
                onClick={() => navigate('/clientes')}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-surface-card hover:bg-surface-hover text-on-surface border border-border-subtle font-label text-label-md transition-colors duration-state-change"
              >
                <Icon name="arrow_back" />
                <span>Volver a Clientes</span>
              </button>
              {isEditing && (
                <button
                  type="submit"
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-md bg-primary hover:bg-primary-hover text-on-primary font-label text-label-md transition-colors duration-state-change"
                >
                  <Icon name="check" />
                  <span>Confirmar cambios</span>
                </button>
              )}
            </div>
          </div>
        </form>
      </main>
    </>
  );
}
