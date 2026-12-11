"use client";

import { CreditCard, LogIn, Maximize, Minimize, Printer, QrCode, ReceiptText, Star, Ticket, UserRoundPlus } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { useEffect, useState, type FormEvent } from "react";
import { cardPortal, formatDate, formatMoney, formatNumber, MEMBER_CODE_PATTERN, offers, type CustomerOrder, type MarketSnapshot } from "../lib/market";
import { MarketRequestError, marketRequest, requestError } from "../lib/market-client";
import { PointsProgress, Totals } from "./market-ui";
import { MemberWallet, type MemberCardData } from "./member-wallet";

function PassArt() {
  return (
    <div className="pass-art" aria-hidden="true">
      <div className="printed-pass"><span>ANZ<small>MARKET</small></span><Star size={15} strokeWidth={2.2} /></div>
    </div>
  );
}

export function MemberOverview({ snapshot, loading, onCard }: {
  snapshot: MarketSnapshot; loading: boolean; onCard: () => void;
}) {
  return (
    <section className="loyalty-pass member-paper" aria-labelledby="home-member-title">
      <PassArt />
      <div className="pass-copy">
        <h2 id="home-member-title"><CreditCard aria-hidden="true" size={20} /> Thẻ điểm ANZ</h2>
        {loading ? <p className="member-overview-message" role="status">Đang kiểm tra đăng nhập…</p> : snapshot.member ? (
          <div className="member-overview-balance">
            <p className="member-overview-points">
              <strong>{formatNumber(snapshot.points)}</strong> <span>{snapshot.demo ? "điểm mẫu" : "điểm"}</span>
            </p>
            <PointsProgress points={snapshot.points} compact />
          </div>
        ) : <p className="member-overview-message">Đăng nhập để xem điểm.</p>}
      </div>
      <button type="button" className="button member-overview-action" aria-haspopup="dialog" onClick={onCard}>
        <QrCode size={18} aria-hidden="true" /> Mở thẻ QR
      </button>
    </section>
  );
}

export function MemberSheet({ snapshot, loading, loadError, onRetry, signIn, onClose }: {
  snapshot: MarketSnapshot; loading: boolean; loadError: string; onRetry: () => void; signIn: string; onClose: () => void;
}) {
  const member = loading || loadError ? null : snapshot.member;

  return (
    <div className="member-sheet-content">
      <section className="member-ticket" aria-label="Thẻ điểm ANZ MARKET">
        <header className="member-ticket-cover member-paper">
          <div className="member-ticket-owner">
            <span className="member-ticket-brand">ANZ MARKET</span>
            <h3>{member?.name ?? "Thẻ tích điểm"}</h3>
            {member && <p className="member-ticket-points"><Star size={16} aria-hidden="true" />
              <span><strong>{formatNumber(snapshot.points)}</strong> {snapshot.demo ? "điểm mẫu" : "điểm tích lũy"}</span>
            </p>}
          </div>
          <PassArt />
        </header>
        <div className="member-ticket-body">
          {loading ? <p className="member-card-status" role="status">Đang kiểm tra tài khoản…</p> : loadError ? (
            <div className="member-card-status">
              <p className="field-error" role="alert">Chưa tải được thông tin thẻ.</p>
              <button className="button button-outline" type="button" onClick={onRetry}>Thử lại</button>
            </div>
          ) : member ? (
            <MemberCardCode key={member.id + ":" + snapshot.demo} signIn={signIn} />
          ) : (
            <div className="member-sheet-guest">
              <p>Đăng nhập để mở mã QR của bạn cho nhân viên quét tại quầy.</p>
              <a className="button button-primary" href={signIn} target="_top"><LogIn size={18} aria-hidden="true" /> Đăng nhập bằng ChatGPT</a>
              <a className="button button-outline" href="#dang-ky" onClick={onClose}><UserRoundPlus size={18} aria-hidden="true" /> Đăng ký thành viên</a>
            </div>
          )}
        </div>
      </section>
      <nav className="member-sheet-links" aria-label="Tiện ích thành viên">
        <a href="#tich-diem" onClick={onClose}><Star size={19} aria-hidden="true" /> {member ? "Tích điểm" : "Cách tích điểm"}</a>
        <a href={cardPortal} target="_blank" rel="noopener noreferrer"><CreditCard size={19} aria-hidden="true" /> Thẻ tại cửa hàng ANZ Csoport</a>
        <a href="#uu-dai" onClick={onClose}><Ticket size={19} aria-hidden="true" /> Phiếu ưu đãi</a>
        {member && <a href="#don-hang" onClick={onClose}><ReceiptText size={19} aria-hidden="true" /> Đơn hàng</a>}
      </nav>
    </div>
  );
}

