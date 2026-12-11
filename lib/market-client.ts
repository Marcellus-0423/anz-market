import { guestOrderHeader, guestOrderToken } from "./guest-orders";

export class MarketRequestError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

export async function marketRequest<T>(input?: Record<string, unknown>, search = "", signal?: AbortSignal): Promise<T> {
  const guestCheckout = input?.action === "order" && input.accountId === null;
  const headers = new Headers(input ? { "Content-Type": "application/json" } : undefined);
  if (guestCheckout || (!input && !search)) {
    const token = await guestOrderToken(guestCheckout);
    if (token) headers.set(guestOrderHeader, token);
  }
  const response = await fetch("/api/market" + search, {
    ...(input ? { method: "POST", body: JSON.stringify({ ...input, demo: false }) } : { cache: "no-store" }),
    headers, signal,
  });

  if (!response.ok) {
    const body = await response.json().catch(() => null);
    const message = (body as { message?: unknown } | null)?.message;
    throw new MarketRequestError(typeof message === "string" ? message : "Cửa hàng đang bận. Hãy thử lại.", response.status);
  }
  const result: T = await response.json();
  if (result && typeof result === "object" && "demo" in result && result.demo === true) {
    throw new MarketRequestError("Cửa hàng đang cập nhật. Hãy tải lại trang.", 409);
  }
  return result;
}

export function requestError(error: unknown) {
  return error instanceof Error ? error.message : "Có lỗi xảy ra. Hãy thử lại.";
}
