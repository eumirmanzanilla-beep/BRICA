import { Button } from './Button';

export interface InlineConfirmBoxProps {
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  loading?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export function InlineConfirmBox({
  title,
  description,
  confirmLabel = 'Confirmar baja lógica',
  cancelLabel = 'Cancelar',
  loading = false,
  onConfirm,
  onCancel,
}: InlineConfirmBoxProps) {
  return (
    <div role="region" aria-label={title} className="rounded-md border border-danger/35 bg-danger-tint p-4 flex flex-col gap-3">
      <div className="flex items-start gap-2.5">
        <span className="material-symbols-outlined text-title-md text-danger shrink-0 mt-0.5" aria-hidden="true">
          warning
        </span>
        <div className="flex flex-col gap-1">
          <p className="font-label text-label-md text-on-danger-tint">{title}</p>
          <p className="font-body text-body-md text-on-danger-tint">{description}</p>
        </div>
      </div>
      <div className="flex items-center justify-end gap-2">
        <Button variant="secondary" onClick={onCancel} disabled={loading}>
          {cancelLabel}
        </Button>
        <Button variant="destructive" onClick={onConfirm} loading={loading}>
          {confirmLabel}
        </Button>
      </div>
    </div>
  );
}
