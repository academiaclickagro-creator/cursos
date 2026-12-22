export const MASTER_ADMIN_EMAILS = [
  'academiaclickagro@gmail.com',
  'matiasvidal11972@gmail.com',
  'info@clickagro.com',
] as const;

export function isMasterAdminEmail(email?: string | null): boolean {
  if (!email) return false;
  return (MASTER_ADMIN_EMAILS as readonly string[]).includes(email.trim().toLowerCase());
}
