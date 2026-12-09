"use client";

import { useRef, useState, type FormEvent } from "react";
import { BUCKME_FIRST_MONTH, BUCKME_MAX_AMOUNT, type BuckMeExpense, type BuckMeGoal } from "../lib/buckme";
import { formatMoney } from "../lib/market";
import { MarketRequestError, marketRequest, requestError } from "../lib/market-client";
import { Dialog } from "./market-ui";

export type BuckMeForm =
  | { kind: "budget"; month: string; amount: number | null }
  | { kind: "expense"; id: string; date: string; expense?: BuckMeExpense }
  | { kind: "goal"; id: string; goal?: BuckMeGoal }
  | { kind: "savings"; goal: BuckMeGoal };

function AmountInput({ name = "amount", label, value, min = 1, max = BUCKME_MAX_AMOUNT }: {
  name?: string; label: string; value?: number; min?: number; max?: number;
}) {
  return (
    <label>{label}
      <input type="number" name={name} inputMode="numeric" min={min} max={max} step={1} required defaultValue={value} />
    </label>
  );
}

export function BuckMeEditor({ editor, today, accountId, demo, onClose, onConflict, onSaved }: {
  editor: BuckMeForm; today: string; accountId: string; demo: boolean;
  onClose: () => void; onConflict: () => void; onSaved: (message: string, month?: string) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [conflicted, setConflicted] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const saving = useRef(false);

  const removable = editor.kind === "expense" ? editor.expense : editor.kind === "goal" ? editor.goal : undefined;
  const title = {
    budget: "Ngân sách tháng",
    expense: removable ? "Sửa khoản chi" : "Ghi khoản chi",
    goal: removable ? "Sửa mục tiêu" : "Tạo mục tiêu",
    savings: "Ghi tích lũy",
  }[editor.kind];

  async function save(change: Record<string, unknown>, message: string, month?: string) {
    if (saving.current || conflicted) return;
    saving.current = true;
    setBusy(true);
    setError("");
    try {
      await marketRequest({ ...change, accountId, demo });
      onSaved(message, month);
    } catch (error) {
      setError(requestError(error));
      if (error instanceof MarketRequestError && (error.status === 401 || error.status === 409)) {
        setConflicted(true);
        onConflict();
      }
    } finally {
      saving.current = false;
      setBusy(false);
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const amount = Number(fields.get("amount"));
    const name = String(fields.get("name") ?? "");

    switch (editor.kind) {
      case "budget":
        void save({ action: "buckme-budget", month: editor.month, amount }, "Đã lưu ngân sách.");
        break;
      case "expense": {
        const date = String(fields.get("date"));
        void save({ action: "buckme-save-expense", id: editor.id, revision: editor.expense?.revision, name, amount, date }, "Đã lưu khoản chi.", date.slice(0, 7));
        break;
      }
      case "goal":
        void save({
          action: "buckme-save-goal", id: editor.id, revision: editor.goal?.revision, name,
          target: Number(fields.get("target")), saved: Number(fields.get("saved")), targetDate: fields.get("targetDate") || null,
        }, "Đã lưu mục tiêu.");
        break;
      case "savings":
        void save({ action: "buckme-add-savings", id: editor.goal.id, revision: editor.goal.revision, amount }, "Đã ghi tích lũy.");
        break;
    }
  }

  function remove() {
    if (!removable) return;
    const expense = editor.kind === "expense";
    void save({ action: expense ? "buckme-delete-expense" : "buckme-delete-goal", id: removable.id, revision: removable.revision },
      expense ? "Đã xóa khoản chi." : "Đã xóa mục tiêu.");
  }

  return (
    <Dialog title={confirmDelete ? (editor.kind === "expense" ? "Xóa khoản chi" : "Xóa mục tiêu") : title} onDismiss={() => { if (!saving.current) onClose(); }}>
      <div className="buckme-editor">
        {confirmDelete && removable ? (
          <>
            <p>Bạn muốn xóa <strong>{removable.name}</strong> khỏi BuckMe?</p>
            <div className="buckme-editor-actions">
              <button type="button" className="button button-outline" disabled={busy} onClick={() => setConfirmDelete(false)}>Quay lại</button>
              <button type="button" className="button buckme-delete" disabled={busy || conflicted} onClick={remove}>{busy ? "Đang xóa…" : "Xác nhận xóa"}</button>
            </div>
          </>
        ) : (
          <form onSubmit={submit}>
            <fieldset className="form-grid buckme-fields" disabled={busy || conflicted}>
              {editor.kind === "budget" && (
                <div className="full-field"><AmountInput label="Ngân sách (Ft)" value={editor.amount ?? undefined} /></div>
              )}
              {editor.kind === "expense" && (
                <>
                  <label className="full-field">Tên khoản chi<input name="name" maxLength={80} required placeholder="Ví dụ: Đi chợ" defaultValue={editor.expense?.name} /></label>
                  <AmountInput label="Số tiền (Ft)" value={editor.expense?.amount} />
                  <label>Ngày chi<input type="date" name="date" min={`${BUCKME_FIRST_MONTH}-01`} max={today} defaultValue={editor.date} required /></label>
                </>
              )}
              {editor.kind === "goal" && (
                <>
                  <label className="full-field">Tên mục tiêu<input name="name" maxLength={80} required placeholder="Ví dụ: Quỹ dự phòng" defaultValue={editor.goal?.name} /></label>
                  <AmountInput name="target" label="Mục tiêu (Ft)" value={editor.goal?.target} />
                  <AmountInput name="saved" label="Đã để dành (Ft)" value={editor.goal?.saved ?? 0} min={0} />
                  <label className="full-field">Ngày mục tiêu <span>Không bắt buộc</span><input type="date" name="targetDate" max="9999-12-31" defaultValue={editor.goal?.targetDate ?? ""} /></label>
                </>
              )}
              {editor.kind === "savings" && (
                <>
                  <div className="buckme-editor-goal full-field"><strong>{editor.goal.name}</strong><span>Đã để dành {formatMoney(editor.goal.saved)}</span></div>
                  <div className="full-field"><AmountInput label="Số tiền bạn đã để dành thêm (Ft)" max={BUCKME_MAX_AMOUNT - editor.goal.saved} /></div>
                </>
              )}
            </fieldset>
            <div className="buckme-editor-actions">
              {removable && <button type="button" className="button buckme-delete" disabled={busy || conflicted} onClick={() => { setError(""); setConfirmDelete(true); }}>Xóa</button>}
              {editor.kind === "budget" && editor.amount !== null && <button type="button" className="button button-outline" disabled={busy || conflicted}
                onClick={() => void save({ action: "buckme-budget", month: editor.month, amount: null }, "Đã bỏ ngân sách.")}>Bỏ ngân sách</button>}
              <button className="button button-primary" type="submit" disabled={busy || conflicted}>{busy ? "Đang lưu…" : editor.kind === "savings" ? "Ghi tích lũy" : "Lưu"}</button>
            </div>
          </form>
        )}
        {error && <p className="field-error" role="alert">{error}</p>}
      </div>
    </Dialog>
  );
}
