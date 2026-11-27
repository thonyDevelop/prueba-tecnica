'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { FullPageLoader } from '@/components/feedback/FullPageLoader';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { TextField } from '@/components/ui/TextField';
import { describeError } from '@/lib/api/errors';
import { safeNextPath } from '@/lib/auth/redirect';
import { useSession } from '@/lib/auth/session-context';
import styles from './LoginForm.module.css';

interface FieldErrors {
  username?: string;
  password?: string;
}

function validate(username: string, password: string): FieldErrors {
  const errors: FieldErrors = {};
  if (!username.trim()) errors.username = 'Ingresa tu usuario.';
  if (!password) errors.password = 'Ingresa tu contraseña.';
  return errors;
}

export function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { session, signIn, signOutReason } = useSession();

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const usernameRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);

  const nextPath = safeNextPath(searchParams.get('next'));
  const sessionExpired =
    signOutReason === 'expired' ||
    searchParams.get('motivo') === 'sesion-expirada';

  // Con una sesión válida, el login no se muestra: se continúa a la app.
  useEffect(() => {
    if (session.status === 'authenticated') router.replace(nextPath);
  }, [session.status, nextPath, router]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;

    const errors = validate(username, password);
    setFieldErrors(errors);
    setSubmitError(null);
    if (errors.username) return usernameRef.current?.focus();
    if (errors.password) return passwordRef.current?.focus();

    setSubmitting(true);
    try {
      await signIn(username.trim(), password);
      // La contraseña no se conserva en memoria más de lo necesario.
      setPassword('');
    } catch (error) {
      setSubmitError(describeError(error));
      setPassword('');
      passwordRef.current?.focus();
    } finally {
      setSubmitting(false);
    }
  }

  if (session.status !== 'anonymous') {
    return <FullPageLoader label="Verificando sesión…" />;
  }

  return (
    <div className={styles.card}>
      <header className={styles.header}>
        <h1 className={styles.title}>Iniciar sesión</h1>
        <p className={styles.subtitle}>
          Ingresa con tu cuenta corporativa para acceder al catálogo.
        </p>
      </header>

      <div className={styles.messages}>
        {submitError ? (
          <Alert tone="error" title="No se pudo iniciar sesión">
            {submitError}
          </Alert>
        ) : sessionExpired ? (
          <Alert tone="warning" title="Tu sesión terminó">
            El token ya no es válido. Inicia sesión de nuevo para continuar.
          </Alert>
        ) : signOutReason === 'manual' ? (
          <Alert tone="success">Cerraste sesión correctamente.</Alert>
        ) : null}
      </div>

      <form className={styles.form} onSubmit={handleSubmit} noValidate>
        <TextField
          ref={usernameRef}
          label="Usuario"
          name="username"
          type="text"
          inputMode="email"
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
          placeholder="nombre@empresa.com"
          required
          autoFocus
          value={username}
          error={fieldErrors.username}
          onChange={(e) => {
            setUsername(e.target.value);
            if (fieldErrors.username)
              setFieldErrors((f) => ({ ...f, username: undefined }));
          }}
        />
        <TextField
          ref={passwordRef}
          label="Contraseña"
          name="password"
          type={showPassword ? 'text' : 'password'}
          autoComplete="current-password"
          required
          value={password}
          error={fieldErrors.password}
          onChange={(e) => {
            setPassword(e.target.value);
            if (fieldErrors.password)
              setFieldErrors((f) => ({ ...f, password: undefined }));
          }}
          trailing={
            <button
              type="button"
              className={styles.toggle}
              onClick={() => setShowPassword((v) => !v)}
              aria-pressed={showPassword}
              aria-label={
                showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'
              }
            >
              {showPassword ? 'Ocultar' : 'Mostrar'}
            </button>
          }
        />
        <Button type="submit" size="lg" fullWidth loading={submitting}>
          {submitting ? 'Ingresando…' : 'Ingresar'}
        </Button>
      </form>

      <p className={styles.footnote}>
        ¿Olvidaste tu contraseña? Comunícate con soporte para restablecerla.
      </p>
    </div>
  );
}
