"use client";

import { useLanguage } from "./language";
import {
  BookOpen, Check, ChevronDown, Coins, CreditCard, FileText, History, LockKeyhole, LogIn,
  Barcode, PackageCheck, ReceiptText, ShoppingBag, Star, Ticket, UserRoundPlus,
} from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "../components/ui/tabs";
import {
  nextPointReward, pointRewards,
  POINTS_SPEND, type MarketSnapshot, type Offer,
} from "../lib/market";
import { ReferralInvite } from "./market-referral";

type PassProps = {
  points?: number;
  loading: boolean;
  loadError: string;
  signIn: string;
  onMember: () => void;
};

function RewardMilestones({ points }: { points?: number }) {
  const { t, formatNumber } = useLanguage();
  const maximum = pointRewards[pointRewards.length - 1].pointsCost;
  const value = Math.max(0, Math.min(points ?? 0, maximum));
  const next = nextPointReward(points ?? 0);

  return (
    <section className="rewards-progress" aria-labelledby="rewards-progress-title">
      <div className="rewards-progress-heading">
        <h3 id="rewards-progress-title">{t("Mốc đổi điểm")}</h3>
        {points !== undefined && <span className="rewards-current-key">{t("Hiện tại")}</span>}
      </div>
      <div className="rewards-scale">
        {points === undefined ? <span className="rewards-rail" aria-hidden="true" /> : (
          <>
            <progress className="rewards-rail" value={value} max={maximum} aria-label={t("Tiến độ đổi điểm")}
              aria-valuetext={t("@ điểm, mốc cao nhất @ điểm", formatNumber(points), formatNumber(maximum))}
              aria-describedby="rewards-progress-summary" />
            <span className="rewards-cursor" aria-hidden="true" style={{ left: `${100 * value / maximum}%` }} />
          </>
        )}
        <span className="rewards-origin" aria-hidden="true">0</span>
        <ol className="rewards-stops" aria-label={t("Các mốc giảm giá")}>
          {pointRewards.map((reward, index) => {
            const reached = points !== undefined && points >= reward.pointsCost;
            const upcoming = points !== undefined && !reached && reward.code === next.code;
            const interval = reward.pointsCost - (pointRewards[index - 1]?.pointsCost ?? 0);
            return (
              <li key={reward.code} style={{ flexGrow: interval }} data-reached={reached || undefined} data-next={upcoming || undefined}>
                <span className="rewards-stop-dot" aria-hidden="true">{reached && <Check size={12} strokeWidth={3} />}</span>
                <span className="rewards-stop-label">
                  <strong>{formatNumber(reward.pointsCost)}<span className="visually-hidden"> {t("điểm")}</span></strong>
                  <span>{t("Giảm")} {reward.percent}%</span>
                  {reached && <span className="visually-hidden">{t("Đã đạt")}</span>}
                  {upcoming && <span className="visually-hidden">{t("Mốc tiếp theo")}</span>}
                </span>
              </li>
            );
          })}
        </ol>
      </div>
      <p id="rewards-progress-summary">{points === undefined ? t("Đăng nhập để xem tiến độ của bạn.")
        : points < next.pointsCost
          ? <>{t("Còn")} <strong>{formatNumber(next.pointsCost - points)} {t("điểm")}</strong> {t("để giảm")} <strong>{next.percent}%</strong> {t("tiền hàng.")}</>
          : <>{t("Bạn đã đủ điểm cho cả")} {pointRewards.length} {t("mức giảm.")}</>}</p>
    </section>
  );
}

