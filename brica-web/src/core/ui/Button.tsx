import type { ButtonHTMLAttributes, ReactNode } from 'react';

export type ButtonVariant = 'primary' | 'secondary' | 'tertiary' | 'destructive' | 'icon';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  loading?: boolean;
  children: ReactNode;
}

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    'bg-engineering-blue hover:bg-engineering-blue-hover text-on-primary border-engineering-blue px-4 py-2 font-label text-label-md',
  secondary:
    'bg-surface-card hover:bg-surface-hover text-on-surface border-border-strong px-4 py-2 font-label text-label-md',
  tertiary:
    'bg-transparent hover:bg-surface-hover text-on-surface border-transparent px-3 py-1.5 font-label text-label-md',
  destructive:
    'bg-danger hover:bg-danger/90 text-on-danger border-danger px-4 py-2 font-label text-label-md',
  icon:
    'bg-transparent hover:bg-surface-hover text-on-surface-variant hover:text-on-surface border-transparent p-1.5',
};

export function Button({
  variant = 'primary',
  loading = false,
  disabled,
  className = '',
  type = 'button',
  children,
  ...rest
}: ButtonProps) {
  const isDisabled = Boolean(disabled || loading);
  return (
    <button
      type={type}
      disabled={isDisabled}
      aria-busy={loading || undefined}
      className={`inline-flex items-center justify-center gap-2 rounded border transition-colors duration-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-engineering-blue focus-visible:ring-offset-1 disabled:opacity-50 disabled:cursor-not-allowed ${VARIANT_CLASSES[variant]} ${className}`}
      {...rest}
    >
      {children}
    </button>
  );
}
