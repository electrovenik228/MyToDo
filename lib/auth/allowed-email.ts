/**
 * FR-A-01: only the owner may sign in. Without ALLOWED_EMAIL nobody can.
 * Server only: the variable does not exist in the browser.
 */
export function isAllowedEmail(
  email: string | null | undefined,
  allowed: string | undefined = process.env.ALLOWED_EMAIL,
): boolean {
  const owner = allowed?.trim().toLowerCase();
  if (!owner) return false;
  return email?.trim().toLowerCase() === owner;
}
