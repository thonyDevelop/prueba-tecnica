/** Roles del enunciado (§7): admin = CRUD completo; manager = solo consulta. */
export const ROLES = ['admin', 'manager'] as const;

export type Role = (typeof ROLES)[number];
