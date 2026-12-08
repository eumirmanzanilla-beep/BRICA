import { useId, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react';

interface BaseFieldProps {
  label: string;
  requiredMark?: boolean;
  hint?: string;
  error?: string;
  rightSlot?: ReactNode;
  containerClassName?: string;
}

export interface InputFieldProps extends BaseFieldProps, Omit<InputHTMLAttributes<HTMLInputElement>, 'className'> {
  inputClassName?: string;
}

export function InputField({
  label,
  requiredMark,
  hint,
  error,
  rightSlot,
  containerClassName = '',
  inputClassName = '',
  id,
  ...rest
}: InputFieldProps) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const errorId = `${inputId}-error`;
  const hintId = `${inputId}-hint`;
  const describedBy = [hint ? hintId : null, error ? errorId : null].filter(Boolean).join(' ') || undefined;

  return (
    <div className={`flex flex-col gap-1.5 ${containerClassName}`}>
      <label htmlFor={inputId} className="font-label text-label-md text-on-surface">
        {label}
        {requiredMark && <span className="text-danger ml-0.5">*</span>}
      </label>
      <div className="relative flex items-center">
        <input
          id={inputId}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          className={`w-full px-3 py-2 rounded bg-surface-card border font-body text-body-md text-on-surface placeholder:text-on-surface-variant focus:border-engineering-blue focus:ring-1 focus:ring-engineering-blue focus:outline-none disabled:bg-surface disabled:text-on-surface-variant ${
            error ? 'border-danger' : 'border-border-subtle'
          } ${inputClassName}`}
          {...rest}
        />
        {rightSlot}
      </div>
      {hint && !error && (
        <p id={hintId} className="font-label text-label-sm text-on-surface-variant">
          {hint}
        </p>
      )}
      {error && (
        <p id={errorId} role="alert" className="font-label text-label-sm text-danger">
          {error}
        </p>
      )}
    </div>
  );
}

export interface TextAreaFieldProps extends BaseFieldProps, Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, 'className'> {
  textareaClassName?: string;
}

export function TextAreaField({
  label,
  requiredMark,
  hint,
  error,
  containerClassName = '',
  textareaClassName = '',
  id,
  rows = 3,
  ...rest
}: TextAreaFieldProps) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const errorId = `${inputId}-error`;
  const hintId = `${inputId}-hint`;
  const describedBy = [hint ? hintId : null, error ? errorId : null].filter(Boolean).join(' ') || undefined;

  return (
    <div className={`flex flex-col gap-1.5 ${containerClassName}`}>
      <label htmlFor={inputId} className="font-label text-label-md text-on-surface">
        {label}
        {requiredMark && <span className="text-danger ml-0.5">*</span>}
      </label>
      <textarea
        id={inputId}
        rows={rows}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        className={`w-full px-3 py-2 rounded bg-surface-card border font-body text-body-md text-on-surface placeholder:text-on-surface-variant focus:border-engineering-blue focus:ring-1 focus:ring-engineering-blue focus:outline-none disabled:bg-surface disabled:text-on-surface-variant ${
          error ? 'border-danger' : 'border-border-subtle'
        } ${textareaClassName}`}
        {...rest}
      />
      {hint && !error && (
        <p id={hintId} className="font-label text-label-sm text-on-surface-variant">
          {hint}
        </p>
      )}
      {error && (
        <p id={errorId} role="alert" className="font-label text-label-sm text-danger">
          {error}
        </p>
      )}
    </div>
  );
}

export interface SelectFieldProps extends BaseFieldProps, Omit<SelectHTMLAttributes<HTMLSelectElement>, 'className'> {
  selectClassName?: string;
  children: ReactNode;
}

export function SelectField({
  label,
  requiredMark,
  hint,
  error,
  containerClassName = '',
  selectClassName = '',
  id,
  children,
  ...rest
}: SelectFieldProps) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const errorId = `${inputId}-error`;
  const hintId = `${inputId}-hint`;
  const describedBy = [hint ? hintId : null, error ? errorId : null].filter(Boolean).join(' ') || undefined;

  return (
    <div className={`flex flex-col gap-1.5 ${containerClassName}`}>
      <label htmlFor={inputId} className="font-label text-label-md text-on-surface">
        {label}
        {requiredMark && <span className="text-danger ml-0.5">*</span>}
      </label>
      <select
        id={inputId}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        className={`w-full px-3 py-2 rounded bg-surface-card border font-body text-body-md text-on-surface focus:border-engineering-blue focus:ring-1 focus:ring-engineering-blue focus:outline-none disabled:bg-surface disabled:text-on-surface-variant ${
          error ? 'border-danger' : 'border-border-subtle'
        } ${selectClassName}`}
        {...rest}
      >
        {children}
      </select>
      {hint && !error && (
        <p id={hintId} className="font-label text-label-sm text-on-surface-variant">
          {hint}
        </p>
      )}
      {error && (
        <p id={errorId} role="alert" className="font-label text-label-sm text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
