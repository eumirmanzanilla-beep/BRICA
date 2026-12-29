import React, { useMemo, useState } from 'react';
import { Icon } from '../components/Icon';
import { useBrica } from '../context/BricaContext';

export function CatalogoDocumentalPage() {
  const { fields, deleteField, navigate } = useBrica();
  const [search, setSearch] = useState('');

  const filteredFields = useMemo(() => {
    const q = search.toLowerCase().trim();
    if (!q) return fields;
    return fields.filter(
      (f) =>
        f.key.toLowerCase().includes(q) ||
        f.label.toLowerCase().includes(q) ||
        f.desc.toLowerCase().includes(q)
    );
  }, [fields, search]);

  return (
    <>
      <header className="bg-surface-card border-b border-border-subtle px-6 py-4 flex items-center justify-between gap-4">
        <div className="flex flex-col gap-0.5">
          <h1 className="font-headline text-headline-lg text-on-surface">
            Catálogo documental
          </h1>
          <p className="font-body text-body-md text-on-surface-variant">
            Creación y administración de campos referenciales para plantillas y generación automática.
          </p>
        </div>

        <button
          type="button"
          onClick={() => navigate('/campo-referencial', { id: 'nuevo' })}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-md bg-primary hover:bg-primary-hover text-on-primary font-label text-label-md transition-colors duration-state-change shrink-0 whitespace-nowrap"
        >
          <Icon name="add" />
          <span>Nuevo campo referencial</span>
        </button>
      </header>

      <main className="p-6 flex flex-col gap-4">
        <section
          aria-label="Buscar campos referenciales"
          className="bg-surface-card border border-border-subtle rounded-lg p-4 flex flex-wrap items-center justify-between gap-4"
        >
          <label className="relative flex items-center w-full max-w-md">
            <Icon
              name="search"
              className="text-title-md text-on-surface-variant absolute left-3 pointer-events-none"
            />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar por {{CLAVE}}, etiqueta o uso..."
              className="w-full pl-9 pr-3 py-1.5 rounded bg-surface border border-border-subtle font-body text-body-md text-on-surface placeholder:text-on-surface-variant focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            />
          </label>

          <span className="font-label text-label-sm text-on-surface-variant shrink-0 tabular-nums">
            {filteredFields.length}{' '}
            {filteredFields.length === 1 ? 'campo referencial' : 'campos referenciales'}
          </span>
        </section>

        <section aria-label="Listado de campos referenciales">
          <div className="w-full overflow-x-auto border border-border-subtle rounded-lg bg-surface-card">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="h-11 bg-surface border-b border-border-subtle">
                  <th scope="col" className="px-4 font-label text-label-md text-on-surface-variant">
                    Clave
                  </th>
                  <th scope="col" className="px-4 font-label text-label-md text-on-surface-variant">
                    Etiqueta y descripción
                  </th>
                  <th scope="col" className="px-4 font-label text-label-md text-on-surface-variant">
                    Tipo
                  </th>
                  <th
                    scope="col"
                    className="px-4 font-label text-label-md text-on-surface-variant text-right"
                  >
                    Acciones
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-subtle">
                {filteredFields.length === 0 ? (
                  <tr>
                    <td
                      colSpan={4}
                      className="px-6 py-10 text-center font-body text-body-md text-on-surface-variant"
                    >
                      No hay campos referenciales que coincidan con la búsqueda actual.
                    </td>
                  </tr>
                ) : (
                  filteredFields.map((field) => (
                    <tr
                      key={field.id}
                      className="hover:bg-surface-hover transition-colors duration-state-change"
                    >
                      <td className="px-4 py-3 whitespace-nowrap">
                        <code className="px-2 py-1 rounded bg-surface border border-border-subtle font-mono text-mono-sm text-on-surface">
                          {field.key}
                        </code>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-col">
                          <span className="font-body text-body-strong text-on-surface">
                            {field.label}
                          </span>
                          <span className="font-body text-body-md text-on-surface-variant">
                            {field.desc}
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap font-label text-label-sm text-on-surface-variant">
                        {field.type}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() =>
                              navigate('/campo-referencial', {
                                id: field.id,
                                query: { modo: 'editar' },
                              })
                            }
                            title="Editar campo"
                            className="p-1.5 rounded text-on-surface-variant hover:text-on-surface hover:bg-surface transition-colors duration-state-change"
                          >
                            <Icon name="edit" />
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteField(field.id)}
                            title="Eliminar campo"
                            className="p-1.5 rounded text-on-surface-variant hover:text-danger hover:bg-surface transition-colors duration-state-change"
                          >
                            <Icon name="delete" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      </main>
    </>
  );
}
