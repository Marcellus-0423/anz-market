"use client";

import { LanguagePicker, useLanguage } from "./language";
import {
  Barcode, Bell, Check, ChevronRight, Download, Home as House, LogIn, LogOut, QrCode, ReceiptText, Search, ShoppingBag, Star, Store, Ticket, Truck, UserRound, UserRoundPlus, Wallet, X,
} from "lucide-react";
import Image from "next/image";
import { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import {
  cleanCart, FREE_DELIVERY_MINIMUM, getQuote, MAX_QUANTITY, nextStatuses, normalizeSearch, offers, orderStatus, statusNames,
  type Cart, type CheckoutValues, type CustomerOrder, type Delivery, type MarketSnapshot, type Offer, type OrderContact, type OrderStatus, type Product,
} from "../lib/market";
import { formatDeliveryAddress } from "../lib/checkout-contact";
import { checkoutDraftKey, saveRecipient } from "../lib/checkout-storage";
import { useProductFavorites } from "../hooks/use-product-favorites";
import { MarketRequestError, marketRequest, requestError } from "../lib/market-client";
import { Checkout } from "./market-checkout";
import { CheckoutOfferPicker } from "./market-checkout-offers";
import { LoyaltyTerms } from "./market-loyalty-terms";
import { MemberLookup, MemberSheet, PurchaseReceipt } from "./market-member";
import { MemberProfilePage } from "./market-profile";
import { Rewards } from "./market-rewards";
import { InstallGuide, NotificationSettings, OfferCampaigns, PhoneAction, useHomeScreen, usePhoneNotifications } from "./market-phone";
import { Brand, Dialog, EmptyState, ProductArt, ProductMeasurement } from "./market-ui";
import { Catalog } from "./market-catalog";
import { GiftCounter } from "./gift-counter";
import { GiftWalletPage } from "./gift-wallet";
import { Home, OfferPass, Offers, Orders, offerIcons } from "./market-views";

const navigation = [
  ["trang-chu", "Trang chủ", House],
  ["cua-hang", "Cửa hàng", Store],
  ["uu-dai", "Ưu đãi", Ticket],
  ["tich-diem", "Tích điểm", Star],
  ["vi", "Ví", Wallet],
] as const;
const mobileNavigation = [
  ["trang-chu", "Quầy hàng", Store],
  navigation[2],
  ["member", "Thẻ điểm", Barcode],
  navigation[4],
  ["don-hang", "Đơn hàng", ReceiptText],
] as const;
const pageTitles: Record<string, string> = {
  "vi": "Ví", "quay-the": "Quầy thẻ quà tặng",
  "cua-hang": "Cửa hàng", "uu-dai": "Ưu đãi", "tich-diem": "Tích điểm", "dang-ky": "Thông tin thành viên",
  "the-le-tich-diem": "Thể lệ tích điểm", "don-hang": "Đơn hàng", "thanh-toan": "Đặt hàng", "quan-ly": "Quản lý cửa hàng",
};

const routes = [...navigation.map(([id]) => id), "dang-ky", "the-le-tich-diem", "don-hang", "thanh-toan", "quan-ly", "quay-the"];
const cartKey = "anz-market-cart-v1";
const offerKey = "anz-market-offer";
const deliveryKey = "anz-market-delivery";
const checkoutRequestKey = "anz-market-checkout-request";
const accountReturnParam = "tai-khoan";
const initialSnapshot: MarketSnapshot = {
  demo: false, member: null, canManage: false, points: 0, orders: [], referralCredits: [], savedOffers: [], activatedOffers: [], readOffers: [],
};

type Modal = "alerts" | "account" | "install" | "push" | "member" | "receipt" | "checkout-offers" | Offer | Product | null;
type StaffOrder = CustomerOrder & { contact: OrderContact };

function readRoute() {
  const [page, selected = ""] = window.location.hash.slice(1).split("/");
  return { page: routes.includes(page) ? page : "trang-chu", selected };
}

let pendingOrderRequest: { signature: string; requestId: string } | null = null;

function createOrderKey(cart: Cart, delivery: Delivery, code: string) {
  const signature = JSON.stringify([cart, delivery, code]);
  if (pendingOrderRequest?.signature === signature) return pendingOrderRequest.requestId;
  try {
    const previous = JSON.parse(sessionStorage.getItem(checkoutRequestKey) ?? "null");
    if (previous?.signature === signature && typeof previous.requestId === "string") {
      pendingOrderRequest = { signature, requestId: previous.requestId };
      return pendingOrderRequest.requestId;
    }
  } catch { /* Start a request when there is no readable session draft. */ }
  pendingOrderRequest = { signature, requestId: crypto.randomUUID() };
  try { sessionStorage.setItem(checkoutRequestKey, JSON.stringify(pendingOrderRequest)); }
  catch { /* Keep the same request ID for retries in the open page. */ }
  return pendingOrderRequest.requestId;
}

export default function MarketApp() {
  const { t, formatNumber, formatMoney, productName } = useLanguage();
  const [snapshot, setSnapshot] = useState(initialSnapshot);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [cart, setCart] = useState<Cart>({});
  const { favorites, onFavorite } = useProductFavorites();
  const [cartReady, setCartReady] = useState(false);
  const [route, setRoute] = useState({ page: "trang-chu", selected: "" });
  const [modal, setModal] = useState<Modal>(null);
  const [toast, setToast] = useState("");
  const [search, setSearch] = useState("");
  const [searchDraft, setSearchDraft] = useState<string | null>(null);
  const deferredSearch = useDeferredValue(search);
  const searchInput = useRef<HTMLInputElement>(null);
  const composingSearch = useRef(false);
  const [code, setCode] = useState("");
  const [preferredDelivery, setPreferredDelivery] = useState<Delivery | null>(null);
  const [pending, setPending] = useState("");
  const [formError, setFormError] = useState("");
  const [placedOrderId, setPlacedOrderId] = useState("");
  const { app, install } = useHomeScreen();
  const push = usePhoneNotifications(app, snapshot.member?.id ?? null);
  const snapshotRequest = useRef<AbortController | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const cartQuote = useMemo(() => getQuote(cart, "pickup", "", 0), [cart]);
  const totalQuantity = cartQuote.lines.reduce((total, line) => total + line.quantity, 0);
  const unread = offers.some((offer) => !snapshot.readOffers.includes(offer.code));

  const clearSearch = useCallback(() => {
    composingSearch.current = false;
    setSearchDraft(null);
    setSearch("");
  }, []);

  const refresh = useCallback(async () => {
    snapshotRequest.current?.abort();
    const request = new AbortController();
    const { signal } = request;
    snapshotRequest.current = request;
    try {
      const current = await marketRequest<MarketSnapshot>(undefined, "", signal);
      if (signal.aborted) return;
      setSnapshot({ ...current, activatedOffers: current.activatedOffers ?? [], referralCredits: current.referralCredits ?? [] });
      setLoadError("");
    } catch (error) {
      if (!signal.aborted) {
        setSnapshot(initialSnapshot);
        setLoadError(requestError(error));
      }
    } finally {
      if (!signal.aborted) {
        snapshotRequest.current = null;
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    void refresh();
    const update = (event: MessageEvent) => {
      if (event.data?.type === "anz-market-notification") void refresh();
    };
    const resume = () => {
      if (document.visibilityState === "visible") void refresh();
    };
    const restore = (event: PageTransitionEvent) => {
      if (event.persisted) void refresh();
    };
    navigator.serviceWorker?.addEventListener("message", update);
    document.addEventListener("visibilitychange", resume);
    window.addEventListener("pageshow", restore);
    return () => {
      snapshotRequest.current?.abort();
      navigator.serviceWorker?.removeEventListener("message", update);
      document.removeEventListener("visibilitychange", resume);
      window.removeEventListener("pageshow", restore);
    };
  }, [refresh]);

  useEffect(() => {
    function restoreCart() {
      try {
        setCart(cleanCart(JSON.parse(localStorage.getItem(cartKey) ?? "{}")));
      } catch {
        setCart({});
      }
    }
    function syncCart(event: StorageEvent) {
      if (event.key === cartKey) restoreCart();
    }
    restoreCart();
    try {
      const savedCode = sessionStorage.getItem(offerKey)?.trim().toUpperCase() ?? "";
      setCode(offers.some((offer) => offer.code === savedCode) ? savedCode : "");
      const delivery = sessionStorage.getItem(deliveryKey);
      if (delivery === "pickup" || delivery === "delivery") setPreferredDelivery(delivery);
    } catch { /* The cart still works when storage is restricted. */ }
    setCartReady(true);
    window.addEventListener("storage", syncCart);
    return () => window.removeEventListener("storage", syncCart);
  }, []);

  useEffect(() => {
    if (!cartReady) return;
    try {
      localStorage.setItem(cartKey, JSON.stringify(cart));
    } catch {
      // The cart stays available in memory.
    }
  }, [cart, cartReady]);

  useEffect(() => {
    if (!cartReady) return;
    try {
      sessionStorage.setItem(offerKey, code);
      if (preferredDelivery) sessionStorage.setItem(deliveryKey, preferredDelivery);
      else sessionStorage.removeItem(deliveryKey);
    } catch { /* Checkout choices stay in memory. */ }
  }, [cartReady, code, preferredDelivery]);

  useEffect(() => {
    function updateRoute() {
      const current = readRoute();
      setRoute(current);
      if (current.page !== "cua-hang" || current.selected) clearSearch();
      if (current.page === "thanh-toan") setToast("");
      setModal(null);
      setFormError("");
      window.scrollTo(0, 0);
    }
    updateRoute();
    const url = new URL(window.location.href);
    const accountPanel = url.searchParams.get(accountReturnParam);
    if (accountPanel !== null) {
      setModal(accountPanel === "the-diem" || accountPanel === "the-qr" ? "member" : "account");
      url.searchParams.delete(accountReturnParam);
      window.history.replaceState(window.history.state, "", url);
    }
    window.addEventListener("hashchange", updateRoute);
    return () => window.removeEventListener("hashchange", updateRoute);
  }, [clearSearch]);

  useEffect(() => () => {
    if (toastTimer.current) clearTimeout(toastTimer.current);
  }, []);

  const tell = useCallback((message: string) => {
    setToast(message);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(""), 3900);
  }, []);

  function go(destination: string) {
    setModal(null);
    window.location.hash = destination;
  }

  function changeSearch(value: string) {
    setSearch(value);
    if (route.page === "cua-hang" && !route.selected) {
      if (window.scrollY > 0) window.scrollTo(0, 0);
    } else if (normalizeSearch(value)) {
      go("cua-hang");
    }
  }

  function resetSearchInput() {
    clearSearch();
    window.scrollTo(0, 0);
    searchInput.current?.focus({ preventScroll: true });
  }

  function retrySnapshot() {
    setLoadError("");
    setLoading(true);
    void refresh();
  }

  const updateQuantity = useCallback((id: string, value: number) => {
    setCart((current) => {
      const next = { ...current };
      if (value <= 0) delete next[id];
      else next[id] = Math.min(value, MAX_QUANTITY);
      return next;
    });
  }, []);

  const addProduct = useCallback((product: Product) => {
    if ((cart[product.id] ?? 0) >= MAX_QUANTITY) {
      tell(t("Đã thêm số lượng tối đa cho ") + productName(product.name) + ".");
      return;
    }
    setCart((current) => ({ ...current, [product.id]: Math.min((current[product.id] ?? 0) + 1, MAX_QUANTITY) }));
    tell(t("Đã thêm ") + productName(product.name) + t(" vào giỏ."));
  }, [cart, tell, t, productName]);

  async function openAlerts() {
    setModal("alerts");
    if (!unread) return;
    if (!snapshot.member) {
      setSnapshot((current) => ({ ...current, readOffers: offers.map(({ code }) => code) }));
      return;
    }
    try {
      await marketRequest({ action: "read-offers" });
      setSnapshot((current) => ({ ...current, readOffers: offers.map(({ code }) => code) }));
    } catch (error) {
      tell(requestError(error));
    }
  }

  async function changeOffer(offer: Offer, activate: boolean) {
    if (!snapshot.member) {
      setModal("account");
      return;
    }
    if (pending) return;
    const list = activate ? "activatedOffers" : "savedOffers";
    const enabled = !snapshot[list].includes(offer.code);
    setPending(offer.code);
    try {
      await marketRequest(activate
        ? { action: "activate-offer", code: offer.code, active: enabled }
        : { action: "save-offer", code: offer.code, saved: enabled });
      setSnapshot((current) => ({
        ...current, [list]: enabled ? [...current[list], offer.code] : current[list].filter((item) => item !== offer.code),
      }));
      const verb = activate ? (enabled ? t("Đã kích hoạt ") : t("Đã tắt phiếu ")) : (enabled ? t("Đã lưu mã ") : t("Đã bỏ lưu mã "));
      tell(verb + offer.code + ".");
    } catch (error) {
      tell(requestError(error));
    } finally {
      setPending("");
    }
  }

  function applyOfferToOrder(offer: Offer) {
    setCode(offer.code);
    if (offer.code === "FREESHIP") setPreferredDelivery("delivery");
    if (totalQuantity) go("thanh-toan");
    else {
      go("cua-hang");
      tell(t("Đã chọn mã ") + offer.code + t(". Thêm sản phẩm để sử dụng."));
    }
  }

  function selectCheckoutCode(value: string) {
    setCode(value);
    setFormError("");
    setModal(null);
  }

  async function placeOrder(values: CheckoutValues) {
    if (pending) return;
    setPending("checkout");
    setFormError("");
    try {
      const requestId = createOrderKey(cart, values.delivery, values.expectedCode);
      const accountId = snapshot.member?.id ?? null;
      const { order, contact, points } = await marketRequest<{ order: CustomerOrder; contact: OrderContact; points: number }>({
        action: "order", cart, ...values, requestId, accountId,
      });
      saveRecipient(accountId, contact, order.delivery);
      pendingOrderRequest = null;
      try {
        sessionStorage.removeItem(checkoutRequestKey);
        sessionStorage.removeItem(checkoutDraftKey);
      } catch { /* The placed order is already saved. */ }
      setSnapshot((current) => ({ ...current, points, orders: [order, ...current.orders.filter(({ id }) => id !== order.id)] }));
      setCart({});
      setCode("");
      setPreferredDelivery(null);
      setPlacedOrderId(order.id);
      go("don-hang/" + order.id);
      void refresh();
    } catch (error) {
      setFormError(requestError(error));
      if (error instanceof MarketRequestError && (error.status === 409 || error.status === 401)) void refresh();
    } finally {
      setPending("");
    }
  }

  const account = () => setModal("account");
  const openMember = () => setModal("member");
  const openInstall = () => void install(() => setModal("install"));
  const openNotificationSettings = () => setModal("push");
  const showInstall = !app.standalone && !app.installed;
  const accountReady = !loading && !loadError;
  const member = accountReady ? snapshot.member : null;
  const guest = accountReady && !member;
  const AccountIcon = guest ? LogIn : UserRound;
  const accountLabel = guest ? t("Đăng nhập") : t("Tài khoản");
  const routeHash = "#" + route.page + (route.selected ? "/" + route.selected : "");
  const accountReturn = `/?${accountReturnParam}=1`;
  const signOut = "/signout-with-chatgpt?return_to=" + encodeURIComponent(accountReturn);
  const returnPath = modal === "member" ? `/?${accountReturnParam}=the-diem` : modal === "account" ? accountReturn : "/";
  const signIn = "/signin-with-chatgpt?return_to=" + encodeURIComponent(returnPath + routeHash);
  const productActions = { cart, favorites, onFavorite, onProduct: setModal, onAdd: addProduct, onQuantity: updateQuantity, onClearSearch: clearSearch };
  const offerActions = {
    onActivate: (offer: Offer) => void changeOffer(offer, true),
    onSave: (offer: Offer) => void changeOffer(offer, false),
    onUse: (offer: Offer) => "pointsCost" in offer ? applyOfferToOrder(offer) : setModal(offer),
    pending,
  };
  const page = route.page;
  const cartHref = pending === "checkout" ? undefined : "#thanh-toan";
  const checkoutDelivery = preferredDelivery ?? (code === "FREESHIP" ? "delivery" : "pickup");
  const searchValue = searchDraft ?? search;
  const searching = page === "cua-hang" && Boolean(normalizeSearch(deferredSearch));
  const receipt = modal === "receipt" ? snapshot.orders.find((order) => order.id === route.selected && order.status === "completed") : undefined;

  return (
    <>
      <a className="skip-link" href="#market-content" onClick={(event) => {
        event.preventDefault();
        document.getElementById("market-content")?.focus();
      }}>{t("Đến nội dung")}</a>
      <div className="service-strip"><div className="container">
        <span><Truck size={15} aria-hidden="true" /> {t("Miễn phí giao hàng từ")} {formatMoney(FREE_DELIVERY_MINIMUM)}</span>
        <a href="#don-hang"><ReceiptText size={14} aria-hidden="true" /> {t("Theo dõi đơn hàng")}</a>
      </div></div>
      <header className="site-header">
        <div className="container header-inner">
          <Brand />
          <form className="market-search" role="search" onSubmit={(event) => {
            event.preventDefault();
            if (composingSearch.current) return;
            go("cua-hang");
            window.scrollTo(0, 0);
            document.getElementById("market-content")?.focus({ preventScroll: true });
          }}>
            <button type="submit" className="search-submit" aria-label={t("Tìm trong cửa hàng")}><Search size={20} aria-hidden="true" /></button>
            <input ref={searchInput} type="search" aria-label={t("Tìm sản phẩm")} placeholder={t("Tìm sản phẩm…")} value={searchValue}
              enterKeyHint="search" autoComplete="off" autoCorrect="off" autoCapitalize="none" spellCheck={false}
              onCompositionStart={() => { composingSearch.current = true; }}
              onCompositionEnd={(event) => {
                composingSearch.current = false;
                setSearchDraft(null);
                changeSearch(event.currentTarget.value);
              }}
              onChange={(event) => {
                const value = event.currentTarget.value;
                if (composingSearch.current) setSearchDraft(value);
                else changeSearch(value);
              }}
              onKeyDown={(event) => {
                if (event.key === "Escape" && searchValue && !composingSearch.current) {
                  event.preventDefault();
                  resetSearchInput();
                }
              }} />
            {searchValue && <button type="button" className="search-clear" aria-label={t("Xóa tìm kiếm")} onClick={resetSearchInput}>
              <X size={16} aria-hidden="true" />
            </button>}
          </form>
          <nav className="site-nav" aria-label={t("Điều hướng chính")}>
            {navigation.map(([id, label]) => <a key={id} href={"#" + id} onClick={clearSearch} aria-current={page === id ? "page" : undefined}>{t(label)}</a>)}
          </nav>
          <div className="header-actions">
            <LanguagePicker />
            <button type="button" className="icon-button notification-button" aria-label={unread ? t("Thông báo · có ưu đãi mới") : t("Thông báo")} onClick={openAlerts}><Bell size={22} strokeWidth={1.75} />{unread && <span />}</button>
            <button type="button" className={"header-account" + (member ? " is-member" : "")} aria-label={accountLabel} aria-haspopup="dialog" onClick={account}>
              <AccountIcon size={20} strokeWidth={1.8} aria-hidden="true" /><span>{accountLabel}</span>
            </button>
            <a className="cart-button" href={cartHref} aria-disabled={!cartHref || undefined} aria-label={t("Giỏ hàng, ") + totalQuantity + t(" sản phẩm")}>
              <ShoppingBag size={21} strokeWidth={1.8} aria-hidden="true" /><span className="cart-label">{t("Giỏ hàng")}</span><span className="cart-count">{totalQuantity}</span>
            </a>
          </div>
        </div>
      </header>

      <main className={"container main-content" + (page === "trang-chu" ? " home-content" : "")} id="market-content" tabIndex={-1}
        aria-busy={page === "cua-hang" && search !== deferredSearch}>
        {loadError && <div className="load-error" role="alert"><span>{t("Đang gặp sự cố khi tải tài khoản.")}</span><button type="button" className="text-button underlined" onClick={retrySnapshot}>{t("Thử lại")}</button></div>}
        {page !== "trang-chu" && page !== "thanh-toan" && !searching && <nav aria-label={t("Đường dẫn")} className="breadcrumbs">
          <a href="#trang-chu">{t("Trang chủ")}</a><ChevronRight size={13} aria-hidden="true" /><span aria-current="page">{t(pageTitles[page])}</span>
        </nav>}
        {page === "trang-chu" && (
          <Home snapshot={snapshot} loading={loading} loadError={loadError}
            phoneAction={(showInstall || !push.enabled) && <PhoneAction showInstall={showInstall} onInstall={openInstall} onNotify={openNotificationSettings} />}
            {...productActions} {...offerActions} />
        )}
        {page === "cua-hang" && <Catalog search={deferredSearch} selected={route.selected} {...productActions} />}
        {page === "uu-dai" && <Offers snapshot={snapshot} {...offerActions} />}
        {(page === "vi" || page === "quay-the") && (loading
          ? <p className="loading-panel" role="status">{t("Đang mở Ví…")}</p>
          : !loadError && (page === "vi"
            ? <GiftWalletPage key={member?.id ?? null} accountId={member?.id ?? null} canManage={snapshot.canManage} signIn={signIn} />
            : member && snapshot.canManage
              ? <GiftCounter key={JSON.stringify([member.id, route.selected])} accountId={member.id} initialCode={route.selected} />
              : <section className="page-section"><EmptyState title={t("Quầy thẻ quà tặng")} detail={t("Đăng nhập bằng tài khoản thu ngân để quét mã của khách.")}
                  action={<a className="button button-outline" href={member ? "#vi" : signIn} target={member ? undefined : "_top"}>{member ? t("Về Ví") : t("Đăng nhập")}</a>} /></section>))}
        {page === "tich-diem" && <Rewards snapshot={snapshot} loading={loading} loadError={loadError} signIn={signIn} onMember={openMember} onRedeem={applyOfferToOrder} />}
        {page === "dang-ky" && !loadError && <MemberProfilePage key={JSON.stringify([member?.id, route.selected])} loading={loading}
          accountId={member?.id} registered={!!member?.registered} syncAvailable={!!snapshot.memberSyncAvailable}
          signIn={signIn} invitationCode={route.selected.slice(0, 32).toUpperCase()} onSaved={refresh} />}
        {page === "the-le-tich-diem" && <LoyaltyTerms />}
        {page === "don-hang" && !loadError && <Orders snapshot={snapshot} loading={loading} selected={route.selected} justPlaced={route.selected === placedOrderId} onReceipt={() => setModal("receipt")} onNotifications={openNotificationSettings} orderNotifications={push.enabled && push.preferences?.orders === true} />}
        {page === "thanh-toan" && (!loadError || !route.selected) && (!cartReady || (loading && !!route.selected) ? <p role="status" className="loading-panel">{t("Đang tải giỏ hàng…")}</p> : (
          <Checkout key={member?.id ?? null} path={routeHash} snapshot={snapshot} cart={cart} selectedCode={code}
            onChooseCode={() => setModal("checkout-offers")} onRemoveCode={() => selectCheckoutCode("")}
            delivery={checkoutDelivery} onDelivery={setPreferredDelivery} onQuantity={updateQuantity}
            onOrder={placeOrder} pending={pending === "checkout"} error={formError} />
        ))}
        {page === "quan-ly" && (loading
          ? <p role="status" className="loading-panel">{t("Đang kiểm tra tài khoản…")}</p>
          : snapshot.canManage
            ? <ManageOrders memberCode={route.selected} />
            : <section className="page-section"><EmptyState title={t("Quản lý cửa hàng")} detail={t("Mục này dành cho tài khoản cửa hàng.")} action={snapshot.member ? <a className="button button-outline" href="#trang-chu">{t("Về trang chủ")}</a> : <a className="button button-primary" href={signIn} target="_top">{t("Đăng nhập")}</a>} /></section>)}
      </main>

      <footer className="site-footer">
        <div className="container footer-inner">
          <div className="footer-identity"><Brand footer /></div>
          <nav aria-label={t("Mua sắm")}><strong>{t("Mua sắm")}</strong><a href="#cua-hang" onClick={clearSearch}>{t("Cửa hàng")}</a><a href="#uu-dai">{t("Phiếu ưu đãi")}</a><a href="#don-hang">{t("Theo dõi đơn hàng")}</a></nav>
          <nav aria-label={t("Thành viên")}><strong>{t("Thành viên")}</strong><button type="button" aria-haspopup="dialog" onClick={openMember}>{t("Thẻ tích điểm")}</button><a href="#vi">{t("Ví thẻ quà tặng")}</a><a href="#tich-diem">{t("Điểm tích lũy")}</a><a href="#the-le-tich-diem">{t("Thể lệ tích điểm")}</a></nav>
        </div>
        <p className="footer-credit" lang="en" translate="no">
          Powered by <a href="https://nexdoseller.com/" target="_top">
            <Image src="/market/nexdo-logo.png" alt="Nexdo" width={75} height={20} unoptimized />
          </a>
        </p>
      </footer>

      <div className="mobile-dock">
        <a className="button button-primary mobile-cart-button" href={cartHref} aria-disabled={!cartHref || undefined}
          aria-label={t("Giỏ hàng, ") + totalQuantity + t(" sản phẩm")} aria-current={page === "thanh-toan" ? "page" : undefined}
          aria-describedby={totalQuantity > 0 ? "mobile-cart-subtotal" : undefined}>
          <ShoppingBag size={21} strokeWidth={1.85} aria-hidden="true" />
          <span>
            {t("Giỏ hàng")}{totalQuantity > 0 && " · " + formatNumber(totalQuantity)}
            {totalQuantity > 0 && <strong id="mobile-cart-subtotal">{formatMoney(cartQuote.subtotal)}</strong>}
          </span>
        </a>
        <nav className="mobile-tabs" aria-label={t("Điều hướng trên điện thoại")}>
          {mobileNavigation.map(([id, label, Icon]) => id === "member" ? (
            <button key={id} type="button" className="mobile-member-tab" aria-haspopup="dialog"
              aria-current={page === "tich-diem" || page === "the-le-tich-diem" ? "location" : undefined} onClick={openMember}>
              <span className="mobile-tab-icon"><Icon size={20} strokeWidth={2} aria-hidden="true" /></span><span>{t(label)}</span>
            </button>
          ) : (
            <a key={id} href={"#" + id} aria-current={page === id || (id === "trang-chu" && page === "cua-hang") ? "page" : undefined} onClick={() => setModal(null)}>
              <span className="mobile-tab-icon"><Icon size={20} strokeWidth={1.85} aria-hidden="true" /></span><span>{t(label)}</span>
            </a>
          ))}
        </nav>
      </div>

      {modal === "alerts" && (
        <Dialog title={t("Thông báo")} onDismiss={() => setModal(null)}>
          <div className="dialog-list">
            <button type="button" className="dialog-row notification-settings-link" onClick={openNotificationSettings}><span className="feature-icon"><Bell size={20} /></span><span><b>{t("Thông báo trên điện thoại")}</b><small>{push.enabled ? t("Đang bật trên thiết bị này") : t("Chọn thông báo đơn hàng và ưu đãi")}</small></span><ChevronRight size={17} /></button>
            {offers.map((offer) => {
              const Icon = offerIcons[offer.icon];
              return <a className="dialog-row" href="#uu-dai" key={offer.code} onClick={() => setModal(null)}><span className="feature-icon"><Icon size={20} /></span><span><b>{t(offer.title)}</b><small>{t(offer.description)}</small></span><ChevronRight size={17} /></a>;
            })}
          </div>
        </Dialog>
      )}
      {modal === "account" && (
        <Dialog title={member ? t("Tài khoản của tôi") : t("Tài khoản")} onDismiss={() => setModal(null)}>
          <div className="account-content">
            {loading ? <p className="muted" role="status">{t("Đang kiểm tra đăng nhập…")}</p> : loadError ? (
              <>
                <p role="alert">{t("Chưa tải được thông tin tài khoản.")}</p>
                <button type="button" className="button button-outline account-button" onClick={retrySnapshot}>{t("Thử lại")}</button>
              </>
            ) : member ? (
              <>
                <div className="account-summary">
                  <div className="account-intro">
                    <span className="feature-icon"><UserRound size={22} aria-hidden="true" /></span>
                    <div><h3>{member.name}</h3><p>{t("Thành viên ANZ MARKET")}</p></div>
                  </div>
                  <p className="account-balance"><Star size={18} aria-hidden="true" /> <strong>{formatNumber(snapshot.points)}</strong> {t("điểm tích lũy")}</p>
                </div>
                <a className="dialog-row" href="#dang-ky" onClick={() => setModal(null)}><UserRound size={20} /><b>{member.registered ? t("Thông tin thành viên") : t("Hoàn tất đăng ký thành viên")}</b><ChevronRight size={17} /></a>
                <button type="button" className="dialog-row account-row" aria-haspopup="dialog" onClick={openMember}><Barcode size={20} /><b>{t("Mở thẻ tích điểm")}</b><ChevronRight size={17} /></button>
                <a className="dialog-row" href="#tich-diem" onClick={() => setModal(null)}><Star size={20} /><b>{t("Điểm của tôi")}</b><ChevronRight size={17} /></a>
                <a className="dialog-row" href="#vi" onClick={() => setModal(null)}><Wallet size={20} /><b>{t("Ví thẻ quà tặng")}</b><ChevronRight size={17} /></a>
                <a className="dialog-row" href="#don-hang" onClick={() => setModal(null)}><ReceiptText size={20} /><b>{t("Đơn hàng & phiếu mua")}</b><ChevronRight size={17} /></a>
                <a className="dialog-row" href="#uu-dai" onClick={() => setModal(null)}><Ticket size={20} /><b>{t("Phiếu ưu đãi")}</b><ChevronRight size={17} /></a>
                <button type="button" className="dialog-row account-row" onClick={openNotificationSettings}><Bell size={20} /><b>{t("Thông báo trên điện thoại")}</b><ChevronRight size={17} /></button>
                {showInstall && <button type="button" className="dialog-row account-row" onClick={openInstall}><Download size={20} /><b>{t("Thêm vào màn hình chính")}</b><ChevronRight size={17} /></button>}
                {snapshot.canManage && <a className="dialog-row" href="#quan-ly" onClick={() => setModal(null)}><Store size={20} /><b>{t("Quản lý đơn hàng")}</b><ChevronRight size={17} /></a>}
                <a className="button button-outline account-button" href={signOut} target="_top" onClick={(event) => {
                  try { sessionStorage.removeItem(checkoutDraftKey); } catch { /* Storage is optional. */ }
                  if (!push.enabled || window.self !== window.top) return;
                  event.preventDefault();
                  void push.revoke().catch(() => {}).finally(() => window.location.assign(signOut));
                }}><LogOut size={17} /> {t("Đăng xuất")}</a>
              </>
            ) : (
              <>
                <p className="muted">{t("Mở thẻ ANZ, xem điểm tích lũy và theo dõi đơn hàng trong tài khoản của bạn.")}</p>
                <a className="button button-primary account-button" href="#dang-ky" onClick={() => setModal(null)}><UserRoundPlus size={18} /> {t("Đăng ký thành viên")}</a>
                <a className="button button-outline account-button" href={signIn} target="_top"><LogIn size={18} /> {t("Đăng nhập bằng ChatGPT")}</a>
                {showInstall && <button type="button" className="button button-outline account-button" onClick={openInstall}><Download size={17} /> {t("Thêm vào màn hình chính")}</button>}
              </>
            )}
          </div>
        </Dialog>
      )}
      {modal === "install" && <Dialog title={t("Thêm vào màn hình chính")} onDismiss={() => setModal(null)}><InstallGuide app={app} /></Dialog>}
      {modal === "push" && <Dialog title={t("Thông báo trên điện thoại")} onDismiss={() => setModal(null)}><NotificationSettings app={app} push={push} signedIn={!!snapshot.member} onInstall={openInstall} signIn={signIn} /></Dialog>}
      {modal === "member" && (
        <Dialog title={t("Thẻ thành viên")} className="member-dialog" onDismiss={() => setModal(null)}>
          <MemberSheet snapshot={snapshot} loading={loading} loadError={loadError} onRetry={retrySnapshot} signIn={signIn} onClose={() => setModal(null)} />
        </Dialog>
      )}
      {receipt && <Dialog title={t("Phiếu mua hàng")} onDismiss={() => setModal(null)} printable><PurchaseReceipt order={receipt} /></Dialog>}
      {modal === "checkout-offers" && (
        <Dialog title={t("Chọn mã ưu đãi")} onDismiss={() => setModal(null)}>
          <CheckoutOfferPicker cart={cart} delivery={checkoutDelivery} points={snapshot.points} selectedCode={code} onSelect={selectCheckoutCode} />
        </Dialog>
      )}
      {modal && typeof modal === "object" && "code" in modal && (
        <Dialog title={t(modal.title)} onDismiss={() => setModal(null)}>
          <OfferPass offer={modal} onApply={applyOfferToOrder} />
        </Dialog>
      )}
      {modal && typeof modal === "object" && "id" in modal && (
        <Dialog title={productName(modal.displayName ?? modal.name)} onDismiss={() => setModal(null)}>
          <div className="product-dialog-content">
            <ProductArt photo={modal.photo} name={productName(modal.name)} />
            <ProductMeasurement product={modal} />
            <p className="muted">{t("Mã hàng")} {modal.id} {t("· Mã vạch")} {modal.barcode}</p>
            <div className="product-dialog-bottom">
              <span className="product-prices">
                <strong>{formatMoney(modal.price)}</strong>
                {modal.before && <del>{formatMoney(modal.before)}</del>}
              </span>
              <button className="button add-button" type="button" onClick={() => { addProduct(modal); setModal(null); }}>
                <ShoppingBag size={18} aria-hidden="true" /> {t("Thêm vào giỏ")}
              </button>
            </div>
          </div>
        </Dialog>
      )}

      <div className="toast-region" role="status" aria-live="polite">
        {toast && <div className="toast"><Check size={19} /><span>{t(toast)}</span><button className="icon-button" type="button" aria-label={t("Đóng thông báo")} onClick={() => setToast("")}><X size={17} /></button></div>}
      </div>
    </>
  );
}

function ManageOrders({ memberCode }: { memberCode: string }) {
  const { t, formatMoney, formatDate, productName } = useLanguage();
  const [orders, setOrders] = useState<StaffOrder[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [pending, setPending] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    marketRequest<{ orders: StaffOrder[] }>(undefined, "?staff=1", controller.signal)
      .then(({ orders }) => setOrders(orders))
      .catch((cause) => { if (!controller.signal.aborted) setError(requestError(cause)); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, []);

  async function update(order: StaffOrder, status: OrderStatus) {
    if (pending) return;
    setPending(order.id);
    setError("");
    try {
      const { order: updated } = await marketRequest<{ order: CustomerOrder }>({ action: "update-order", id: order.id, status });
      setOrders((current) => current.map((item) => item.id === updated.id ? { ...item, ...updated } : item));
    } catch (cause) {
      setError(requestError(cause));
    } finally {
      setPending("");
    }
  }

  return (
    <section className="page-section">
      <div className="section-heading"><h1>{t("Quản lý đơn hàng")}</h1><a className="button button-outline" href="#quay-the"><QrCode size={18} /> {t("Quầy thẻ quà tặng")}</a></div>
      <MemberLookup key={memberCode} initialCode={memberCode} />
      {error && <p className="field-error" role="alert">{t(error)}</p>}
      {loading && <p role="status">{t("Đang tải đơn hàng…")}</p>}
      {!loading && !error && !orders.length && <EmptyState title={t("Chưa có đơn hàng")} detail={t("Đơn của khách sẽ xuất hiện ở đây.")} />}
      <div className="staff-orders">
        {orders.map((order) => <details className="panel staff-order" key={order.id}>
          <summary><b>{order.id}</b><span>{formatDate(order.createdAt)}</span><span>{formatMoney(order.quote.total)}</span><span className={"order-status status-" + order.status}>{t(orderStatus(order))}</span></summary>
          <div className="staff-order-content">
            <p><b>{order.contact.name}</b> · <a href={"tel:" + order.contact.phone}>{order.contact.phone}</a></p>
            {order.contact.email && <p><a href={"mailto:" + encodeURIComponent(order.contact.email).replace("%40", "@")}>{order.contact.email}</a></p>}
            <p>{order.delivery === "pickup" ? t("Nhận tại cửa hàng") : formatDeliveryAddress(order.contact)}</p>
            {order.contact.note && <p>{order.contact.note}</p>}
            <ul className="receipt-lines">{order.quote.lines.map((line) => <li key={line.id}><span>{line.quantity} × {productName(line.name)}</span><b>{formatMoney(line.price * line.quantity)}</b></li>)}</ul>
            <div className="offer-actions">{nextStatuses[order.status].map((status) => <button type="button" key={status} className={"button " + (status === "cancelled" ? "button-outline" : "button-primary")} disabled={pending === order.id} onClick={() => update(order, status)}>{status === "cancelled" ? t("Hủy đơn") : t(statusNames[status])}</button>)}</div>
          </div>
        </details>)}
      </div>
      <OfferCampaigns />
    </section>
  );
}