function RewardsPass({ points, loading, loadError, signIn, onMember }: PassProps) {
  const { t, formatNumber, formatMoney } = useLanguage();
  return (
    <article className="rewards-pass" aria-labelledby="rewards-pass-title">
      <div className="rewards-pass-face">
        <div className="rewards-pass-copy">
          <h2 id="rewards-pass-title"><CreditCard size={18} aria-hidden="true" />
            {points !== undefined ? t("Điểm trên web") : t("Thẻ thành viên ANZ")}
          </h2>
          {loading || loadError ? (
            <p className="rewards-pass-status" role="status">{loading ? t("Đang tải điểm…") : t("Chưa tải được số điểm.")}</p>
          ) : points !== undefined ? (
            <p className="rewards-balance"><strong>{formatNumber(points)}</strong> {t("điểm")}</p>
          ) : (
            <>
              <p className="rewards-earn-title">{t("Tích 1 điểm")}</p>
              <p className="rewards-earn-detail">{t("cho mỗi")} <strong>{formatMoney(POINTS_SPEND)}</strong> {t("tiền hàng sau giảm giá khi mua trên web.")}</p>
            </>
          )}
        </div>
        <span className="rewards-coin" aria-hidden="true"><Star strokeWidth={1.6} /></span>
      </div>
      {!loading && !loadError && (
        <>
          <RewardMilestones points={points} />
          <div className="rewards-pass-actions">
            {points !== undefined ? (
              <>
                <button type="button" className="button button-accent" aria-haspopup="dialog" onClick={onMember}>
                  <Barcode size={19} aria-hidden="true" /> {t("Mở mã thẻ")}
                </button>
                <a className="button rewards-secondary" href="#uu-dai"><Ticket size={18} aria-hidden="true" /> {t("Xem ưu đãi")}</a>
              </>
            ) : (
              <>
                <a className="button button-accent" href={signIn} target="_top"><LogIn size={18} aria-hidden="true" /> {t("Đăng nhập")}</a>
                <a className="button rewards-secondary" href="#dang-ky">{t("Đăng ký thành viên")}</a>
              </>
            )}
          </div>
        </>
      )}
    </article>
  );
}

function RewardOptions({ points, onRedeem }: { points?: number; onRedeem: (offer: Offer) => void }) {
  const { t, formatNumber } = useLanguage();
  return (
    <>
      <p className="rewards-explainer">{t("Mỗi đơn web dùng được một mức giảm.")}</p>
      <ul className="reward-options" aria-label={t("Các mức đổi điểm")}>
        {pointRewards.map((reward) => {
          const eligible = points !== undefined && points >= reward.pointsCost;
          return (
            <li className="reward-ticket" key={reward.code}>
              <div className="reward-discount"><span>{t("Giảm")}</span><strong>{reward.percent}%</strong></div>
              <div className="reward-cost">
                {points === undefined && <span>{t("Đổi bằng")}</span>}
                <strong>{formatNumber(reward.pointsCost)} {t("điểm")}</strong>
                {points !== undefined && (eligible
                  ? <span className="reward-available">{t("Đủ điểm")}</span>
                  : <span>{t("Thiếu")} {formatNumber(reward.pointsCost - points)} {t("điểm")}</span>)}
              </div>
              {eligible
                ? <button className="button reward-redeem" type="button" aria-label={t("Dùng điểm giảm @%, cần @ điểm", reward.percent, formatNumber(reward.pointsCost))} onClick={() => onRedeem(reward)}>{t("Dùng điểm")}</button>
                : points !== undefined && <LockKeyhole className="reward-lock" size={17} aria-hidden="true" />}
            </li>
          );
        })}
      </ul>
    </>
  );
}

function RewardsHistory({ orders, referralCredits }: Pick<MarketSnapshot, "orders" | "referralCredits">) {
  const { t, formatNumber, formatDate } = useLanguage();
  const transactions = orders.flatMap((order) => {
    const entries: { id: string; label: string; at: string; amount: number; href?: string }[] = [];
    const href = "#don-hang/" + order.id;
    const spent = order.quote.pointsRedeemed ?? 0;
    if (spent) {
      entries.push({ id: order.id, href, label: t("Đổi điểm"), at: order.createdAt, amount: -spent });
      if (order.status === "cancelled") entries.push({ id: order.id, href, label: t("Hoàn điểm"), at: order.updatedAt, amount: spent });
    }
    if (order.pointsEarned) entries.push({ id: order.id, href, label: t("Tích điểm"), at: order.updatedAt, amount: order.pointsEarned });
    return entries;
  }).concat(referralCredits.map((credit) => ({
    id: "referral-" + credit.id, label: t("Giới thiệu thành viên"), at: credit.createdAt, amount: credit.points,
  }))).sort((a, b) => b.at.localeCompare(a.at));

  return (
    <>
      {transactions.length > 0 ? (
        <ul className="rewards-history">
          {transactions.map(({ id, label, at, amount, href }) => {
            const Row = href ? "a" : "div";
            const Icon = !href ? UserRoundPlus : amount < 0 ? Ticket : ShoppingBag;
            return (
              <li key={id + t(label)}>
                <Row className="rewards-entry" href={href}>
                  <span className="rewards-entry-icon"><Icon size={18} aria-hidden="true" /></span>
                  <span className="rewards-entry-info"><strong>{t(label)}</strong>{href && <small>{id}</small>}<small>{formatDate(at)}</small></span>
                  <b className={amount < 0 ? "rewards-debit" : "rewards-credit"}>{amount > 0 ? "+" : "−"}{formatNumber(Math.abs(amount))} {t("điểm")}</b>
                </Row>
              </li>
            );
          })}
        </ul>
      ) : <p className="rewards-history-empty">{t("Chưa có giao dịch điểm. Điểm sẽ xuất hiện khi đơn hàng hoàn tất hoặc bạn giới thiệu thành viên thành công.")}</p>}
      <a className="text-button underlined rewards-orders" href="#don-hang"><ReceiptText size={17} aria-hidden="true" /> {t("Xem đơn hàng")}</a>
    </>
  );
}

