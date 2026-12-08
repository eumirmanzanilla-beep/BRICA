import type { PreviewPageDto } from '../../generation/api/generationDtos';

export interface DocumentPreviewCanvasProps {
  pages: readonly PreviewPageDto[];
  loading?: boolean;
  documentTitle?: string;
  emptyMessage?: string;
}

export function DocumentPreviewCanvas({
  pages,
  loading = false,
  documentTitle = 'Documento',
  emptyMessage = 'No hay páginas renderizadas para mostrar.',
}: DocumentPreviewCanvasProps) {
  if (loading) {
    return (
      <div className="bg-surface-card border border-border-subtle rounded-lg p-12 text-center font-body text-body-md text-on-surface-variant">
        Renderizando vista previa del documento…
      </div>
    );
  }

  if (pages.length === 0) {
    return (
      <div className="bg-surface-card border border-border-subtle rounded-lg p-12 text-center font-body text-body-md text-on-surface-variant">
        {emptyMessage}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      {pages.map((page, index) => (
        <figure
          key={`${index}-${page.width}x${page.height}`}
          className="bg-surface-card border border-border-subtle rounded-lg p-4 flex flex-col gap-2"
        >
          <figcaption className="font-label text-label-sm text-on-surface-variant tabular-nums">
            {documentTitle} · Página {index + 1} de {pages.length}
          </figcaption>
          <img
            src={`data:image/png;base64,${page.pngBase64}`}
            width={page.width}
            height={page.height}
            alt={`${documentTitle} — página ${index + 1}`}
            className="w-full h-auto border border-border-subtle bg-white"
          />
        </figure>
      ))}
    </div>
  );
}
