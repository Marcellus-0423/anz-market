import { env } from "cloudflare:workers";

export function storeSettings(email?: string) {
  const managers = (env.STORE_MANAGER_EMAILS ?? "").toLowerCase().split(",").map((entry) => entry.trim()).filter(Boolean);
  const demo = env.STORE_MODE !== "live" || managers.length === 0;
  return { demo, canManage: !demo && !!email && managers.includes(email.toLowerCase()) };
}
