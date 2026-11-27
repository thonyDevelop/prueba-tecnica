import type { Role } from '../users/role';

/**
 * Usuarios que crea la carga inicial (HU-01 #6). Las credenciales son las de
 * evaluación que publica el enunciado (§7 y notas de HU-03); no son secretos
 * reales. En la base de datos solo se guarda su hash bcrypt (D-S3), y nunca se
 * imprimen en logs ni en el resumen de la carga.
 */
export const INITIAL_USERS: ReadonlyArray<{
  username: string;
  password: string;
  role: Role;
}> = [
  { username: 'admin@prueba.local', password: 'Admin123!', role: 'admin' },
  {
    username: 'manager@prueba.local',
    password: 'Manager123!',
    role: 'manager',
  },
];

/** Costo de bcrypt: 10 es el valor por defecto recomendado (D-S3). */
export const BCRYPT_COST = 10;
