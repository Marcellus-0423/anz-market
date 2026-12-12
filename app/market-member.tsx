"use client";

import { useLanguage } from "./language";
import { CreditCard, LogIn, Printer, ReceiptText, Star, UserRoundPlus } from "lucide-react";
import dynamic from "next/dynamic";
import { useEffect, useState, type FormEvent } from "react";
import { offers, type CustomerOrder, type MarketSnapshot } from "../lib/market";
import { readMemberCode } from "../lib/member-profile";
import { MarketRequestError, marketRequest, requestError } from "../lib/market-client";
import { PointsProgress, Totals } from "./market-ui";

function CardLoading() {
  const { t } = useLanguage();
  return <p className="member-card-status" role="status">{t("Đang mở mã thẻ…")}</p>;
}

const MemberBarcode = dynamic(() => import("./member-barcode"), { loading: CardLoading });

export function PassArt() {
  return (
    <div className="pass-art" aria-hidden="true">
      <div className="printed-pass"><span>ANZ<small>MARKET</small></span><Star size={15} strokeWidth={2.2} /></div>
    </div>
  );
}

export function MemberOverview({ snapshot, loading, loadError }: {
  snapshot: MarketSnapshot; loading: boolean; loadError: string;
}) {
  const { t, formatNumber } = useLanguage();
  return (
    <a className="loyalty-pass member-paper" href="#tich-diem" aria-labelledby="home-member-title home-member-action">
      <PassArt />
      <div className="pass-copy">
        <h2 id="home-member-title"><CreditCard aria-hidden="true" size={20} /> {t("Thẻ điểm ANZ")}</h2>
        {loading || loadError ? <p className="member-overview-message" role="status">{loading ? t("Đang tải điểm…") : t("Chưa tải được điểm.")}</p> : snapshot.member ? (
          <div className="member-overview-balance">
            <p className="member-overview-points">
              <strong>{formatNumber(snapshot.points)}</strong> <span>{t("điểm")}</span>
            </p>
            <PointsProgress points={snapshot.points} compact />
          </div>
        ) : <p className="member-overview-message">{t("Đăng nhập để xem điểm.")}</p>}
      </div>
      <span className="button member-overview-action" id="home-member-action">
        <Star size={18} aria-hidden="true" /> {t("Xem điểm")}
      </span>
    </a>
  );
}

export function MemberSheet({ snapshot, loading, loadError, onRetry, signIn, onClose }: {
  snapshot: MarketSnapshot; loading: boolean; loadError: string; onRetry: () => void; signIn: string; onClose: () => void;
}) {
  const { t, formatNumber } = useLanguage();
  const member = loading || loadError ? null : snapshot.member;

  return (
    <div className="member-sheet-content">
      <section className="member-ticket" aria-label={t("Thẻ điểm ANZ MARKET")}>
        <header className="member-ticket-cover member-paper">
          <div className="member-ticket-owner">
            <span className="member-ticket-brand">ANZ MARKET</span>
            <h3>{member?.name ?? t("Thẻ tích điểm")}</h3>
            {member && <p className="member-ticket-points"><Star size={16} aria-hidden="true" />
              <span><strong>{formatNumber(snapshot.points)}</strong> {t("điểm tích lũy")}</span>
            </p>}
          </div>
          <PassArt />
        </header>
        <div className="member-ticket-body">
          {loading ? <p className="member-card-status" role="status">{t("Đang kiểm tra tài khoản…")}</p> : loadError ? (
            <div className="member-card-status">
              <p className="field-error" role="alert">{t("Chưa tải được thông tin thẻ.")}</p>
              <button className="button button-outline" type="button" onClick={onRetry}>{t("Thử lại")}</button>
            </div>
          ) : member ? (
            <MemberCardCode key={member.id} signIn={signIn} />
          ) : (
            <div className="member-sheet-guest">
              <p>{t("Đăng nhập để mở mã thẻ tích điểm của bạn.")}</p>
              <a className="button button-primary" href={signIn} target="_top"><LogIn size={18} aria-hidden="true" /> {t("Đăng nhập bằng ChatGPT")}</a>
              <a className="button button-outline" href="#dang-ky" onClick={onClose}><UserRoundPlus size={18} aria-hidden="true" /> {t("Đăng ký thành viên")}</a>
            </div>
          )}
        </div>
      </section>
      <a className="button button-primary member-points-link" href="#tich-diem" onClick={onClose}>
        <Star size={18} aria-hidden="true" /> {t("Xem tích điểm")}
      </a>
    </div>
  );
}

type MemberCardData = { code: string };

