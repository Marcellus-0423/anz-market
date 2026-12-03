export class MarketRequestError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

export async function marketRequest<T>(input?: Record<string, unknown>, search = "", signal?: AbortSignal): Promise<T> {
  const response = await fetch("/api/market" + search, input ? {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
    signal,
  } : { cache: "no-store", signal });

  if (!response.ok) {
    const body = await response.json().catch(() => null);
    const message = (body as { message?: unknown } | null)?.message;
    throw new MarketRequestError(typeof message === "string" ? message : "Cửa hàng đang bận. Hãy thử lại.", response.status);
  }
  return response.json();
}

export function requestError(error: unknown) {
  return error instanceof Error ? error.message : "Có lỗi xảy ra. Hãy thử lại.";
}
