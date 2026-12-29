import React, { useMemo, useState } from 'react';
import { Icon } from '../components/Icon';
import { useBrica } from '../context/BricaContext';
import type { Obra, ObraStatus } from '../types/brica';

function formatIsoToDisplay(iso: string): string {
  if (!iso) return '04/12/2026';
  const parts = iso.split('-');
  if (parts.length !== 3) return iso;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

export function RegistrarObraPage() {
  const { clients, obras, packages, route, navigate, saveObra, setPreviewSelection } = useBrica();
  const existingObra = route.id ? obras.find((o) => o.id === route.id) : undefined;
  const isEditing = Boolean(existingObra);

  const [activeStep, setActiveStep] = useState<number>(1);
  const [nombre, setNombre] = useState(
    existingObra?.name ?? 'Centro Cultural La Confianza'
  );
  const [selectedClientName, setSelectedClientName] = useState(
    existingObra?.clientName ?? clients[0]?.name ?? 'Ayuntamiento de Valdepeñas'
  );
  const [contratoFile, setContratoFile] = useState(
    existingObra?.contractFileName ?? ''
  );
  const [presupuestoFile, setPresupuestoFile] = useState(
    existingObra?.budgetFileName ?? ''
  );
  const [ubicacion, setUbicacion] = useState(
    existingObra?.location ?? 'Valdepeñas, Ciudad Real (C/ Real, 42)'
  );
  const [numeroContrato, setNumeroContrato] = useState(
    existingObra?.contractNumber ?? 'CTO-2026-0148'
  );
  const [contratista, setContratista] = useState(
    existingObra?.contractor ?? 'Edificaciones Manchegas S.L.'
  );
  const [estado, setEstado] = useState<ObraStatus>(
    existingObra?.status ?? 'En proceso'
  );
  const [monto, setMonto] = useState(
    existingObra?.contractAmount ?? '485.000,00 €'
  );
  const [iva, setIva] = useState(
    existingObra?.vat ?? '21% (101.850,00 €)'
  );
  const [fechaInicio, setFechaInicio] = useState(
    existingObra?.startDateIso ?? '2026-10-15'
  );
  const [fechaFin, setFechaFin] = useState(
    existingObra?.endDateIso ?? '2027-06-30'
  );
  const [descripcion, setDescripcion] = useState(
    existingObra?.description ??
      'Reforma integral del auditorio y salas de exposición, incluyendo cuadro de mediciones y pliego de condiciones técnicas.'
  );

  const selectedClient = useMemo(
    () => clients.find((c) => c.name === selectedClientName),
    [clients, selectedClientName]
  );

  const clientPackages = useMemo(() => {
    if (!selectedClient) return packages;
    const linked = packages.filter(
      (p) =>
        selectedClient.linkedPackageIds.includes(p.id) ||
        p.clients.includes(selectedClient.name)
    );
    return linked;
  }, [packages, selectedClient]);

  const [selectedPkgId, setSelectedPkgId] = useState<string>(
    existingObra?.selectedPackageId ?? clientPackages[0]?.id ?? packages[0]?.id ?? 'pkg-1'
  );

  const activePkgObj =
    clientPackages.find((p) => p.id === selectedPkgId) ?? clientPackages[0];

  const handleOpenGeneration = () => {
    const newCode =
      existingObra?.code ??
      `EXP-2026-${String(Math.floor(42 + Math.random() * 50)).padStart(3, '0')}`;
    const newObra: Obra = {
      id: existingObra?.id ?? newCode,
      code: newCode,
      name: nombre.trim() || 'Nueva obra sin título',
      clientId: selectedClient?.id ?? 'cli-1',
      clientName: selectedClientName,
      updatedAt: '04/12/2026',
      status: estado,
      pendingDocs: !contratoFile && !presupuestoFile && !isEditing,
      location: ubicacion,
      contractNumber: numeroContrato,
      contractor: contratista,
      contractAmount: monto,
      vat: iva,
      startDate: formatIsoToDisplay(fechaInicio),
      startDateIso: fechaInicio,
      endDate: formatIsoToDisplay(fechaFin),
      endDateIso: fechaFin,
      description: descripcion,
      contractFileName: contratoFile || existingObra?.contractFileName,
      budgetFileName: presupuestoFile || existingObra?.budgetFileName,
      selectedPackageId: activePkgObj?.id ?? 'pkg-1',
      docsCount: existingObra?.docsCount ?? 3,
    };

    saveObra(newObra);
    setPreviewSelection({
      obraId: newObra.id,
      packageKey: activePkgObj?.id ?? 'pkg-1',
      selectedTemplateNames: activePkgObj
        ? activePkgObj.templates.filter((t) => t.vigente).map((t) => t.name)
        : [],
    });
    navigate('/obra-generacion', { id: newObra.id });
  };

  const stepLabels = [
    { num: 1, title: 'Información inicial' },
    { num: 2, title: 'Documentos' },
    { num: 3, title: 'Datos técnicos' },
    { num: 4, title: 'Paquete' },
    { num: 5, title: 'Generación' },
  ];

  const stepSummary = (num: number): string => {
    if (num === 1) return `— ${nombre.trim() || 'Sin nombre'} · ${selectedClientName}`;
    if (num === 2) {
      if (contratoFile || presupuestoFile) {
        return `— ${[contratoFile, presupuestoFile].filter(Boolean).join(' · ')}`;
      }
      return '— Contrato y presupuesto adjuntos';
    }
    if (num === 3) return `— ${ubicacion.trim() || 'Sin ubicación'} · ${estado}`;
    if (num === 4) return activePkgObj ? `— ${activePkgObj.name}` : '— Sin paquete';
    return '';
  };

  return (
    <>
      <header className="bg-surface-card border-b border-border-subtle px-6 py-4 flex items-center justify-between gap-4">
        <div className="flex flex-col gap-1">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => navigate('/obras')}
              className="inline-flex items-center gap-1 font-label text-label-md text-primary hover:underline"
            >
              <Icon name="arrow_back" />
              <span>Volver a Obras</span>
            </button>
            <span className="text-border-strong" aria-hidden="true">
              |
            </span>
            <span className="font-mono text-mono-md text-on-surface-variant">
              {existingObra ? existingObra.code : 'Nuevo expediente'}
            </span>
          </div>
          <h1 className="font-headline text-headline-lg text-on-surface">
            {existingObra ? `Editar obra: ${existingObra.name}` : 'Registrar obra'}
          </h1>
          <p className="font-body text-body-md text-on-surface-variant">
            Flujo en cinco pasos centrados en la obra: desde la creación inicial hasta la generación documental.
          </p>
        </div>
      </header>

      {/* Barra de pasos del flujo */}
      <div className="bg-surface-card border-b border-border-subtle px-6 py-4 overflow-x-auto">
        <ol className="max-w-4xl mx-auto flex items-center justify-between gap-2 min-w-[600px]">
          {stepLabels.map((step, idx) => {
            const isActive = step.num === activeStep;
            const isDone = step.num < activeStep;
            return (
              <li
                key={step.num}
                className={
                  idx < stepLabels.length - 1
                    ? 'flex-1 flex items-center gap-2 min-w-0'
                    : 'flex items-center gap-2 shrink-0'
                }
              >
                <button
                  type="button"
                  onClick={() => setActiveStep(step.num)}
                  className="flex items-center gap-2.5 text-left group whitespace-nowrap shrink-0"
                >
                  <span
                    className={`w-8 h-8 rounded-full font-mono text-mono-sm flex items-center justify-center shrink-0 transition-colors duration-state-change ${
                      isActive
                        ? 'bg-primary text-on-primary'
                        : isDone
                        ? 'bg-success text-on-primary'
                        : 'bg-surface border border-border-strong text-on-surface-variant'
                    }`}
                  >
                    {isDone ? '✓' : step.num}
                  </span>
                  <span
                    className={`font-label text-label-sm truncate ${
                      isActive || isDone ? 'text-on-surface' : 'text-on-surface-variant'
                    }`}
                  >
                    {step.title}
                  </span>
                </button>
                {idx < stepLabels.length - 1 && (
                  <div
                    className="flex-1 border-t border-dashed border-border-strong mx-1"
                    aria-hidden="true"
                  />
                )}
              </li>
            );
          })}
        </ol>
      </div>

      {/* Contenido principal */}
      <main className="p-6">
        <div className="max-w-4xl mx-auto flex flex-col gap-3">
          {/* PASO 1: Información inicial */}
          <section
            aria-label="Paso 1: Información inicial"
            className={`bg-surface-card border rounded-lg overflow-hidden ${
              activeStep === 1 ? 'border-border-strong' : 'border-border-subtle'
            }`}
          >
            <div
              className={`px-5 py-3.5 flex items-center justify-between gap-4 ${
                activeStep === 1 ? 'bg-surface border-b border-border-subtle' : ''
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <span
                  className={`w-6 h-6 rounded-full font-mono text-mono-sm flex items-center justify-center shrink-0 ${
                    activeStep === 1
                      ? 'bg-primary text-on-primary'
                      : activeStep > 1
                      ? 'bg-success text-on-primary'
                      : 'bg-surface border border-border-strong text-on-surface-variant'
                  }`}
                >
                  {activeStep > 1 ? '✓' : '1'}
                </span>
                <span
                  className={`font-headline text-title-md ${
                    activeStep >= 1 ? 'text-on-surface' : 'text-on-surface-variant'
                  }`}
                >
                  Paso 1: Información inicial
                </span>
                {activeStep > 1 && (
                  <span className="font-body text-body-md text-on-surface-variant truncate">
                    {stepSummary(1)}
                  </span>
                )}
              </div>
              {activeStep !== 1 && (
                <button
                  type="button"
                  onClick={() => setActiveStep(1)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-border-subtle bg-surface-card hover:bg-surface-hover font-label text-label-sm text-on-surface transition-colors duration-state-change shrink-0"
                >
                  Cambiar
                </button>
              )}
            </div>

            {activeStep === 1 && (
              <div className="p-6 flex flex-col gap-5">
                <p className="font-body text-body-md text-on-surface-variant">
                  Indica el nombre de la obra y selecciona el cliente al que pertenece el expediente.
                </p>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  <label className="flex flex-col gap-1.5">
                    <span className="font-label text-label-md text-on-surface">
                      Nombre de la obra <span className="text-danger" aria-hidden="true">*</span>
                    </span>
                    <input
                      type="text"
                      required
                      value={nombre}
                      onChange={(e) => setNombre(e.target.value)}
                      placeholder="Ej. Reforma Auditorio Municipal"
                      className="w-full px-3.5 py-2.5 rounded-md bg-surface border border-border-subtle font-body text-body-md text-on-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                    />
                  </label>

                  <label className="flex flex-col gap-1.5">
                    <span className="font-label text-label-md text-on-surface">
                      Cliente <span className="text-danger" aria-hidden="true">*</span>
                    </span>
                    <select
                      value={selectedClientName}
                      onChange={(e) => {
                        const nextName = e.target.value;
                        setSelectedClientName(nextName);
                        const cl = clients.find((c) => c.name === nextName);
                        const firstPkg = packages.find(
                          (p) =>
                            cl &&
                            (cl.linkedPackageIds.includes(p.id) || p.clients.includes(cl.name))
                        );
                        if (firstPkg) setSelectedPkgId(firstPkg.id);
                      }}
                      className="w-full px-3.5 py-2.5 rounded-md bg-surface border border-border-subtle font-body text-body-md text-on-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                    >
                      {clients.map((c) => (
                        <option key={c.id} value={c.name}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                <div className="pt-3 border-t border-border-subtle flex items-center justify-end gap-3">
                  <button
                    type="button"
                    onClick={() => setActiveStep(2)}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-md bg-primary hover:bg-primary-hover text-on-primary font-label text-label-md transition-colors duration-state-change"
                  >
                    <span>Continuar</span>
                    <Icon name="arrow_forward" />
                  </button>
                </div>
              </div>
            )}
          </section>

          {/* PASO 2: Carga de documentos */}
          <section
            aria-label="Paso 2: Carga de documentos"
            className={`bg-surface-card border rounded-lg overflow-hidden ${
              activeStep === 2 ? 'border-border-strong' : 'border-border-subtle'
            }`}
          >
            <div
              className={`px-5 py-3.5 flex items-center justify-between gap-4 ${
                activeStep === 2 ? 'bg-surface border-b border-border-subtle' : ''
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <span
                  className={`w-6 h-6 rounded-full font-mono text-mono-sm flex items-center justify-center shrink-0 ${
                    activeStep === 2
                      ? 'bg-primary text-on-primary'
                      : activeStep > 2
                      ? 'bg-success text-on-primary'
                      : 'bg-surface border border-border-strong text-on-surface-variant'
                  }`}
                >
                  {activeStep > 2 ? '✓' : '2'}
                </span>
                <span
                  className={`font-headline text-title-md ${
                    activeStep >= 2 ? 'text-on-surface' : 'text-on-surface-variant'
                  }`}
                >
                  Paso 2: Carga de documentos
                </span>
                {activeStep > 2 && (
                  <span className="font-body text-body-md text-on-surface-variant truncate">
                    {stepSummary(2)}
                  </span>
                )}
              </div>
              {activeStep !== 2 && (
                <button
                  type="button"
                  onClick={() => setActiveStep(2)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-border-subtle bg-surface-card hover:bg-surface-hover font-label text-label-sm text-on-surface transition-colors duration-state-change shrink-0"
                >
                  Cambiar
                </button>
              )}
            </div>

            {activeStep === 2 && (
              <div className="p-6 flex flex-col gap-5">
                <p className="font-body text-body-md text-on-surface-variant">
                  Adjunta el contrato y el presupuesto base de la obra.
                </p>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  <label className="border border-dashed border-border-strong bg-surface hover:bg-surface-hover rounded-lg p-5 flex flex-col items-center justify-center gap-2 text-center cursor-pointer transition-colors duration-state-change">
                    <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-surface-card border border-border-subtle font-label text-label-md text-on-surface">
                      <Icon name="upload" />
                      <span>Subir contrato</span>
                    </span>
                    <span
                      className={`font-label text-label-sm ${
                        contratoFile ? 'text-on-surface font-bold' : 'text-on-surface-variant'
                      }`}
                    >
                      {contratoFile || 'PDF o Word (.docx)'}
                    </span>
                    <input
                      type="file"
                      accept=".pdf,.doc,.docx"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) setContratoFile(file.name);
                      }}
                      className="sr-only"
                    />
                  </label>

                  <label className="border border-dashed border-border-strong bg-surface hover:bg-surface-hover rounded-lg p-5 flex flex-col items-center justify-center gap-2 text-center cursor-pointer transition-colors duration-state-change">
                    <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-surface-card border border-border-subtle font-label text-label-md text-on-surface">
                      <Icon name="upload" />
                      <span>Subir presupuesto</span>
                    </span>
                    <span
                      className={`font-label text-label-sm ${
                        presupuestoFile ? 'text-on-surface font-bold' : 'text-on-surface-variant'
                      }`}
                    >
                      {presupuestoFile || 'Excel (.xlsx) o PDF'}
                    </span>
                    <input
                      type="file"
                      accept=".xlsx,.xls,.pdf"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) setPresupuestoFile(file.name);
                      }}
                      className="sr-only"
                    />
                  </label>
                </div>

                <div className="pt-3 border-t border-border-subtle flex items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => setActiveStep(1)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-surface-card hover:bg-surface-hover text-on-surface border border-border-subtle font-label text-label-md transition-colors duration-state-change"
                  >
                    <Icon name="arrow_back" />
                    <span>Anterior</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveStep(3)}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-md bg-primary hover:bg-primary-hover text-on-primary font-label text-label-md transition-colors duration-state-change"
                  >
                    <span>Continuar</span>
                    <Icon name="arrow_forward" />
                  </button>
                </div>
              </div>
            )}
          </section>

          {/* PASO 3: Datos técnicos */}
          <section
            aria-label="Paso 3: Datos técnicos"
            className={`bg-surface-card border rounded-lg overflow-hidden ${
              activeStep === 3 ? 'border-border-strong' : 'border-border-subtle'
            }`}
          >
            <div
              className={`px-5 py-3.5 flex items-center justify-between gap-4 ${
                activeStep === 3 ? 'bg-surface border-b border-border-subtle' : ''
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <span
                  className={`w-6 h-6 rounded-full font-mono text-mono-sm flex items-center justify-center shrink-0 ${
                    activeStep === 3
                      ? 'bg-primary text-on-primary'
                      : activeStep > 3
                      ? 'bg-success text-on-primary'
                      : 'bg-surface border border-border-strong text-on-surface-variant'
                  }`}
                >
                  {activeStep > 3 ? '✓' : '3'}
                </span>
                <span
                  className={`font-headline text-title-md ${
                    activeStep >= 3 ? 'text-on-surface' : 'text-on-surface-variant'
                  }`}
                >
                  Paso 3: Datos técnicos
                </span>
                {activeStep > 3 && (
                  <span className="font-body text-body-md text-on-surface-variant truncate">
                    {stepSummary(3)}
                  </span>
                )}
              </div>
              {activeStep !== 3 && (
                <button
                  type="button"
                  onClick={() => setActiveStep(3)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-border-subtle bg-surface-card hover:bg-surface-hover font-label text-label-sm text-on-surface transition-colors duration-state-change shrink-0"
                >
                  Cambiar
                </button>
              )}
            </div>

            {activeStep === 3 && (
              <div className="p-6 flex flex-col gap-5">
                <p className="font-body text-body-md text-on-surface-variant">
                  Completa los datos técnicos, contractuales y el estado actual de la obra.
                </p>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  <label className="flex flex-col gap-1.5">
                    <span className="font-label text-label-md text-on-surface">Ubicación</span>
                    <div className="relative flex items-center">
                      <Icon
                        name="location_on"
                        className="text-title-md text-on-surface-variant absolute left-3 pointer-events-none"
                      />
                      <input
                        type="text"
                        value={ubicacion}
                        onChange={(e) => setUbicacion(e.target.value)}
                        className="w-full pl-10 pr-3.5 py-2.5 rounded-md bg-surface border border-border-subtle font-body text-body-md text-on-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                      />
                    </div>
                  </label>

                  <label className="flex flex-col gap-1.5">
                    <span className="font-label text-label-md text-on-surface">
                      Número de contrato
                    </span>
                    <input
                      type="text"
                      value={numeroContrato}
                      onChange={(e) => setNumeroContrato(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-md bg-surface border border-border-subtle font-mono text-mono-md text-on-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                    />
                  </label>

                  <label className="flex flex-col gap-1.5">
                    <span className="font-label text-label-md text-on-surface">Contratista</span>
                    <input
                      type="text"
                      value={contratista}
                      onChange={(e) => setContratista(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-md bg-surface border border-border-subtle font-body text-body-md text-on-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                    />
                  </label>

                  <label className="flex flex-col gap-1.5">
                    <span className="font-label text-label-md text-on-surface">Estado</span>
                    <select
                      value={estado}
                      onChange={(e) => setEstado(e.target.value as ObraStatus)}
                      className="w-full px-3.5 py-2.5 rounded-md bg-surface border border-border-subtle font-body text-body-md text-on-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                    >
                      <option value="En proceso">En proceso</option>
                      <option value="En pausa">En pausa</option>
                      <option value="Terminada">Terminada</option>
                    </select>
                  </label>

                  <label className="flex flex-col gap-1.5">
                    <span className="font-label text-label-md text-on-surface">
                      Monto contratado
                    </span>
                    <input
                      type="text"
                      value={monto}
                      onChange={(e) => setMonto(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-md bg-surface border border-border-subtle font-mono text-mono-md text-on-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                    />
                  </label>

                  <label className="flex flex-col gap-1.5">
                    <span className="font-label text-label-md text-on-surface">IVA</span>
                    <input
                      type="text"
                      value={iva}
                      onChange={(e) => setIva(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-md bg-surface border border-border-subtle font-mono text-mono-md text-on-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                    />
                  </label>

                  <label className="flex flex-col gap-1.5">
                    <span className="font-label text-label-md text-on-surface">
                      Fecha de inicio
                    </span>
                    <input
                      type="date"
                      value={fechaInicio}
                      onChange={(e) => setFechaInicio(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-md bg-surface border border-border-subtle font-mono text-mono-md text-on-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                    />
                  </label>

                  <label className="flex flex-col gap-1.5">
                    <span className="font-label text-label-md text-on-surface">
                      Fecha de terminación
                    </span>
                    <input
                      type="date"
                      value={fechaFin}
                      onChange={(e) => setFechaFin(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-md bg-surface border border-border-subtle font-mono text-mono-md text-on-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                    />
                  </label>
                </div>

                <label className="flex flex-col gap-1.5">
                  <span className="font-label text-label-md text-on-surface">Descripción</span>
                  <textarea
                    rows={2}
                    value={descripcion}
                    onChange={(e) => setDescripcion(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-md bg-surface border border-border-subtle font-body text-body-md text-on-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                  />
                </label>

                <div className="pt-3 border-t border-border-subtle flex items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => setActiveStep(2)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-surface-card hover:bg-surface-hover text-on-surface border border-border-subtle font-label text-label-md transition-colors duration-state-change"
                  >
                    <Icon name="arrow_back" />
                    <span>Anterior</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveStep(4)}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-md bg-primary hover:bg-primary-hover text-on-primary font-label text-label-md transition-colors duration-state-change"
                  >
                    <span>Continuar</span>
                    <Icon name="arrow_forward" />
                  </button>
                </div>
              </div>
            )}
          </section>

          {/* PASO 4: Paquete documental */}
          <section
            aria-label="Paso 4: Paquetes documentales"
            className={`bg-surface-card border rounded-lg overflow-hidden ${
              activeStep === 4 ? 'border-border-strong' : 'border-border-subtle'
            }`}
          >
            <div
              className={`px-5 py-3.5 flex items-center justify-between gap-4 ${
                activeStep === 4 ? 'bg-surface border-b border-border-subtle' : ''
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <span
                  className={`w-6 h-6 rounded-full font-mono text-mono-sm flex items-center justify-center shrink-0 ${
                    activeStep === 4
                      ? 'bg-primary text-on-primary'
                      : activeStep > 4
                      ? 'bg-success text-on-primary'
                      : 'bg-surface border border-border-strong text-on-surface-variant'
                  }`}
                >
                  {activeStep > 4 ? '✓' : '4'}
                </span>
                <span
                  className={`font-headline text-title-md ${
                    activeStep >= 4 ? 'text-on-surface' : 'text-on-surface-variant'
                  }`}
                >
                  Paso 4: Paquete documental
                </span>
                {activeStep > 4 && (
                  <span className="font-body text-body-md text-on-surface-variant truncate">
                    {stepSummary(4)}
                  </span>
                )}
              </div>
              {activeStep !== 4 && (
                <button
                  type="button"
                  onClick={() => setActiveStep(4)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-border-subtle bg-surface-card hover:bg-surface-hover font-label text-label-sm text-on-surface transition-colors duration-state-change shrink-0"
                >
                  Cambiar
                </button>
              )}
            </div>

            {activeStep === 4 && (
              <div className="p-6 flex flex-col gap-5">
                <p className="font-body text-body-md text-on-surface-variant">
                  ¿Con cuál de los paquetes enlazados a{' '}
                  <strong className="text-on-surface">{selectedClientName}</strong> deseas trabajar
                  en esta obra?
                </p>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {clientPackages.length === 0 ? (
                    <div className="md:col-span-3 p-4 rounded-md bg-surface border border-dashed border-border-strong text-center font-body text-body-md text-on-surface-variant">
                      Este cliente aún no tiene paquetes enlazados. Puedes enlazar uno desde su ficha de cliente.
                    </div>
                  ) : (
                    clientPackages.map((pkg) => {
                      const isSelected = activePkgObj?.id === pkg.id;
                      const vigentes = pkg.templates.filter((t) => t.vigente).length;
                      return (
                        <label
                          key={pkg.id}
                          className={`p-4 rounded-md flex flex-col gap-1 cursor-pointer transition-colors duration-state-change border ${
                            isSelected
                              ? 'bg-accent-soft border-border-strong'
                              : 'bg-surface hover:bg-surface-hover border-border-subtle'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span
                              className={`font-body text-body-strong ${
                                isSelected ? 'text-on-accent-soft' : 'text-on-surface'
                              }`}
                            >
                              {pkg.name}
                            </span>
                            <input
                              type="radio"
                              name="paquete-sel"
                              checked={isSelected}
                              onChange={() => setSelectedPkgId(pkg.id)}
                              className="w-4 h-4 text-primary focus:ring-2 focus:ring-primary"
                            />
                          </div>
                          <span
                            className={`font-label text-label-sm ${
                              isSelected ? 'text-on-accent-soft' : 'text-on-surface-variant'
                            }`}
                          >
                            {vigentes}{' '}
                            {vigentes === 1 ? 'plantilla vigente' : 'plantillas vigentes'}
                          </span>
                        </label>
                      );
                    })
                  )}
                </div>

                <div className="pt-3 border-t border-border-subtle flex items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => setActiveStep(3)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-surface-card hover:bg-surface-hover text-on-surface border border-border-subtle font-label text-label-md transition-colors duration-state-change"
                  >
                    <Icon name="arrow_back" />
                    <span>Anterior</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveStep(5)}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-md bg-primary hover:bg-primary-hover text-on-primary font-label text-label-md transition-colors duration-state-change"
                  >
                    <span>Continuar</span>
                    <Icon name="arrow_forward" />
                  </button>
                </div>
              </div>
            )}
          </section>

          {/* PASO 5: Generación documental */}
          <section
            aria-label="Paso 5: Generación documental"
            className={`bg-surface-card border rounded-lg overflow-hidden ${
              activeStep === 5 ? 'border-border-strong' : 'border-border-subtle'
            }`}
          >
            <div
              className={`px-5 py-3.5 flex items-center justify-between gap-4 ${
                activeStep === 5 ? 'bg-surface border-b border-border-subtle' : ''
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <span
                  className={`w-6 h-6 rounded-full font-mono text-mono-sm flex items-center justify-center shrink-0 ${
                    activeStep === 5
                      ? 'bg-primary text-on-primary'
                      : 'bg-surface border border-border-strong text-on-surface-variant'
                  }`}
                >
                  5
                </span>
                <span
                  className={`font-headline text-title-md ${
                    activeStep === 5 ? 'text-on-surface' : 'text-on-surface-variant'
                  }`}
                >
                  Paso 5: Generación documental
                </span>
              </div>
            </div>

            {activeStep === 5 && (
              <div className="p-6 flex flex-col gap-5">
                <p className="font-body text-body-md text-on-surface-variant">
                  Todo está listo. Pasa a la pantalla de generación para revisar errores, previsualizar y emitir el paquete final.
                </p>

                <div className="pt-3 border-t border-border-subtle flex flex-wrap items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => setActiveStep(4)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-surface-card hover:bg-surface-hover text-on-surface border border-border-subtle font-label text-label-md transition-colors duration-state-change"
                  >
                    <Icon name="arrow_back" />
                    <span>Anterior</span>
                  </button>

                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => navigate('/obras')}
                      className="inline-flex items-center px-4 py-2 rounded-md bg-surface-card hover:bg-surface-hover text-on-surface border border-border-subtle font-label text-label-md transition-colors duration-state-change"
                    >
                      Cancelar
                    </button>
                    <button
                      type="button"
                      onClick={handleOpenGeneration}
                      className="inline-flex items-center gap-2 px-4 py-2 rounded-md bg-primary hover:bg-primary-hover text-on-primary font-label text-label-md transition-colors duration-state-change"
                    >
                      <Icon name="arrow_forward" />
                      <span>Abrir generación documental</span>
                    </button>
                  </div>
                </div>
              </div>
            )}
          </section>
        </div>
      </main>
    </>
  );
}
