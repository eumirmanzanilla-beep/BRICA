import type { ReactNode } from 'react';

export type BadgeTone = 'success' | 'warning' | 'danger' | 'neutral' | 'accent';

export interface StatusBadgeProps {
  tone?: BadgeTone;
  children: ReactNode;
  className?: string;
}

const TONE_CLASSES: Record<BadgeTone, string> = {
  success: 'bg-success-tint text-on-success-tint border-success/20',
  warning: 'bg-warning-tint text-on-warning-tint border-warning/25',
  danger: 'bg-danger-tint text-on-danger-tint border-danger/25',
  neutral: 'bg-primary-tint text-on-surface border-border-subtle',
  accent: 'bg-accent-soft text-on-accent-soft border-accent-chart/40',
};

export function StatusBadge({ tone = 'neutral', children, className = '' }: StatusBadgeProps) {
  return (
    <span
      className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full border font-label text-label-sm font-bold whitespace-nowrap ${TONE_CLASSES[tone]} ${className}`}
    >
      {children}
    </span>
  );
}
