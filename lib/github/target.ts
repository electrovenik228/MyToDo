export const WEBHOOK_PATH = "/api/github/webhook";

const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]", "0.0.0.0"]);

/**
 * Where webhooks should point, or null when APP_URL is not a public https address.
 * With null the app neither creates nor deletes webhooks, so local experiments
 * never touch the hooks of real repositories.
 */
export function webhookTarget(appUrl: string | undefined): string | null {
  if (!appUrl) return null;
  let url: URL;
  try {
    url = new URL(appUrl);
  } catch {
    return null;
  }
  const host = url.hostname.toLowerCase();
  if (url.protocol !== "https:") return null;
  if (LOCAL_HOSTS.has(host) || host.endsWith(".localhost")) return null;
  return new URL(WEBHOOK_PATH, url.origin).toString();
}
