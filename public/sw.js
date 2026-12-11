self.addEventListener("install", (event) => event.waitUntil(self.skipWaiting()));
self.addEventListener("activate", (event) => event.waitUntil(clients.claim()));

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.mode !== "navigate" || !["/", "/dien-thoai", "/dien-thoai/"].includes(new URL(request.url).pathname)) return;
  event.respondWith(fetch(request).catch(() => new Response(
    '<!doctype html><html lang="vi"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>ANZ MARKET</title><style>body{margin:0;padding:24px;font:1rem/1.6 system-ui;color:#16284a;background:#f5f8ff}h1,a{color:#245ccc}</style><main><h1>ANZ MARKET</h1><p>Chưa có kết nối. Hãy kết nối mạng để xem đơn và điểm mới nhất.</p><a href="/">Thử lại</a></main></html>',
    { status: 503, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" } },
  )));
});

function notificationTarget(payload) {
  if (payload.kind === "order" && /^ANZ-[A-F0-9]{12}$/.test(payload.id)) return "/#don-hang/" + payload.id;
  if (payload.kind === "offer") return "/#uu-dai";
  return "/#trang-chu";
}

self.addEventListener("push", (event) => {
  let payload = {};
  try { payload = event.data?.json() || {}; } catch { /* A generic notification still opens the site. */ }
  const link = notificationTarget(payload);
  const title = typeof payload.title === "string" ? payload.title.slice(0, 100) : "ANZ MARKET";
  const body = typeof payload.body === "string" ? payload.body.slice(0, 300) : "Mở ANZ MARKET để xem thông tin mới.";
  const tag = typeof payload.tag === "string" ? payload.tag.slice(0, 80) : "anz-market";
  event.waitUntil(self.registration.showNotification(title, {
    body,
    icon: "/market/app-icon-192.png?v=2",
    tag,
    data: { link },
  }));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const link = event.notification.data?.link;
  const target = new URL(
    typeof link === "string" && /^\/#(?:trang-chu|uu-dai|don-hang\/ANZ-[A-F0-9]{12})$/.test(link) ? link : "/",
    self.location.origin,
  );
  event.waitUntil((async () => {
    const windows = await clients.matchAll({ type: "window", includeUncontrolled: true });
    const windowClient = windows.find((client) => {
      const current = new URL(client.url);
      return current.origin === target.origin && ["/", "/dien-thoai", "/dien-thoai/"].includes(current.pathname);
    });
    if (windowClient) {
      try {
        const updated = windowClient.url === target.href ? windowClient : await windowClient.navigate(target.href);
        if (updated) {
          updated.postMessage({ type: "anz-market-notification" });
          return updated.focus();
        }
      } catch { /* Open a new app window when the original is gone. */ }
    }
    return clients.openWindow(target.href);
  })());
});
