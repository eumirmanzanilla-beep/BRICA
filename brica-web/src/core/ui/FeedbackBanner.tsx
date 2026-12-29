import type { ReactNode } from 'react';

export type BannerTone = 'info' | 'success' | 'warning' | 'danger';

export interface FeedbackBannerProps {
  tone?: BannerTone;
  title?: string;
  children: ReactNode;
  onDismiss?: () => void;
  className?: string;
}

const STYLES: Record<BannerTone, { container: string; icon: string; iconColor: string; text: string }> = {
  info: {
    container: 'bg-accent-soft/60 border-accent-chart/50',
    icon: 'info',
    iconColor: 'text-on-accent-soft',
    text: 'text-on-accent-soft',
  },
  success: {
    container: 'bg-success-tint border-success/30',
    icon: 'check_circle',
    iconColor: 'text-success',
    text: 'text-on-success-tint',
  },
  warning: {
    container: 'bg-warning-tint border-warning/30',
    icon: 'warning',
    iconColor: 'text-warning',
    text: 'text-on-warning-tint',
  },
  danger: {
    container: 'bg-danger-tint border-danger/30',
    icon: 'error',
    iconColor: 'text-danger',
    text: 'text-on-danger-tint',
  },
};

export function FeedbackBanner({
  tone = 'info',
  title,
  children,
  onDismiss,
  className = '',
}: FeedbackBannerProps) {
  const style = STYLES[tone];
  const role = tone === 'danger' || tone === 'warning' ? 'alert' : 'status';

  return (
    <div
      role={role}
      className={`rounded border px-3.5 py-2.5 flex items-start justify-between gap-3 ${style.container} ${className}`}
    >
      <div className="flex items-start gap-2.5 min-w-0">
        <span className={`material-symbols-outlined text-title-md shrink-0 mt-0.5 ${style.iconColor}`} aria-hidden="true">
          {style.icon}
        </span>
        <div className={`font-body text-body-md ${style.text} min-w-0`}>
          {title && <p className="font-label text-label-md font-bold">{title}</p>}
          <div>{children}</div>
        </div>
      </div>
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Cerrar aviso"
          className={`shrink-0 p-1 rounded hover:bg-black/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-engineering-blue ${style.text}`}
        >
          <span className="material-symbols-outlined text-title-md" aria-hidden="true">close</span>
        </button>
      )}
    </div>
  );
}
