import type { Role } from '../users/role';

/** Contenido del JWT (HS256, sin `exp`; decisiones D-S1 y D-S5). */
export interface JwtPayload {
  /** id del usuario en la tabla users. */
  sub: number;
  username: string;
  role: Role;
}

/** Usuario autenticado que los guards dejan en `request.user`. */
export interface AuthenticatedUser {
  id: number;
  username: string;
  /** Rol leído de la base de datos, no del token (el backend es la autoridad). */
  role: Role;
}
