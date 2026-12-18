'use client';

import React, { forwardRef, useState } from 'react';
import { AlertCircle, Eye, EyeOff } from 'lucide-react';

interface SecretInputProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'type'> {
  label?: string;
  error?: string | null;
  hint?: React.ReactNode;
  labelClassName?: string;
  toggleClassName?: string;
}

const SecretInput = forwardRef<HTMLInputElement, SecretInputProps>(function SecretInput(
  { className = '', toggleClassName = '', label, error, hint, labelClassName, ...props },
  ref
) {
  const [visible, setVisible] = useState(false);
  const hasRightPadding = /(^|\s)pr-/.test(className);

  return (
    <div className="space-y-2">
      {label && (
        <label
          className={
            labelClassName || 'block text-xs font-semibold text-zinc-700 dark:text-zinc-300'
          }
        >
          {label}
        </label>
      )}
      <div className="relative">
        <input
          {...props}
          ref={ref}
          type={visible ? 'text' : 'password'}
          className={`w-full ${hasRightPadding ? '' : 'pr-10'} ${className}`.trim()}
        />
        <button
          type="button"
          onClick={() => setVisible((prev) => !prev)}
          tabIndex={-1}
          aria-label={visible ? 'Ocultar clave' : 'Mostrar clave'}
          title={visible ? 'Ocultar clave' : 'Mostrar clave'}
          className={`absolute inset-y-0 right-0 flex items-center pr-3 text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200 transition-colors ${
            toggleClassName || ''
          }`}
        >
          {visible ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
        </button>
      </div>
      {error ? (
        <p className="text-[11px] text-red-500 font-semibold flex items-center gap-1">
          <AlertCircle className="w-3 h-3 shrink-0" />
          <span>{error}</span>
        </p>
      ) : (
        hint && <p className="text-[11px] text-zinc-400 dark:text-zinc-500">{hint}</p>
      )}
    </div>
  );
});

export default SecretInput;
