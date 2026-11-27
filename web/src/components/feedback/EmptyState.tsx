import type { ReactNode } from 'react';
import { Icon, type IconName } from '@/components/ui/Icon';
import styles from './EmptyState.module.css';

interface EmptyStateProps {
  icon?: IconName;
  title: string;
  description?: ReactNode;
  action?: ReactNode;
  tone?: 'neutral' | 'error';
}

/** Estado vacío, sin permisos o de error, centrado dentro de un panel. */
export function EmptyState({
  icon = 'box',
  title,
  description,
  action,
  tone = 'neutral',
}: EmptyStateProps) {
  return (
    <div
      className={`${styles.wrapper} ${styles[tone]}`}
      role={tone === 'error' ? 'alert' : undefined}
    >
      <span className={styles.icon}>
        <Icon name={icon} size={22} />
      </span>
      <h2 className={styles.title}>{title}</h2>
      {description ? <p className={styles.description}>{description}</p> : null}
      {action ? <div className={styles.action}>{action}</div> : null}
    </div>
  );
}
