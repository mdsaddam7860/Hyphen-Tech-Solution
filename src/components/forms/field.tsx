import type { InputHTMLAttributes, ReactNode } from "react";

export const errorProps = (id: string, error?: string) =>
  ({ id, name: id, "aria-invalid": error ? true : undefined, "aria-describedby": error ? `${id}-error` : undefined }) as const;

export function Field({ id, label, error, children }: { id: string; label: string; error?: string; children: ReactNode }) {
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      {children}
      {error ? <p id={`${id}-error`} className="text-sm text-error">{error}</p> : null}
    </div>
  );
}

export function TextField({ id, label, error, ...input }: { id: string; label: string; error?: string } & InputHTMLAttributes<HTMLInputElement>) {
  return (
    <Field id={id} label={label} error={error}>
      <input className="input" {...errorProps(id, error)} {...input} />
    </Field>
  );
}
