// Adapted from the Nexdo Food Worker. RFC 8291/8188 encryption and RFC 8292 VAPID.
const utf8 = new TextEncoder();
const knownHosts = new Set([
  "fcm.googleapis.com", "updates.push.services.mozilla.com", "push.services.mozilla.com", "web.push.apple.com",
]);

type Bytes = Uint8Array<ArrayBuffer>;
export type VapidKey = JsonWebKey & { x: string; y: string; d: string };
export type DeviceAddress = { endpoint: string; p256dh: string; auth: string };
export type PushMessage = {
  kind: "order" | "offer" | "test";
  id?: string;
  title: string;
  body: string;
  tag: string;
};

function joinBytes(...parts: Bytes[]) {
  const joined = new Uint8Array(parts.reduce((total, part) => total + part.byteLength, 0));
  let offset = 0;
  for (const part of parts) {
    joined.set(part, offset);
    offset += part.byteLength;
  }
  return joined;
}

function fromBase64(value: string) {
  return Uint8Array.from(atob(value.replaceAll("-", "+").replaceAll("_", "/")), (char) => char.charCodeAt(0));
}

function toBase64(value: Bytes) {
  return btoa(String.fromCharCode(...value)).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
}

export function readVapidKey(value?: string): VapidKey | null {
  if (!value) return null;
  try {
    const key = JSON.parse(value);
    if (key?.kty !== "EC" || key.crv !== "P-256") return null;
    return [key.x, key.y, key.d].every((part) => typeof part === "string" && /^[A-Za-z0-9_-]{43}$/.test(part)) ? key : null;
  } catch {
    return null;
  }
}

export function publicVapidKey(key: VapidKey) {
  return toBase64(joinBytes(Uint8Array.of(4), fromBase64(key.x), fromBase64(key.y)));
}

export function supportedPushEndpoint(value: unknown): value is string {
  if (typeof value !== "string" || value.length > 2200) return false;
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.port && !url.username && !url.password && !url.hash
      && (knownHosts.has(url.hostname) || url.hostname.endsWith(".push.apple.com") || url.hostname.endsWith(".notify.windows.com"));
  } catch {
    return false;
  }
}

function importDeviceKey(p256dh: string) {
  return crypto.subtle.importKey("raw", fromBase64(p256dh), { name: "ECDH", namedCurve: "P-256" }, false, []);
}

export async function readPushDevice(value: unknown): Promise<DeviceAddress | null> {
  if (!value || typeof value !== "object") return null;
  const subscription = value as { endpoint?: unknown; keys?: { auth?: unknown; p256dh?: unknown } };
  const { endpoint, keys } = subscription;
  const { auth, p256dh } = keys ?? {};
  if (!supportedPushEndpoint(endpoint) || typeof auth !== "string" || typeof p256dh !== "string"
    || !/^[A-Za-z0-9_-]{22}$/.test(auth) || !/^[A-Za-z0-9_-]{87}$/.test(p256dh)) return null;
  try {
    await importDeviceKey(p256dh);
    return { endpoint, p256dh, auth };
  } catch {
    return null;
  }
}

async function derive(input: BufferSource, salt: Bytes, info: Bytes, length: number) {
  const key = await crypto.subtle.importKey("raw", input, "HKDF", false, ["deriveBits"]);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: "HKDF", hash: "SHA-256", salt, info }, key, length * 8));
}

async function encryptMessage(device: DeviceAddress, message: PushMessage) {
  const recipient = fromBase64(device.p256dh);
  const clientKey = await importDeviceKey(device.p256dh);
  const pair = await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"]);
  const serverKey = new Uint8Array(await crypto.subtle.exportKey("raw", pair.publicKey));
  const shared = await crypto.subtle.deriveBits({ name: "ECDH", public: clientKey }, pair.privateKey, 256);
  const master = await derive(shared, fromBase64(device.auth), joinBytes(utf8.encode("WebPush: info\0"), recipient, serverKey), 32);
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const aes = await derive(master, salt, utf8.encode("Content-Encoding: aes128gcm\0"), 16);
  const iv = await derive(master, salt, utf8.encode("Content-Encoding: nonce\0"), 12);
  const key = await crypto.subtle.importKey("raw", aes, "AES-GCM", false, ["encrypt"]);
  const content = joinBytes(utf8.encode(JSON.stringify(message)), Uint8Array.of(2));
  if (content.length > 4080) throw new RangeError("Thông báo quá dài.");
  const encrypted = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, content));
  return joinBytes(salt, Uint8Array.of(0, 0, 16, 0, 65), serverKey, encrypted);
}

async function vapidAuthorization(key: VapidKey, audience: string, subject: string) {
  const header = toBase64(utf8.encode(JSON.stringify({ typ: "JWT", alg: "ES256" })));
  const claims = toBase64(utf8.encode(JSON.stringify({
    aud: audience,
    exp: Math.floor(Date.now() / 1000) + 3600,
    sub: subject,
  })));
  const signingKey = await crypto.subtle.importKey("jwk", key, { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]);
  const signature = new Uint8Array(await crypto.subtle.sign(
    { name: "ECDSA", hash: "SHA-256" }, signingKey, utf8.encode(header + "." + claims),
  ));
  return "vapid t=" + header + "." + claims + "." + toBase64(signature) + ", k=" + publicVapidKey(key);
}

export async function sendWebPush(key: VapidKey, device: DeviceAddress, message: PushMessage, subject: string) {
  if (!supportedPushEndpoint(device.endpoint)) return "failed";
  try {
    const [body, authorization] = await Promise.all([
      encryptMessage(device, message),
      vapidAuthorization(key, new URL(device.endpoint).origin, subject),
    ]);
    const result = await fetch(device.endpoint, {
      method: "POST",
      body,
      redirect: "manual",
      signal: AbortSignal.timeout(4500),
      headers: {
        Authorization: authorization,
        "Content-Encoding": "aes128gcm",
        "Content-Type": "application/octet-stream",
        TTL: message.kind === "offer" ? "86400" : "3600",
        Urgency: message.kind === "offer" ? "normal" : "high",
      },
    });
    if (result.ok) return "delivered";
    if (result.status === 404 || result.status === 410) return "expired";
  } catch {
    // Delivery can fail independently of an order or promotional update.
  }
  return "failed";
}
