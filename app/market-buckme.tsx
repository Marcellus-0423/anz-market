"use client";

import { Banknote, LogIn, Pencil, PiggyBank, Plus, ReceiptText, Target, Wallet } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { BUCKME_FIRST_MONTH, BUCKME_MAX_AMOUNT, buckMeDate, moveBuckMeMonth, type BuckMeSnapshot } from "../lib/buckme";
import { formatDate, formatMoney } from "../lib/market";
import { marketRequest, requestError } from "../lib/market-client";
import { BuckMeEditor, type BuckMeForm } from "./market-buckme-editor";

type BuckMeAccount = { accountId: string; demo: boolean };

async function loadSnapshot(
  month: string, accountId: string, demo: boolean, signal: AbortSignal, before?: BuckMeSnapshot["nextBefore"],
) {
  const query = new URLSearchParams({ buckme: month });
  if (before) {
    query.set("before", before.spentAt);
    query.set("before-id", before.id);
  }
  const data = await marketRequest<BuckMeSnapshot>(undefined, "?" + query, signal);
  if (data.accountId !== accountId || data.demo !== demo) throw new Error("Phiên đã thay đổi. Hãy tải lại trang.");
  return data;
}

function monthLabel(month: string) {
  return `Tháng ${Number(month.slice(5))}/${month.slice(0, 4)}`;
}

export function BuckMePage({ accountId, demo, loading, loadError, signIn, onSaved }: {
  accountId?: string; demo: boolean; loading: boolean; loadError: string; signIn: string; onSaved: (message: string) => void;
}) {
  return (
    <section className="page-section buckme-page" aria-labelledby="buckme-title">
      <header className="buckme-heading">
        <span className="buckme-mark"><Wallet size={26} aria-hidden="true" /></span>
        <div>
          <h1 id="buckme-title">BuckMe</h1>
          <p>Sổ chi tiêu và tiết kiệm</p>
        </div>
      </header>
      {loading && <p className="loading-panel" role="status">Đang kiểm tra đăng nhập…</p>}
      {!loading && !loadError && (accountId ? (
        <BuckMeDashboard key={`${accountId}-${demo}`} accountId={accountId} demo={demo} onSaved={onSaved} />
      ) : (
        <div className="buckme-summary buckme-sign-in">
          <div>
            <h2>Chi tiêu và mục tiêu của bạn</h2>
            <p>Đăng nhập để xem chi tiêu ở ANZ MARKET, đặt ngân sách và theo dõi tiền đã để dành.</p>
          </div>
          <a className="button button-accent" href={signIn} target="_top"><LogIn size={18} aria-hidden="true" /> Đăng nhập</a>
        </div>
      ))}
    </section>
  );
}

