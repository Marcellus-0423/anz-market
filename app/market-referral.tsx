"use client";

import { Copy, LogIn, Share2, UserRoundPlus } from "lucide-react";
import { useState } from "react";
import { REFERRAL_POINTS } from "../lib/market";

export function ReferralInvite({ code, loading, signIn }: { code?: string; loading: boolean; signIn: string }) {
  const [notice, setNotice] = useState("");
  const [manualCopy, setManualCopy] = useState("");

  async function copy(value: string, confirmation: string) {
    try {
      await navigator.clipboard.writeText(value);
      setManualCopy("");
      setNotice(confirmation);
    } catch {
      setManualCopy(value);
      setNotice("Chọn và sao chép nội dung bên dưới để gửi cho bạn bè.");
    }
  }

  async function share() {
    if (!code) return;
    setNotice("");
    setManualCopy("");
    const text = `Mời bạn đăng ký thành viên ANZ MARKET bằng mã ${code}.`;
    const url = new URL("/#dang-ky/" + code, window.location.origin).href;
    if (navigator.share) {
      try {
        await navigator.share({ title: "ANZ MARKET", text, url });
        return;
      } catch (error) {
        if (error instanceof Error && error.name === "AbortError") return;
      }
    }
    await copy(text + "\n" + url, "Đã sao chép lời mời và liên kết đăng ký. Bạn có thể dán vào tin nhắn.");
  }

  return (
    <article className="panel referral-invite" aria-labelledby="referral-title">
      <h2 id="referral-title"><UserRoundPlus size={21} aria-hidden="true" /> Giới thiệu nhận điểm</h2>
      <p>Bạn nhận <strong>{REFERRAL_POINTS} điểm</strong> khi một người bạn dùng mã của bạn để đăng ký thành viên trên web ANZ MARKET.</p>
      {loading ? <p role="status">Đang tải mã giới thiệu…</p> : code ? (
        <>
          <div className="referral-code"><span>Mã giới thiệu của bạn</span><strong>{code}</strong></div>
          <div className="referral-actions">
            <button type="button" className="button button-primary" onClick={share}><Share2 size={17} aria-hidden="true" /> Gửi cho bạn bè</button>
            <button type="button" className="button button-outline" onClick={() => copy(code, "Đã sao chép mã giới thiệu.")}><Copy size={17} aria-hidden="true" /> Sao chép mã</button>
          </div>
          {notice && <p role="status">{notice}</p>}
          {manualCopy && <textarea aria-label="Nội dung để sao chép" readOnly value={manualCopy} rows={3} onFocus={(event) => event.currentTarget.select()} />}
        </>
      ) : <a className="button button-primary" href={signIn} target="_top"><LogIn size={17} aria-hidden="true" /> Đăng nhập để lấy mã</a>}
    </article>
  );
}
