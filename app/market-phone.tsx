"use client";

import { Bell, BellOff, Download, Share2, Smartphone } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import type { CampaignSummary, PushPreferences } from "../lib/notification-types";
import { offers } from "../lib/market";

type InstallPrompt = Event & {
  prompt: () => Promise<unknown>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

type BrowserApp = { ios: boolean; embedded: boolean; standalone: boolean; installed: boolean };
const initialApp: BrowserApp = { ios: false, embedded: false, standalone: false, installed: false };
const initialPreferences: PushPreferences = { orders: true, offers: false };

export function useHomeScreen() {
  const [app, setApp] = useState(initialApp);
  const deferred = useRef<InstallPrompt | null>(null);

  useEffect(() => {
    const mode = window.matchMedia("(display-mode: standalone), (display-mode: fullscreen), (display-mode: minimal-ui)");
    const ios = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    const embedded = window.self !== window.top || /FBAN|FBAV|Instagram|Viber|Zalo|ChatGPT|Line\/|; wv\)/i.test(navigator.userAgent);
    const standalone = () => mode.matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
    const update = () => setApp((previous) => ({ ...previous, ios, embedded, standalone: standalone() }));
    const rememberPrompt = (event: Event) => {
      event.preventDefault();
      deferred.current = event as InstallPrompt;
      setApp((previous) => ({ ...previous, installed: false }));
    };
    const installed = () => {
      deferred.current = null;
      setApp((previous) => ({ ...previous, installed: true }));
    };
    update();
    window.addEventListener("beforeinstallprompt", rememberPrompt);
    window.addEventListener("appinstalled", installed);
    mode.addEventListener("change", update);
    window.addEventListener("pageshow", update);
    return () => {
      window.removeEventListener("beforeinstallprompt", rememberPrompt);
      window.removeEventListener("appinstalled", installed);
      mode.removeEventListener("change", update);
      window.removeEventListener("pageshow", update);
    };
  }, []);

  async function install(showInstructions: () => void) {
    const prompt = deferred.current;
    if (!prompt || app.embedded) {
      showInstructions();
      return;
    }
    deferred.current = null;
    try {
      await prompt.prompt();
      if ((await prompt.userChoice).outcome === "accepted") {
        setApp((previous) => ({ ...previous, installed: true }));
      }
    } catch {
      showInstructions();
    }
  }

  return { app, install };
}

async function pushRequest<T>(input?: Record<string, unknown>, search = "", signal?: AbortSignal): Promise<T> {
  const response = await fetch("/api/push" + search, input ? {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
    signal,
  } : { cache: "no-store", signal });
  const result = await response.json().catch(() => null) as { message?: string } | null;
  if (!response.ok || !result) throw new Error(result?.message || "Chưa kết nối được với dịch vụ thông báo.");
  return result as T;
}

function requestError(error: unknown) {
  return error instanceof Error ? error.message : "Chưa kết nối được với dịch vụ thông báo.";
}

type Prepared = {
  accountId: string;
  worker: ServiceWorkerRegistration;
  key: Uint8Array<ArrayBuffer>;
  subscription: PushSubscription | null;
  preferences: PushPreferences | null;
};

