'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState, type ReactNode } from 'react';
import { BrandMark } from '@/components/brand/BrandMark';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { can, ROLE_LABELS } from '@/lib/auth/permissions';
import {
  useAuthenticatedSession,
  useSession,
} from '@/lib/auth/session-context';
import { activeHref, NAV_ITEMS } from './navigation';
import styles from './AppShell.module.css';

function initials(username: string): string {
  const name = username.split('@')[0] ?? username;
  return name.slice(0, 2).toUpperCase();
}

/**
 * Estructura de las vistas autenticadas: barra lateral con la navegación
 * filtrada por rol, datos del usuario y cierre de sesión. En pantallas
 * pequeñas la barra lateral se abre como un panel.
 */
export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { signOut } = useSession();
  const { user } = useAuthenticatedSession();
  const [menuOpen, setMenuOpen] = useState(false);

  const items = NAV_ITEMS.filter((item) => can(user.role, item.permission));
  const current = activeHref(pathname, items);
  const readOnly = !can(user.role, 'products:write');

  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMenuOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [menuOpen]);

  return (
    <div className={styles.shell}>
      <a href="#contenido" className="skip-link">
        Saltar al contenido
      </a>

      <header className={styles.topbar}>
        <Button
          variant="ghost"
          size="sm"
          className={styles.menuButton}
          aria-label={menuOpen ? 'Cerrar menú' : 'Abrir menú'}
          aria-expanded={menuOpen}
          aria-controls="navegacion-principal"
          icon={<Icon name={menuOpen ? 'close' : 'menu'} size={20} />}
          onClick={() => setMenuOpen((open) => !open)}
        >
          <span className="visually-hidden">Menú</span>
        </Button>
        <BrandMark />
      </header>

      {menuOpen ? (
        <button
          type="button"
          className={styles.backdrop}
          aria-label="Cerrar menú"
          tabIndex={-1}
          onClick={() => setMenuOpen(false)}
        />
      ) : null}

      <aside
        id="navegacion-principal"
        className={`${styles.sidebar} ${menuOpen ? styles.sidebarOpen : ''}`}
      >
        <div className={styles.sidebarBrand}>
          <BrandMark tone="light" />
        </div>

        <nav aria-label="Navegación principal" className={styles.nav}>
          <p className={styles.navSection}>Catálogo</p>
          <ul className={styles.navList}>
            {items.map((item) => {
              const active = item.href === current;
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    className={`${styles.navLink} ${active ? styles.navLinkActive : ''}`}
                    aria-current={active ? 'page' : undefined}
                    onClick={() => setMenuOpen(false)}
                  >
                    <Icon name={item.icon} size={18} />
                    {item.label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>

        <div className={styles.account}>
          <div className={styles.user}>
            <span className={styles.avatar} aria-hidden="true">
              {initials(user.username)}
            </span>
            <div className={styles.userText}>
              <p className={styles.username} title={user.username}>
                {user.username}
              </p>
              <div className={styles.roleRow}>
                <Badge tone={readOnly ? 'accent' : 'brand'}>
                  {ROLE_LABELS[user.role]}
                </Badge>
                {readOnly ? (
                  <span className={styles.roleNote}>Solo consulta</span>
                ) : null}
              </div>
            </div>
          </div>
          <button
            type="button"
            className={styles.logout}
            onClick={() => signOut('manual')}
          >
            <Icon name="logout" size={18} />
            Cerrar sesión
          </button>
        </div>
      </aside>

      <main id="contenido" className={styles.main} tabIndex={-1}>
        <div className={styles.content}>{children}</div>
      </main>
    </div>
  );
}
