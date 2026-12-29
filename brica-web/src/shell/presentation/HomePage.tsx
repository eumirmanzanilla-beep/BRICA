import { Link } from 'react-router-dom';
import { ROUTES } from '../../config/clientConfig';
import { useAuthSession } from '../../core/http/serverSession';
import { ROUTE_PERMISSIONS, satisfiesAccessRule, type RouteAccessRule } from '../../core/navigation/permissions';

interface StepGuideCard {
  step: number;
  title: string;
  description: string;
  ctaLabel: string;
  to: string;
  access: RouteAccessRule;
  featured?: boolean;
}

const STEP_CARDS: readonly StepGuideCard[] = [
  {
    step: 1,
    title: 'Registre un cliente',
    description: 'Agregue los datos de contacto del promotor, ayuntamiento o empresa con la que va a trabajar.',
    ctaLabel: 'Ir a Clientes',
    to: ROUTES.CLIENTS,
    access: ROUTE_PERMISSIONS.CLIENTS,
  },
  {
    step: 2,
    title: 'Configure sus paquetes',
    description: 'Cree un paquete documental, añada sus plantillas y suba las versiones vigentes de cada documento.',
    ctaLabel: 'Ir a Paquetes',
    to: ROUTES.PACKAGES,
    access: ROUTE_PERMISSIONS.PACKAGES,
  },
  {
    step: 3,
    title: 'Registre su primera obra',
    description: 'Asigne la obra al cliente, cargue el contrato y el presupuesto, y seleccione el paquete a utilizar.',
    ctaLabel: 'Registrar obra',
    to: ROUTES.WORK_NEW,
    access: ROUTE_PERMISSIONS.WORKS_WRITE,
    featured: true,
  },
  {
    step: 4,
    title: 'Genere y revise el historial',
    description: 'Previsualice y emita los documentos de la obra, y consulte cualquier generación anterior en el historial.',
    ctaLabel: 'Ir a Historial',
    to: ROUTES.HISTORY,
    access: ROUTE_PERMISSIONS.HISTORY,
  },
];

export function HomePage() {
  const { account } = useAuthSession();
  const canCreateWork = satisfiesAccessRule(account, ROUTE_PERMISSIONS.WORKS_WRITE);
  const visibleCards = STEP_CARDS.filter((card) => satisfiesAccessRule(account, card.access));

  return (
    <div className="flex flex-col flex-1">
      <header className="bg-surface-card border-b border-border-subtle px-6 py-4 flex items-center justify-between gap-4">
        <div className="flex flex-col gap-0.5">
          <h1 className="font-headline text-headline-lg text-on-surface">Inicio</h1>
          <p className="font-body text-body-md text-on-surface-variant">
            Guía rápida con los pasos esenciales para comenzar a trabajar en BRICA.
          </p>
        </div>
        {canCreateWork && (
          <Link
            to={ROUTES.WORK_NEW}
            className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded bg-engineering-blue hover:bg-engineering-blue-hover text-on-primary font-label text-label-md border border-engineering-blue transition-colors duration-state-change shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-engineering-blue focus-visible:ring-offset-1"
          >
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
              add
            </span>
            <span>Registrar obra</span>
          </Link>
        )}
      </header>

      <main className="p-8 flex flex-col gap-6 max-w-5xl">
        <section
          aria-label="Cómo empezar"
          className="bg-surface-card border border-border-subtle rounded-lg p-6 flex flex-col gap-2"
        >
          <h2 className="font-headline text-headline-md text-on-surface">¿Cómo empezar?</h2>
          <p className="font-body text-body-md text-on-surface-variant">
            Siga los pasos disponibles según su rol para consultar registros, configurar paquetes o emitir documentos de obra.
          </p>
        </section>

        <section aria-label="Pasos iniciales" className="grid grid-cols-1 md:grid-cols-2 gap-6 items-stretch">
          {visibleCards.map((card) =>
            card.featured ? (
              <article
                key={card.step}
                className="bg-primary text-on-primary rounded-lg p-6 flex flex-col justify-between gap-5"
              >
                <div className="flex flex-col gap-3">
                  <div className="flex items-center gap-3">
                    <span className="w-9 h-9 rounded-full bg-accent-soft text-on-accent-soft font-headline text-title-md flex items-center justify-center shrink-0 tabular-nums">
                      {card.step}
                    </span>
                    <h3 className="font-headline text-headline-md text-on-primary">{card.title}</h3>
                  </div>
                  <p className="font-body text-body-md text-on-sidebar-muted leading-relaxed">{card.description}</p>
                </div>
                <div className="pt-3 border-t border-sidebar-hover flex items-center justify-end">
                  <Link
                    to={card.to}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-md bg-accent-soft hover:bg-surface-card text-on-accent-soft font-label text-label-md transition-colors duration-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-soft"
                  >
                    <span>{card.ctaLabel}</span>
                    <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                      arrow_forward
                    </span>
                  </Link>
                </div>
              </article>
            ) : (
              <article
                key={card.step}
                className="bg-surface-card border border-border-subtle rounded-lg p-6 flex flex-col justify-between gap-5"
              >
                <div className="flex flex-col gap-3">
                  <div className="flex items-center gap-3">
                    <span className="w-9 h-9 rounded-full bg-primary text-on-primary font-headline text-title-md flex items-center justify-center shrink-0 tabular-nums">
                      {card.step}
                    </span>
                    <h3 className="font-headline text-headline-md text-on-surface">{card.title}</h3>
                  </div>
                  <p className="font-body text-body-md text-on-surface-variant leading-relaxed">{card.description}</p>
                </div>
                <div className="pt-3 border-t border-border-subtle flex items-center justify-end">
                  <Link
                    to={card.to}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-md bg-surface hover:bg-surface-hover text-on-surface border border-border-subtle font-label text-label-md transition-colors duration-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-engineering-blue"
                  >
                    <span>{card.ctaLabel}</span>
                    <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                      arrow_forward
                    </span>
                  </Link>
                </div>
              </article>
            ),
          )}
        </section>
      </main>
    </div>
  );
}
