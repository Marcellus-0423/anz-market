import { env } from "cloudflare:workers";

export function canManageStore(email?: string) {
  const managers = (env.STORE_MANAGER_EMAILS ?? "").toLowerCase().split(",").map((entry) => entry.trim()).filter(Boolean);
  return !!email && managers.includes(email.trim().toLowerCase());
}
