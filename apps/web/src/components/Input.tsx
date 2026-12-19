import { useId } from 'react';
import type { InputHTMLAttributes } from 'react';
import { FormError } from './FormError';

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  error?: string | null;
}

export function Input({ label, error, className = '', ...rest }: InputProps) {
  const id = useId();
  const errorId = `${id}-error`;
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-sm font-medium text-slate-800">
        {label}
      </label>
      <input
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? errorId : undefined}
        className={`min-h-11 rounded-md border px-3 text-base focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-indigo-600 ${
          error ? 'border-red-600' : 'border-slate-300'
        } ${className}`}
        {...rest}
      />
      <FormError id={errorId} message={error} />
    </div>
  );
}
