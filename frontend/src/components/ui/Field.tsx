import {
  cloneElement,
  useId,
  type InputHTMLAttributes,
  type ReactElement,
  type ReactNode,
  type SelectHTMLAttributes,
} from "react";

import { cx } from "../../lib/cx";
import { Icon } from "./Icon";
import styles from "./Field.module.css";

interface FieldShellProps {
  controlId: string;
  label: string;
  hint?: string;
  error?: string;
  children: ReactElement<{ "aria-describedby"?: string; "aria-invalid"?: boolean }>;
}

function FieldShell({ controlId, label, hint, error, children }: FieldShellProps) {
  const describedBy =
    [hint ? `${controlId}-hint` : null, error ? `${controlId}-error` : null]
      .filter(Boolean)
      .join(" ") || undefined;

  const control = cloneElement(children, {
    "aria-describedby": describedBy,
    "aria-invalid": error ? true : undefined,
  });

  return (
    <div className={styles.field}>
      <label className={styles.label} htmlFor={controlId}>
        {label}
      </label>
      {control}
      {hint && !error && (
        <p id={`${controlId}-hint`} className={styles.hint}>
          {hint}
        </p>
      )}
      {error && (
        <p id={`${controlId}-error`} className={styles.error}>
          {error}
        </p>
      )}
    </div>
  );
}

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  hint?: string;
  error?: string;
}

export function Input({ label, hint, error, id, className, ...rest }: InputProps) {
  const generatedId = useId();
  const controlId = id ?? generatedId;

  return (
    <FieldShell controlId={controlId} label={label} hint={hint} error={error}>
      <input
        id={controlId}
        className={cx(styles.control, error && styles.invalid, className)}
        {...rest}
      />
    </FieldShell>
  );
}

interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  label: string;
  hint?: string;
  error?: string;
  children: ReactNode;
}

export function Select({ label, hint, error, id, className, children, ...rest }: SelectProps) {
  const generatedId = useId();
  const controlId = id ?? generatedId;

  return (
    <FieldShell controlId={controlId} label={label} hint={hint} error={error}>
      <span className={styles.selectWrap}>
        <select
          id={controlId}
          className={cx(styles.control, styles.select, error && styles.invalid, className)}
          {...rest}
        >
          {children}
        </select>
        <span className={styles.chevron} aria-hidden="true">
          <Icon name="chevron-down" size={16} />
        </span>
      </span>
    </FieldShell>
  );
}
