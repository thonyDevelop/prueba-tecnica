import Link from 'next/link';
import type { ButtonHTMLAttributes, ComponentProps, ReactNode } from 'react';
import { Spinner } from './Spinner';
import styles from './Button.module.css';

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger';
type Size = 'sm' | 'md' | 'lg';

interface CommonProps {
  variant?: Variant;
  size?: Size;
  fullWidth?: boolean;
  icon?: ReactNode;
}

function classes({ variant = 'primary', size = 'md', fullWidth }: CommonProps) {
  return [
    styles.button,
    styles[variant],
    styles[size],
    fullWidth ? styles.fullWidth : '',
  ]
    .filter(Boolean)
    .join(' ');
}

interface ButtonProps
  extends CommonProps, ButtonHTMLAttributes<HTMLButtonElement> {
  /** Deshabilita el botón y muestra un indicador de progreso. */
  loading?: boolean;
}

export function Button({
  variant,
  size,
  fullWidth,
  icon,
  loading = false,
  disabled,
  className,
  children,
  type = 'button',
  ...rest
}: ButtonProps) {
  return (
    <button
      {...rest}
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={`${classes({ variant, size, fullWidth })} ${className ?? ''}`}
    >
      {loading ? <Spinner size="sm" /> : icon}
      <span>{children}</span>
    </button>
  );
}

type ButtonLinkProps = CommonProps & ComponentProps<typeof Link>;

/** Enlace con apariencia de botón (navegación, no acciones). */
export function ButtonLink({
  variant,
  size,
  fullWidth,
  icon,
  className,
  children,
  ...rest
}: ButtonLinkProps) {
  return (
    <Link
      {...rest}
      className={`${classes({ variant, size, fullWidth })} ${className ?? ''}`}
    >
      {icon}
      <span>{children}</span>
    </Link>
  );
}
