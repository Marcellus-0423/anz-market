export const guestOrderHeader = "X-ANZ-Guest-Token";
const deviceKey = "anz-market-guest-orders-v1";
const tokenPattern = /^[\da-f]{8}-[\da-f]{4}-4[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/i;
let temporaryToken: string | null = null;

function readDeviceToken() {
  try {
    const token = localStorage.getItem(deviceKey);
    if (token && tokenPattern.test(token)) return token;
  } catch { /* Use the open page's token when storage is restricted. */ }
  return temporaryToken;
}

function createDeviceToken() {
  const token = readDeviceToken() ?? crypto.randomUUID();
  try { localStorage.setItem(deviceKey, token); }
  catch { temporaryToken = token; }
  return token;
}

export async function guestOrderToken(create: boolean) {
  const existing = readDeviceToken();
  if (existing || !create) return existing;
  // Two tabs placing the device's first orders should share an order history.
  try {
    if (navigator.locks) return await navigator.locks.request(deviceKey, createDeviceToken);
  } catch { /* Some embedded browsers restrict Web Locks. */ }
  return createDeviceToken();
}

export async function guestOrderOwner(request: Request) {
  const token = request.headers.get(guestOrderHeader);
  if (!token || !tokenPattern.test(token)) return null;
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token));
  return "guest:" + Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("");
}