export function usePhoneNotifications(app: BrowserApp, accountId: string | null) {
  const [supported, setSupported] = useState<boolean | null>(null);
  const [worker, setWorker] = useState<ServiceWorkerRegistration | null>(null);
  const [workerError, setWorkerError] = useState(false);
  const [device, setDevice] = useState<Prepared | null>(null);
  const [permission, setPermission] = useState<NotificationPermission>("default");
  const [state, setState] = useState<"loading" | "ready" | "unavailable" | "error">("loading");
  const [pending, setPending] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const busy = useRef(false);

  useEffect(() => {
    const hasWorker = window.isSecureContext && "serviceWorker" in navigator;
    setSupported(hasWorker && "PushManager" in window && "Notification" in window);
    setWorkerError(false);
    if (!hasWorker) return;
    let active = true;
    navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" })
      .then((registration) => registration.active ? registration : navigator.serviceWorker.ready)
      .then((registration) => { if (active) setWorker(registration); })
      .catch(() => { if (active) setWorkerError(true); });
    return () => { active = false; };
  }, [attempt]);

  useEffect(() => {
    if (!worker || !accountId || !supported || app.embedded || (app.ios && !app.standalone)) return;
    const controller = new AbortController();
    const updatePermission = () => setPermission(Notification.permission);
    updatePermission();
    setState("loading");
    setError("");
    setMessage("");
    Promise.all([
      pushRequest<{ publicKey: string | null }>(undefined, "", controller.signal),
      worker.pushManager.getSubscription(),
    ]).then(async ([config, subscription]) => {
      if (controller.signal.aborted) return;
      if (!config.publicKey) {
        setState("unavailable");
        return;
      }
      const key = Uint8Array.from(atob(config.publicKey.replaceAll("-", "+").replaceAll("_", "/")), (char) => char.charCodeAt(0));
      const response = subscription && Notification.permission === "granted"
        ? await pushRequest<{ preferences: PushPreferences | null }>({ action: "check", endpoint: subscription.endpoint }, "", controller.signal)
        : { preferences: null };
      if (controller.signal.aborted) return;
      setDevice({ accountId, worker, key, subscription, preferences: response.preferences });
      setState("ready");
    }).catch((cause) => {
      if (controller.signal.aborted) return;
      setError(requestError(cause));
      setState("error");
    });
    window.addEventListener("focus", updatePermission);
    document.addEventListener("visibilitychange", updatePermission);
    return () => {
      controller.abort();
      window.removeEventListener("focus", updatePermission);
      document.removeEventListener("visibilitychange", updatePermission);
    };
  }, [accountId, app.embedded, app.ios, app.standalone, attempt, supported, worker]);

  const prepared = device?.accountId === accountId ? device : null;
  const preferences = prepared?.preferences ?? null;
  const enabled = !!preferences && permission === "granted";
  const retry = useCallback(() => setAttempt((value) => value + 1), []);

  async function run(action: string, operation: () => Promise<void>) {
    if (busy.current) return;
    busy.current = true;
    setPending(action);
    setError("");
    setMessage("");
    try {
      await operation();
    } catch (cause) {
      setError(requestError(cause));
    } finally {
      if ("Notification" in window) setPermission(Notification.permission);
      busy.current = false;
      setPending("");
    }
  }

  function save(chosen: PushPreferences) {
    if (!prepared || (!chosen.orders && !chosen.offers)) return;
    return run("save", async () => {
      // The subscription call starts in the button gesture, before any network request.
      const subscription = prepared.subscription ?? await prepared.worker.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: prepared.key,
      });
      setDevice((current) => current?.accountId === prepared.accountId ? { ...current, subscription } : current);
      const result = await pushRequest<{ preferences: PushPreferences }>({
        action: "register", device: subscription.toJSON(), ...chosen,
      });
      setDevice((current) => current?.accountId === prepared.accountId ? { ...current, preferences: result.preferences } : current);
      setMessage("Đã lưu cài đặt thông báo trên thiết bị này.");
    });
  }

  async function revoke() {
    const subscription = prepared?.subscription ?? await worker?.pushManager?.getSubscription();
    if (!subscription) return;
    const [remote, local] = await Promise.allSettled([
      pushRequest({ action: "disable", endpoint: subscription.endpoint }),
      subscription.unsubscribe(),
    ]);
    if (remote.status !== "fulfilled" && local.status !== "fulfilled") throw remote.reason;
    setDevice((current) => current?.accountId === accountId ? { ...current, subscription: null, preferences: null } : current);
  }

  function disable() {
    return run("disable", async () => {
      await revoke();
      setMessage("Đã tắt thông báo ANZ MARKET trên thiết bị này.");
    });
  }

  function test() {
    if (!prepared?.subscription) return;
    const endpoint = prepared.subscription.endpoint;
    return run("test", async () => {
      await pushRequest({ action: "test", endpoint });
      setMessage("Đã gửi thông báo. Bạn có thể xem trong trung tâm thông báo của thiết bị.");
    });
  }

  return {
    supported, workerError, permission, preferences, enabled, state: state === "ready" && !prepared ? "loading" : state, pending, message, error,
    save, disable, test, retry, revoke,
  };
}