function MemberCardCode({ signIn }: { signIn: string }) {
  const { t } = useLanguage();
  const [card, setCard] = useState<MemberCardData | null>(null);
  const [error, setError] = useState<{ message: string; expired: boolean } | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    marketRequest<MemberCardData>({ action: "member-card" }, "", controller.signal)
      .then((result) => { if (!controller.signal.aborted) setCard(result); })
      .catch((cause) => {
        if (controller.signal.aborted) return;
        const apiError = cause instanceof MarketRequestError;
        setError({
          message: apiError ? cause.message : "Chưa tải được mã thẻ. Kiểm tra kết nối rồi thử lại.",
          expired: apiError && cause.status === 401,
        });
      });
    return () => controller.abort();
  }, [attempt]);

  if (error) {
    return (
      <div className="member-card-status">
        <p className="field-error" role="alert">{t(error.message)}</p>
        {error.expired
          ? <a className="button button-primary" href={signIn} target="_top">{t("Đăng nhập lại")}</a>
          : <button className="button button-outline" type="button" onClick={() => { setError(null); setAttempt((value) => value + 1); }}>{t("Thử lại")}</button>}
      </div>
    );
  }
  return card ? <MemberBarcode code={card.code} /> : <CardLoading />;
}

export function PurchaseReceipt({ order }: { order: CustomerOrder }) {
  const { t, formatNumber, formatMoney, formatDate, productName } = useLanguage();
  return (
    <div className="purchase-receipt">
      <div className="purchase-receipt-heading">
        <span className="feature-icon"><ReceiptText size={23} /></span>
        <div><strong>ANZ MARKET</strong><p>{t("Phiếu mua hàng")}</p></div>
      </div>
      <dl className="receipt-meta">
        <div><dt>{t("Mã đơn")}</dt><dd>{order.id}</dd></div>
        <div><dt>{t("Hoàn tất")}</dt><dd>{formatDate(order.updatedAt)}</dd></div>
        <div><dt>{t("Nhận hàng")}</dt><dd>{order.delivery === "pickup" ? t("Tại cửa hàng") : t("Giao tận nơi")}</dd></div>
        {order.quote.code && <div><dt>{t("Phiếu đã dùng")}</dt><dd>{order.quote.code}</dd></div>}
      </dl>
      <ul className="receipt-lines">
        {order.quote.lines.map((line) => <li key={line.id}><span>{line.quantity} × {productName(line.name)}</span><b>{formatMoney(line.quantity * line.price)}</b></li>)}
      </ul>
      <Totals quote={order.quote} showDelivery={order.delivery === "delivery"} />
      <div className="points-note"><Star size={18} /> +{formatNumber(order.pointsEarned)} {t("điểm")}</div>
      <button type="button" className="button button-outline receipt-print" onClick={() => window.print()}><Printer size={17} /> {t("In phiếu mua hàng")}</button>
    </div>
  );
}

type LookupResult = { code: string; points: number; activated: string[] };

export function MemberLookup({ initialCode }: { initialCode: string }) {
  const { t, formatNumber } = useLanguage();
  const [input, setInput] = useState(initialCode);
  const [request, setRequest] = useState(() => {
    const code = readMemberCode(initialCode);
    return code ? { code } : null;
  });
  const [result, setResult] = useState<LookupResult | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(!!request);

  useEffect(() => {
    if (!request) return;
    const controller = new AbortController();
    marketRequest<LookupResult>(undefined, "?member-code=" + encodeURIComponent(request.code), controller.signal)
      .then((card) => { if (!controller.signal.aborted) setResult(card); })
      .catch((cause) => { if (!controller.signal.aborted) setError(requestError(cause)); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [request]);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const code = readMemberCode(input);
    setResult(null);
    if (!code) {
      setError(t("Quét lại thẻ hoặc nhập mã in dưới mã vạch."));
      return;
    }
    setInput(code);
    setError("");
    setLoading(true);
    setRequest({ code });
  }

  return (
    <section className="panel member-lookup">
      <h2>{t("Tra cứu thẻ thành viên")}</h2>
      <form className="coupon-field" onSubmit={submit}>
        <input aria-label={t("Mã thẻ thành viên")} value={input} onChange={(event) => setInput(event.target.value)}
          placeholder={t("Quét mã vạch hoặc nhập mã thẻ")} autoComplete="off" autoCapitalize="characters" spellCheck={false} />
        <button className="button button-primary" type="submit" disabled={loading}>{loading ? t("Đang tra…") : t("Tra cứu")}</button>
      </form>
      {error && <p className="field-error" role="alert">{t(error)}</p>}
      {result && <div className="member-lookup-result" role="status">
        <strong>{result.code} · {formatNumber(result.points)} {t("điểm")}</strong>
        <p>{result.activated.length
          ? offers.filter(({ code }) => result.activated.includes(code)).map(({ title }) => title).join(" · ")
          : t("Chưa có phiếu được kích hoạt.")}</p>
      </div>}
    </section>
  );
}