function MemberCardCode({ signIn }: { signIn: string }) {
  const [card, setCard] = useState<MemberCardData | null>(null);
  const [error, setError] = useState<{ message: string; expired: boolean } | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [enlarged, setEnlarged] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    marketRequest<MemberCardData>({ action: "member-card" }, "", controller.signal)
      .then((result) => { if (!controller.signal.aborted) setCard(result); })
      .catch((cause) => {
        if (controller.signal.aborted) return;
        const apiError = cause instanceof MarketRequestError;
        setError({
          message: apiError ? cause.message : "Chưa tải được mã QR. Kiểm tra kết nối rồi thử lại.",
          expired: apiError && cause.status === 401,
        });
      });
    return () => controller.abort();
  }, [attempt]);

  if (error) {
    return (
      <div className="member-card-status">
        <p className="field-error" role="alert">{error.message}</p>
        {error.expired
          ? <a className="button button-primary" href={signIn} target="_top">Đăng nhập lại</a>
          : <button className="button button-outline" type="button" onClick={() => { setError(null); setAttempt((value) => value + 1); }}>Thử lại</button>}
      </div>
    );
  }
  if (!card) return <p className="member-card-status" role="status">Đang mở mã QR…</p>;

  const ZoomIcon = enlarged ? Minimize : Maximize;
  return (
    <div className="member-scan" data-enlarged={enlarged || undefined}>
      <figure className="member-qr">
        <QRCodeSVG value={card.qr} size={288} marginSize={4} level="M"
          bgColor="#ffffff" fgColor="#000000" role="img" title="Mã QR thẻ thành viên ANZ" />
        <figcaption><span className="visually-hidden">Mã thẻ </span><code>{card.code}</code></figcaption>
      </figure>
      <div className="member-scan-actions">
        <p>Đưa mã QR cho nhân viên quét tại quầy.</p>
        <button type="button" className="button member-zoom" onClick={() => setEnlarged((value) => !value)}>
          <ZoomIcon size={17} aria-hidden="true" /> {enlarged ? "Thu nhỏ mã QR" : "Phóng to mã QR"}
        </button>
        {!enlarged && <MemberWallet card={card} />}
      </div>
    </div>
  );
}

export function PurchaseReceipt({ order, demo }: { order: CustomerOrder; demo: boolean }) {
  return (
    <div className="purchase-receipt">
      <div className="purchase-receipt-heading">
        <span className="feature-icon"><ReceiptText size={23} /></span>
        <div><strong>ANZ MARKET</strong><p>{demo ? "Phiếu mua hàng thử" : "Phiếu mua hàng"}</p></div>
      </div>
      <dl className="receipt-meta">
        <div><dt>Mã đơn</dt><dd>{order.id}</dd></div>
        <div><dt>Hoàn tất</dt><dd>{formatDate(order.updatedAt)}</dd></div>
        <div><dt>Nhận hàng</dt><dd>{order.delivery === "pickup" ? "Tại cửa hàng" : "Giao tận nơi"}</dd></div>
        {order.quote.code && <div><dt>Phiếu đã dùng</dt><dd>{order.quote.code}</dd></div>}
      </dl>
      <ul className="receipt-lines">
        {order.quote.lines.map((line) => <li key={line.id}><span>{line.quantity} × {line.name}</span><b>{formatMoney(line.quantity * line.price)}</b></li>)}
      </ul>
      <Totals quote={order.quote} showDelivery={order.delivery === "delivery"} />
      <div className="points-note"><Star size={18} /> +{formatNumber(order.pointsEarned)} điểm</div>
      <button type="button" className="button button-outline receipt-print" onClick={() => window.print()}><Printer size={17} /> In phiếu mua hàng</button>
    </div>
  );
}

type LookupResult = { code: string; points: number; activated: string[] };

export function MemberLookup({ initialCode }: { initialCode: string }) {
  const [input, setInput] = useState(initialCode);
  const [request, setRequest] = useState(() => MEMBER_CODE_PATTERN.test(initialCode) ? { code: initialCode } : null);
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
    const code = input.trim().replace(/^https?:\/\/[^/?#\s]+\/#quan-ly\//i, "").toUpperCase();
    setResult(null);
    if (!MEMBER_CODE_PATTERN.test(code)) {
      setError("Quét lại mã QR hoặc nhập mã thẻ theo dạng ANZ-XXXX-XXXX-XXXX.");
      return;
    }
    setInput(code);
    setError("");
    setLoading(true);
    setRequest({ code });
  }

  return (
    <section className="panel member-lookup">
      <h2>Tra cứu thẻ thành viên</h2>
      <form className="coupon-field" onSubmit={submit}>
        <input aria-label="Mã thẻ thành viên" value={input} onChange={(event) => setInput(event.target.value)}
          placeholder="Quét QR hoặc nhập mã thẻ" autoComplete="off" autoCapitalize="characters" spellCheck={false} />
        <button className="button button-primary" type="submit" disabled={loading}>{loading ? "Đang tra…" : "Tra cứu"}</button>
      </form>
      {error && <p className="field-error" role="alert">{error}</p>}
      {result && <div className="member-lookup-result" role="status">
        <strong>{result.code} · {formatNumber(result.points)} điểm</strong>
        <p>{result.activated.length
          ? offers.filter(({ code }) => result.activated.includes(code)).map(({ title }) => title).join(" · ")
          : "Chưa có phiếu được kích hoạt."}</p>
      </div>}
    </section>
  );
}
