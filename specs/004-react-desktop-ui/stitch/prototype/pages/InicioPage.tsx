import React from 'react';
import { Icon } from '../components/Icon';
import { useBrica } from '../context/BricaContext';

export function InicioPage() {
  const { navigate } = useBrica();

  return (
    <>
      <header className="bg-surface-card border-b border-border-subtle px-6 py-4 flex items-center justify-between gap-4">
        <div className="flex flex-col gap-0.5">
          <h1 className="font-headline text-headline-lg text-on-surface">Inicio</h1>
          <p className="font-body text-body-md text-on-surface-variant">
            Guía rápida con los pasos esenciales para comenzar a trabajar en BRICA.
          </p>
        </div>
        <button
          type="button"
          onClick={() => navigate('/obra-registro')}
          className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded bg-engineering-blue hover:bg-engineering-blue-hover text-on-primary font-label text-label-md border border-engineering-blue transition-colors duration-state-change shrink-0 whitespace-nowrap"
        >
          <Icon name="add" />
          <span>Registrar obra</span>
        </button>
      </header>

      <main className="p-8 flex flex-col gap-6 max-w-5xl">
        <section
          aria-label="Cómo empezar"
          className="bg-surface-card border border-border-subtle rounded-lg p-6 flex flex-col gap-2"
        >
          <h2 className="font-headline text-headline-md text-on-surface">¿Cómo empezar?</h2>
          <p className="font-body text-body-md text-on-surface-variant">
            Siga estos cuatro pasos en orden para configurar su entorno y generar sus primeros documentos de obra.
          </p>
        </section>

        <section
          aria-label="Pasos iniciales"
          className="grid grid-cols-1 md:grid-cols-2 gap-6 items-stretch"
        >
          {/* Paso 1 */}
          <article className="bg-surface-card border border-border-subtle rounded-lg p-6 flex flex-col justify-between gap-5">
            <div className="flex flex-col gap-3">
              <div className="flex items-center gap-3">
                <span className="w-9 h-9 rounded-full bg-primary text-on-primary font-headline text-title-md flex items-center justify-center shrink-0">
                  1
                </span>
                <h3 className="font-headline text-headline-md text-on-surface">
                  Registre un cliente
                </h3>
              </div>
              <p className="font-body text-body-md text-on-surface-variant leading-relaxed">
                Agregue los datos de contacto del promotor, ayuntamiento o empresa con la que va a trabajar.
              </p>
            </div>
            <div className="pt-3 border-t border-border-subtle flex items-center justify-end">
              <button
                type="button"
                onClick={() => navigate('/clientes')}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-md bg-surface hover:bg-surface-hover text-on-surface border border-border-subtle font-label text-label-md transition-colors duration-state-change whitespace-nowrap shrink-0"
              >
                <span>Ir a Clientes</span>
                <Icon name="arrow_forward" />
              </button>
            </div>
          </article>

          {/* Paso 2 */}
          <article className="bg-surface-card border border-border-subtle rounded-lg p-6 flex flex-col justify-between gap-5">
            <div className="flex flex-col gap-3">
              <div className="flex items-center gap-3">
                <span className="w-9 h-9 rounded-full bg-primary text-on-primary font-headline text-title-md flex items-center justify-center shrink-0">
                  2
                </span>
                <h3 className="font-headline text-headline-md text-on-surface">
                  Configure sus paquetes
                </h3>
              </div>
              <p className="font-body text-body-md text-on-surface-variant leading-relaxed">
                Cree un paquete documental, añada sus plantillas y suba las versiones vigentes de cada documento.
              </p>
            </div>
            <div className="pt-3 border-t border-border-subtle flex items-center justify-end">
              <button
                type="button"
                onClick={() => navigate('/paquetes')}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-md bg-surface hover:bg-surface-hover text-on-surface border border-border-subtle font-label text-label-md transition-colors duration-state-change whitespace-nowrap shrink-0"
              >
                <span>Ir a Paquetes</span>
                <Icon name="arrow_forward" />
              </button>
            </div>
          </article>

          {/* Paso 3 */}
          <article className="bg-primary text-on-primary rounded-lg p-6 flex flex-col justify-between gap-5">
            <div className="flex flex-col gap-3">
              <div className="flex items-center gap-3">
                <span className="w-9 h-9 rounded-full bg-accent-soft text-on-accent-soft font-headline text-title-md flex items-center justify-center shrink-0">
                  3
                </span>
                <h3 className="font-headline text-headline-md text-on-primary">
                  Registre su primera obra
                </h3>
              </div>
              <p className="font-body text-body-md text-on-sidebar-muted leading-relaxed">
                Asigne la obra al cliente, cargue el contrato y el presupuesto, y seleccione el paquete a utilizar.
              </p>
            </div>
            <div className="pt-3 border-t border-sidebar-hover flex items-center justify-end">
              <button
                type="button"
                onClick={() => navigate('/obra-registro')}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-md bg-accent-soft hover:bg-surface-card text-on-accent-soft font-label text-label-md transition-colors duration-state-change whitespace-nowrap shrink-0"
              >
                <span>Registrar obra</span>
                <Icon name="arrow_forward" />
              </button>
            </div>
          </article>

          {/* Paso 4 */}
          <article className="bg-surface-card border border-border-subtle rounded-lg p-6 flex flex-col justify-between gap-5">
            <div className="flex flex-col gap-3">
              <div className="flex items-center gap-3">
                <span className="w-9 h-9 rounded-full bg-primary text-on-primary font-headline text-title-md flex items-center justify-center shrink-0">
                  4
                </span>
                <h3 className="font-headline text-headline-md text-on-surface">
                  Genere y revise el historial
                </h3>
              </div>
              <p className="font-body text-body-md text-on-surface-variant leading-relaxed">
                Previsualice y emita los documentos de la obra, y consulte cualquier generación anterior en el historial.
              </p>
            </div>
            <div className="pt-3 border-t border-border-subtle flex items-center justify-end">
              <button
                type="button"
                onClick={() => navigate('/historial')}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-md bg-surface hover:bg-surface-hover text-on-surface border border-border-subtle font-label text-label-md transition-colors duration-state-change whitespace-nowrap shrink-0"
              >
                <span>Ir a Historial</span>
                <Icon name="arrow_forward" />
              </button>
            </div>
          </article>
        </section>
      </main>
    </>
  );
}