export function PhoneAction({ showInstall, onInstall, onNotify }: { showInstall: boolean; onInstall: () => void; onNotify: () => void }) {
  const Icon = showInstall ? Download : Bell;
  return (
    <button className="phone-action" type="button" onClick={showInstall ? onInstall : onNotify}>
      <span className="feature-icon"><Icon size={20} aria-hidden="true" /></span>
      <span>
        <strong>{showInstall ? "Thêm vào màn hình chính" : "Bật thông báo trên điện thoại"}</strong>
        <small>{showInstall ? "Mở nhanh ANZ MARKET như một ứng dụng" : "Theo dõi đơn hàng và ưu đãi"}</small>
      </span>
    </button>
  );
}

export function InstallGuide({ app }: { app: BrowserApp }) {
  const [copied, setCopied] = useState(false);

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(window.location.origin + "/");
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  return (
    <div className="phone-dialog">
      {app.embedded && <div className="install-note"><Smartphone size={21} /><div><p>Mở ANZ MARKET bằng Safari hoặc Chrome trên điện thoại để thêm biểu tượng.</p><button type="button" className="text-button underlined" onClick={copyLink}>{copied ? "Đã sao chép đường dẫn" : "Sao chép đường dẫn"}</button></div></div>}
      <ol className="install-steps">
        {app.ios ? <>
          <li>Trong Safari, chạm <strong>Chia sẻ</strong> <Share2 size={16} aria-hidden="true" />.</li>
          <li>Chọn <strong>Thêm vào MH chính</strong>, rồi chạm <strong>Thêm</strong>. Nếu có mục <strong>Mở dưới dạng ứng dụng web</strong>, giữ mục đó bật.</li>
        </> : <>
          <li>Mở menu của trình duyệt trên điện thoại.</li>
          <li>Chọn <strong>Cài đặt ứng dụng</strong> hoặc <strong>Thêm vào màn hình chính</strong> rồi xác nhận.</li>
        </>}
        <li>Mở biểu tượng <strong>ANZ MARKET</strong> trên màn hình chính.</li>
      </ol>
    </div>
  );
}

type PhoneNotifications = ReturnType<typeof usePhoneNotifications>;

export function NotificationSettings({ app, push, signedIn, onInstall, signIn }: {
  app: BrowserApp; push: PhoneNotifications; signedIn: boolean; onInstall: () => void; signIn: string;
}) {
  let content;
  if (!signedIn) {
    content = <><p>Đăng nhập để chọn thông báo cho tài khoản của bạn.</p><a className="button button-primary" href={signIn} target="_top">Đăng nhập</a></>;
  } else if (app.ios && !app.standalone) {
    content = <><p>Trên iPhone và iPad, hãy thêm ANZ MARKET vào màn hình chính rồi mở bằng biểu tượng đó để bật thông báo.</p><button type="button" className="button button-primary" onClick={onInstall}><Download size={18} /> Thêm vào màn hình chính</button></>;
  } else if (app.embedded) {
    content = <><p>Mở ANZ MARKET bằng Safari hoặc Chrome để bật thông báo trên điện thoại.</p><button type="button" className="button button-outline" onClick={onInstall}>Cách mở trên điện thoại</button></>;
  } else if (push.supported === false) {
    content = <p>Trình duyệt này chỉ hiển thị thông báo trong website. Thử mở ANZ MARKET bằng trình duyệt trên điện thoại.</p>;
  } else if (push.permission === "denied") {
    content = <><p>Thông báo đang bị chặn. Bạn có thể cho phép lại trong mục Thông báo của điện thoại hoặc quyền của website trong trình duyệt.</p><button type="button" className="button button-outline" onClick={push.retry}>Kiểm tra lại</button></>;
  } else if (push.workerError || push.state === "error") {
    content = <><p role="status">{push.error || "Chưa kết nối được thông báo."}</p><button type="button" className="button button-outline" onClick={push.retry}>Thử lại</button></>;
  } else if (push.state === "unavailable") {
    content = <p>Dịch vụ thông báo đang tạm thời chưa sẵn sàng.</p>;
  } else if (push.state !== "ready") {
    content = <p role="status">Đang kiểm tra thiết bị…</p>;
  } else {
    content = <NotificationOptions key={(push.preferences?.orders ? "order" : "") + (push.preferences?.offers ? "offer" : "")} push={push} />;
  }
  return <div className="phone-dialog">{content}</div>;
}