function BuckMeDashboard({ accountId, demo, onSaved }: BuckMeAccount & { onSaved: (message: string) => void }) {
  const today = buckMeDate();
  const currentMonth = today.slice(0, 7);
  const [month, setMonth] = useState(currentMonth);
  const [result, setResult] = useState<{ month: string; data?: BuckMeSnapshot; error?: string }>();
  const [editor, setEditor] = useState<BuckMeForm | null>(null);
  const [morePending, setMorePending] = useState(false);
  const [moreError, setMoreError] = useState("");
  const request = useRef<AbortController | null>(null);

  const reload = useCallback(async () => {
    request.current?.abort();
    const controller = new AbortController();
    const { signal } = controller;
    request.current = controller;
    setMorePending(false);
    setMoreError("");
    try {
      const data = await loadSnapshot(month, accountId, demo, signal);
      if (!signal.aborted) setResult({ month, data });
    } catch (error) {
      if (!signal.aborted) setResult({ month, error: requestError(error) });
    } finally {
      if (!signal.aborted) request.current = null;
    }
  }, [month, accountId, demo]);

  useEffect(() => {
    void reload();
    const resume = () => { if (document.visibilityState === "visible") void reload(); };
    const restore = (event: PageTransitionEvent) => { if (event.persisted) void reload(); };
    document.addEventListener("visibilitychange", resume);
    window.addEventListener("pageshow", restore);
    return () => {
      request.current?.abort();
      document.removeEventListener("visibilitychange", resume);
      window.removeEventListener("pageshow", restore);
    };
  }, [reload]);

  const current = result?.month === month ? result : undefined;
  const data = current?.data;

  async function loadMore() {
    if (!data?.nextBefore || request.current) return;
    const controller = new AbortController();
    const { signal } = controller;
    request.current = controller;
    setMorePending(true);
    setMoreError("");
    try {
      const next = await loadSnapshot(month, accountId, demo, signal, data.nextBefore);
      if (!signal.aborted) {
        const shown = new Set(data.activity.map(({ id }) => id));
        setResult({ month, data: { ...next, activity: [...data.activity, ...next.activity.filter(({ id }) => !shown.has(id))] } });
      }
    } catch (error) {
      if (!signal.aborted) setMoreError(requestError(error));
    } finally {
      if (!signal.aborted) {
        request.current = null;
        setMorePending(false);
      }
    }
  }

  function changeMonth(delta: number) {
    setResult(undefined);
    setMonth(moveBuckMeMonth(month, delta));
  }

  const total = data ? data.orderTotal + data.expenseTotal : 0;
  const saved = data?.goals.reduce((sum, goal) => sum + goal.saved, 0) ?? 0;
  const remaining = data?.budget != null ? data.budget - total : null;

  return (
    <>
      <div className="buckme-period" role="group" aria-label="Chọn tháng chi tiêu">
        <button type="button" className="button button-outline" aria-label="Tháng trước" disabled={month <= BUCKME_FIRST_MONTH} onClick={() => changeMonth(-1)}>Trước</button>
        <span aria-live="polite">{monthLabel(month)}</span>
        <button type="button" className="button button-outline" aria-label="Tháng sau" disabled={month >= currentMonth} onClick={() => changeMonth(1)}>Sau</button>
      </div>
      {!current && <p className="loading-panel" role="status">Đang tải BuckMe…</p>}
      {current?.error && <div className="load-error" role="alert"><span>{current.error}</span><button type="button" className="text-button underlined" onClick={() => void reload()}>Thử lại</button></div>}
      {data && (
        <div className="buckme-dashboard">
          <section className="buckme-summary buckme-spending" aria-labelledby="buckme-spending-title">
            <div className="buckme-summary-title"><h2 id="buckme-spending-title">Chi tiêu trong tháng</h2><Wallet size={21} aria-hidden="true" /></div>
            <strong className="buckme-amount">{formatMoney(total)}</strong>
            {data.budget !== null && remaining !== null ? (
              <div className="buckme-budget">
                <dl>
                  <div><dt>Ngân sách</dt><dd>{formatMoney(data.budget)}</dd></div>
                  <div><dt>{remaining < 0 ? "Vượt ngân sách" : "Còn lại"}</dt><dd>{formatMoney(Math.abs(remaining))}</dd></div>
                </dl>
                <progress aria-label="Mức sử dụng ngân sách" max={data.budget} value={Math.min(total, data.budget)} />
              </div>
            ) : <p className="buckme-summary-detail">Bạn chưa đặt ngân sách tháng này.</p>}
            <div className="buckme-summary-actions">
              <button type="button" className="button button-accent" onClick={() => setEditor({ kind: "expense", id: crypto.randomUUID(), date: month === currentMonth ? today : `${month}-01` })}><Plus size={18} aria-hidden="true" /> Ghi khoản chi</button>
              <button type="button" className="button buckme-secondary" onClick={() => setEditor({ kind: "budget", month, amount: data.budget })}>{data.budget === null ? "Đặt ngân sách" : "Sửa ngân sách"}</button>
            </div>
          </section>
          <section className="buckme-summary buckme-savings" aria-labelledby="buckme-savings-title">
            <div className="buckme-summary-title"><h2 id="buckme-savings-title">Đã để dành</h2><PiggyBank size={23} aria-hidden="true" /></div>
            <strong className="buckme-amount">{formatMoney(saved)}</strong>
            <p className="buckme-summary-detail">{data.goals.length ? `${data.goals.filter((goal) => goal.saved >= goal.target).length}/${data.goals.length} mục tiêu đã đạt` : "Tạo mục tiêu để theo dõi tiền đã để dành."}</p>
            <div className="buckme-summary-actions">
              <button type="button" className="button button-primary" onClick={() => setEditor({ kind: "goal", id: crypto.randomUUID() })}><Plus size={18} aria-hidden="true" /> Tạo mục tiêu</button>
            </div>
          </section>
          <section className="buckme-panel buckme-goals" aria-labelledby="buckme-goals-title">
            <h2 id="buckme-goals-title">Mục tiêu tiết kiệm</h2>
            {!data.goals.length && <p className="buckme-empty">Chưa có mục tiêu.</p>}
            <ul className="buckme-goal-list">
              {data.goals.map((goal) => (
                <li className="buckme-goal" key={goal.id}>
                  <div className="buckme-goal-heading">
                    <span className="buckme-row-icon"><Target size={19} aria-hidden="true" /></span>
                    <div><h3>{goal.name}</h3>{goal.targetDate && <p>Hạn <time dateTime={goal.targetDate}>{formatDate(goal.targetDate)}</time></p>}</div>
                    <button className="icon-button" type="button" aria-label={`Sửa mục tiêu ${goal.name}`} onClick={() => setEditor({ kind: "goal", id: goal.id, goal })}><Pencil size={18} aria-hidden="true" /></button>
                  </div>
                  <p className="buckme-goal-funds"><strong>{formatMoney(goal.saved)}</strong><span> / {formatMoney(goal.target)}</span></p>
                  <progress aria-label={`Tiến độ mục tiêu ${goal.name}`} max={goal.target} value={Math.min(goal.saved, goal.target)} />
                  <div className="buckme-goal-actions">
                    <p>{goal.saved >= goal.target ? "Đã đạt mục tiêu" : <>Còn {formatMoney(goal.target - goal.saved)}</>}</p>
                    <button type="button" className="button button-outline" disabled={goal.saved >= BUCKME_MAX_AMOUNT} aria-label={`Ghi tích lũy cho ${goal.name}`} onClick={() => setEditor({ kind: "savings", goal })}><Plus size={16} aria-hidden="true" /> Ghi tích lũy</button>
                  </div>
                </li>
              ))}
            </ul>
          </section>
          <section className="buckme-panel buckme-history" aria-labelledby="buckme-history-title">
            <h2 id="buckme-history-title">Lịch sử chi tiêu</h2>
            <dl className="buckme-breakdown">
              <div><dt>{demo ? "Đơn thử ANZ" : "Đơn ANZ hoàn tất"}</dt><dd>{formatMoney(data.orderTotal)}</dd></div>
              <div><dt>Khoản tự ghi</dt><dd>{formatMoney(data.expenseTotal)}</dd></div>
            </dl>
            {!data.activity.length && <p className="buckme-empty">Chưa có khoản chi trong tháng này.</p>}
            <ul className="buckme-activity">
              {data.activity.map((item) => {
                const manual = item.kind === "expense";
                const Icon = manual ? Banknote : ReceiptText;
                return (
                  <li key={item.id}>
                    <span className="buckme-row-icon"><Icon size={18} aria-hidden="true" /></span>
                    <div className="buckme-activity-name">
                      <strong>{manual ? item.name : demo ? "Đơn thử ANZ" : "Đơn hàng ANZ"}</strong>
                      <p><time dateTime={item.spentAt}>{formatDate(item.spentAt)}</time>{!manual && <span> · {item.id}</span>}</p>
                    </div>
                    <strong className="buckme-activity-amount">{formatMoney(item.amount)}</strong>
                    {manual && <button className="icon-button" type="button" aria-label={`Sửa khoản chi ${item.name}`} onClick={() => setEditor({ kind: "expense", id: item.id, date: buckMeDate(new Date(item.spentAt)), expense: item })}><Pencil size={17} aria-hidden="true" /></button>}
                  </li>
                );
              })}
            </ul>
            {moreError && <p role="alert" className="field-error">{moreError}</p>}
            {data.nextBefore && <button type="button" className="button button-outline buckme-more" disabled={morePending} onClick={() => void loadMore()}>{morePending ? "Đang tải…" : "Xem thêm khoản chi"}</button>}
          </section>
        </div>
      )}
      {editor && <BuckMeEditor editor={editor} today={today} accountId={accountId} demo={demo} onClose={() => setEditor(null)} onConflict={reload}
        onSaved={(message, savedMonth) => {
          setEditor(null);
          onSaved(message);
          if (savedMonth && savedMonth !== month) {
            setResult(undefined);
            setMonth(savedMonth);
          } else void reload();
        }} />}
    </>
  );
}