function EarningGuide() {
  const { t, formatMoney } = useLanguage();
  return (
    <details className="rewards-guide">
      <summary><BookOpen size={19} aria-hidden="true" /> {t("Cách tích điểm")} <ChevronDown size={18} aria-hidden="true" /></summary>
      <div className="rewards-guide-body">
        <div>
          <Coins size={19} aria-hidden="true" />
          <div><h3>{t("Mỗi")} {formatMoney(POINTS_SPEND)} {t("được 1 điểm")}</h3>
            <p>{t("Điểm tính trên tiền hàng sau giảm giá, trước khi cộng phí giao hàng.")}</p></div>
        </div>
        <div>
          <PackageCheck size={19} aria-hidden="true" />
          <div><h3>{t("Cộng điểm khi đơn hoàn tất")}</h3>
            <a className="text-button underlined" href="#don-hang">{t("Theo dõi đơn hàng")}</a></div>
        </div>
      </div>
    </details>
  );
}

export function Rewards({ snapshot, loading, loadError, signIn, onMember, onRedeem }: Omit<PassProps, "points"> & {
  snapshot: MarketSnapshot;
  onRedeem: (offer: Offer) => void;
}) {
  const { t } = useLanguage();
  const points = snapshot.member && !loading && !loadError ? snapshot.points : undefined;
  const options = <RewardOptions points={points} onRedeem={onRedeem} />;

  return (
    <section className="page-section rewards-page" aria-labelledby="rewards-title">
      <header className="section-heading rewards-heading">
        <h1 id="rewards-title">{t("Tích điểm")}</h1>
        <a className="text-button rewards-terms" href="#the-le-tich-diem"><FileText size={17} aria-hidden="true" /> {t("Thể lệ")}</a>
      </header>
      <div className="rewards-layout">
        <RewardsPass points={points} loading={loading} loadError={loadError} signIn={signIn} onMember={onMember} />
        <div className="rewards-activity">
          {points === undefined ? (
            <><h2 className="rewards-section-title">{t("Đổi điểm giảm giá")}</h2>{options}</>
          ) : (
            <Tabs defaultValue="redeem">
              <TabsList className="rewards-tabs" aria-label={t("Sử dụng và theo dõi điểm")}>
                <TabsTrigger value="redeem"><Ticket size={18} aria-hidden="true" /> {t("Đổi điểm")}</TabsTrigger>
                <TabsTrigger value="history"><History size={18} aria-hidden="true" /> {t("Lịch sử điểm")}</TabsTrigger>
              </TabsList>
              <TabsContent value="redeem">{options}</TabsContent>
              <TabsContent value="history"><RewardsHistory orders={snapshot.orders} referralCredits={snapshot.referralCredits} /></TabsContent>
            </Tabs>
          )}
        </div>
        <div className="rewards-more">
          {!loadError && <ReferralInvite key={snapshot.member?.referralCode} code={snapshot.member?.referralCode} loading={loading} signIn={signIn} />}
          <EarningGuide />
        </div>
      </div>
    </section>
  );
}