function NotificationOptions({ push }: { push: PhoneNotifications }) {
  const [selection, setSelection] = useState(push.preferences ?? initialPreferences);
  const hasSelection = selection.orders || selection.offers;
  const changed = selection.orders !== push.preferences?.orders || selection.offers !== push.preferences?.offers;

  return (
    <>
      <p>Chọn thông báo bạn muốn nhận, kể cả khi đã đóng website.</p>
      <div className="notification-options">
        <label><input type="checkbox" checked={selection.orders} onChange={(event) => setSelection({ ...selection, orders: event.target.checked })} disabled={!!push.pending} /><span><b>Trạng thái đơn hàng</b><small>Khi cửa hàng cập nhật hoặc hoàn tất đơn.</small></span></label>
        <label><input type="checkbox" checked={selection.offers} onChange={(event) => setSelection({ ...selection, offers: event.target.checked })} disabled={!!push.pending} /><span><b>Ưu đãi từ cửa hàng</b><small>Khi ANZ MARKET gửi chương trình ưu đãi.</small></span></label>
      </div>
      {(push.error || push.message) && <p className={push.error ? "field-error" : "phone-message"} role="status">{push.error || push.message}</p>}
      <div className="phone-actions">
        {(!push.enabled || changed) && <button type="button" className="button button-primary" disabled={!!push.pending || !hasSelection} onClick={() => void push.save(selection)}><Bell size={17} /> {push.pending === "save" ? "Đang lưu…" : push.enabled ? "Lưu thay đổi" : "Bật thông báo"}</button>}
        {push.enabled && <><button type="button" className="button button-outline" disabled={!!push.pending} onClick={() => void push.test()}>{push.pending === "test" ? "Đang gửi…" : "Kiểm tra thông báo"}</button><button type="button" className="button button-outline" disabled={!!push.pending} onClick={() => void push.disable()}><BellOff size={17} /> Tắt trên máy này</button></>}
      </div>
    </>
  );
}

export function OfferCampaigns() {
  const [campaigns, setCampaigns] = useState<CampaignSummary[]>([]);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const controller = new AbortController();
    pushRequest<{ campaigns: CampaignSummary[] }>(undefined, "?campaigns=1", controller.signal)
      .then(({ campaigns }) => setCampaigns(campaigns))
      .catch((cause) => { if (!controller.signal.aborted) setError(requestError(cause)); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, []);

  async function send(code: string) {
    if (busy) return;
    setBusy(code);
    setError("");
    try {
      let campaign: CampaignSummary;
      do {
        ({ campaign } = await pushRequest<{ campaign: CampaignSummary }>({ action: "send-offer", code }));
        setCampaigns((previous) => [...previous.filter((item) => item.code !== code), campaign]);
      } while (!campaign.done);
    } catch (cause) {
      setError(requestError(cause));
    } finally {
      setBusy("");
    }
  }

  return (
    <section className="panel offer-dispatch">
      <h2>Gửi thông báo ưu đãi</h2>
      <p>Thông báo được gửi đến thiết bị đã chọn nhận ưu đãi.</p>
      {error && <p className="field-error" role="alert">{error}</p>}
      {offers.map((offer) => {
        const campaign = campaigns.find(({ code }) => code === offer.code);
        return <div className="dispatch-row" key={offer.code}><div><b>{offer.title}</b>{campaign && <small>{campaign.delivered} đã gửi{campaign.failed > 0 ? " · " + campaign.failed + " chưa gửi được" : ""}</small>}</div><button type="button" className="button button-outline" disabled={loading || !!busy || !!campaign?.done} onClick={() => void send(offer.code)}>{campaign?.done ? "Đã gửi" : busy === offer.code ? "Đang gửi…" : campaign ? "Gửi tiếp" : "Gửi ưu đãi"}</button></div>;
      })}
    </section>
  );
}
