import {
  useId,
  type InputHTMLAttributes,
  type ReactNode,
  type Ref,
} from 'react';
import styles from './TextField.module.css';

interface TextFieldProps extends Omit<
  InputHTMLAttributes<HTMLInputElement>,
  'id'
> {
  label: string;
  hint?: string;
  error?: string;
  /** Contenido a la derecha dentro del campo (p. ej. mostrar contraseña). */
  trailing?: ReactNode;
  ref?: Ref<HTMLInputElement>;
}

/**
 * Campo de texto con etiqueta, ayuda y error asociados por aria-describedby,
 * para que los lectores de pantalla anuncien el motivo de un error.
 */
export function TextField({
  label,
  hint,
  error,
  trailing,
  required,
  className,
  ...inputProps
}: TextFieldProps) {
  const id = useId();
  const hintId = hint ? `${id}-hint` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  const describedBy = [errorId, hintId].filter(Boolean).join(' ') || undefined;

  return (
    <div className={`${styles.field} ${className ?? ''}`}>
      <label htmlFor={id} className={styles.label}>
        {label}
        {required ? (
          <span className={styles.required} aria-hidden="true">
            *
          </span>
        ) : null}
      </label>
      <div
        className={`${styles.control} ${error ? styles.invalid : ''}`.trim()}
      >
        <input
          {...inputProps}
          id={id}
          required={required}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          className={styles.input}
        />
        {trailing ? <div className={styles.trailing}>{trailing}</div> : null}
      </div>
      {error ? (
        <p id={errorId} className={styles.error}>
          {error}
        </p>
      ) : hint ? (
        <p id={hintId} className={styles.hint}>
          {hint}
        </p>
      ) : null}
    </div>
  );
}
