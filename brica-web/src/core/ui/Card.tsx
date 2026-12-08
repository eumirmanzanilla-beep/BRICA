import type { HTMLAttributes, ReactNode } from 'react';

export type CardVariant = 'default' | 'action' | 'interactive' | 'dark';

export interface CardProps extends HTMLAttributes<HTMLDivElement> {
  variant?: CardVariant;
  children: ReactNode;
}

const VARIANT_CLASSES: Record<CardVariant, string> = {
  default: 'bg-surface-card border border-border-subtle text-on-surface',
  action: 'bg-surface-card border border-border-strong text-on-surface',
  interactive:
    'bg-surface-card border border-border-subtle hover:border-border-strong hover:bg-surface-hover/40 text-on-surface transition-colors duration-state-change',
  dark: 'bg-primary border border-primary text-on-primary',
};

export function Card({ variant = 'default', className = '', children, ...rest }: CardProps) {
  return (
    <div className={`rounded-lg p-6 ${VARIANT_CLASSES[variant]} ${className}`} {...rest}>
      {children}
    </div>
  );
}
