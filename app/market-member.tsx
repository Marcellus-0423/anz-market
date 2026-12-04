"use client";

import { CreditCard, Printer, QrCode, ReceiptText, Star, Ticket } from "lucide-react";
import { QRCodeCanvas } from "qrcode.react";
import { useEffect, useState, type FormEvent } from "react";
import { formatDate, formatMoney, formatNumber, MEMBER_CODE_PATTERN, offers, type CustomerOrder, type MarketSnapshot } from "../lib/market";
import { marketRequest, requestError } from "../lib/market-client";
import { PointsProgress, Totals } from "./market-ui";

export function MemberOverview({ snapshot, onCard }: { snapshot: MarketSnapshot; onCard: () => void }) {
  const sample = snapshot.demo && !snapshot.member;
  return (
    <section className="member-overview" aria-label="Thẻ thành viên ANZ">
      <div className="member-overview-header">
        <h2><CreditCard size={19} /> Thẻ thành viên</h2>
        <button type="button" className="button button-accent" onClick={onCard}><QrCode size={18} /> Mở thẻ</button>
      </div>
      <div className="member-overview-balance">
        <div><strong>{formatNumber(snapshot.points)}</strong> <span>{sample ? "điểm mẫu" : "điểm"}</span></div>
        <PointsProgress points={snapshot.points} compact />
      </div>
    </section>
  );
}

export function MemberSheet({ snapshot, signIn, onClose }: { snapshot: MarketSnapshot; signIn: string; onClose: () => void }) {
  const [card, setCard] = useState<{ code: string; qr: string } | null>(null);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const signedIn = !!snapshot.member;

  useEffect(() => {
    if (!signedIn) return;
    const controller = new AbortController();
    marketRequest<{ code: string }>({ action: "member-card" }, "", controller.signal)
      .then(({ code }) => {
        if (!controller.signal.aborted) setCard({ code, qr: window.location.origin + "/#quan-ly/" + code });
      })
      .catch((cause) => { if (!controller.signal.aborted) setError(requestError(cause)); });
    return () => controller.abort();
  }, [signedIn, attempt]);

  return (
    <div className="member-sheet-content">
      <div className="member-sheet-balance">
        <span className="feature-icon"><Star size={21} /></span>
        <div><span>{signedIn ? snapshot.member?.name : "Thành viên ANZ MARKET"}</span><strong>{formatNumber(snapshot.points)} {snapshot.demo && !signedIn ? "điểm mẫu" : "điểm"}</strong></div>
      </div>
      {card ? (
        <div className="member-qr">
          <QRCodeCanvas value={card.qr} size={184} marginSize={4} level="M" title="Mã QR thẻ thành viên ANZ" />
          <code>{card.code}</code>
          <p>Đưa mã này cho nhân viên để tra cứu thẻ của bạn.</p>
        </div>
      ) : signedIn ? error ? (
        <div className="member-card-status"><p className="field-error" role="alert">{error}</p><button className="button button-outline" type="button" onClick={() => { setError(""); setAttempt((value) => value + 1); }}>Thử lại</button></div>
      ) : <p className="member-card-status muted" role="status">Đang mở mã thành viên…</p> : (
        <div className="member-card-status"><p>Đăng nhập để mở mã thành viên và xem điểm tích lũy của bạn.</p><a className="button button-primary" href={signIn} target="_top">Đăng nhập bằng ChatGPT</a></div>
      )}
      <div className="member-sheet-links">
        <a className="button button-outline" href="#tich-diem" onClick={onClose}><Star size={17} /> Tích điểm</a>
        <a className="button button-outline" href="#uu-dai" onClick={onClose}><Ticket size={17} /> Phiếu ưu đãi</a>
        <a className="button button-outline" href="#don-hang" onClick={onClose}><ReceiptText size={17} /> Đơn hàng</a>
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
    const code = input.trim().toUpperCase();
    setResult(null);
    if (!MEMBER_CODE_PATTERN.test(code)) {
      setError("Nhập mã thẻ theo dạng ANZ-XXXX-XXXX-XXXX.");
      return;
    }
    setError("");
    setLoading(true);
    setRequest({ code });
  }

  return (
    <section className="panel member-lookup">
      <h2>Tra cứu thẻ thành viên</h2>
      <form className="coupon-field" onSubmit={submit}>
        <input aria-label="Mã thẻ thành viên" value={input} onChange={(event) => setInput(event.target.value)} placeholder="ANZ-XXXX-XXXX-XXXX" maxLength={24} autoCapitalize="characters" />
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
