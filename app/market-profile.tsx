"use client";

import { ChevronDown, CircleCheck, LogIn } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { MarketRequestError, marketRequest, requestError } from "../lib/market-client";
import { BIRTHDAY_MONTH_LENGTHS, type MemberProfile, type MemberProfileResponse } from "../lib/member-profile";

type ProfilePageProps = {
  loading: boolean;
  signedIn: boolean;
  demo: boolean;
  signIn: string;
  invitationCode: string;
  onSaved: () => void;
};

const birthdayDays = Array.from({ length: 31 }, (_, index) => index + 1);

export function MemberProfilePage({ loading, signedIn, demo, signIn, invitationCode, onSaved }: ProfilePageProps) {
  return (
    <section className="page-section profile-page">
      {loading ? <p className="loading-panel" role="status">Đang kiểm tra đăng nhập…</p> : signedIn ? (
        <ProfileEditor demo={demo} signIn={signIn} invitationCode={invitationCode} onSaved={onSaved} />
      ) : <ProfileSignIn signIn={signIn} invitationCode={invitationCode} />}
    </section>
  );
}

function ProfileSignIn({ signIn, invitationCode }: Pick<ProfilePageProps, "signIn" | "invitationCode">) {
  return (
    <>
      <div className="section-heading"><h1>Đăng ký thành viên</h1></div>
      <div className="panel profile-entry">
        <p>Đăng nhập bằng ChatGPT để xác thực tài khoản. Sau đó, bạn có thể nhập họ tên, số điện thoại, email và sinh nhật.</p>
        {invitationCode && <p>Mã giới thiệu <strong>{invitationCode}</strong> sẽ được điền sẵn khi bạn đăng ký.</p>}
        <a className="button button-primary" href={signIn} target="_top"><LogIn size={18} /> Tiếp tục bằng ChatGPT</a>
        <a className="text-button underlined" href="#the-le-tich-diem">Xem thể lệ tích điểm</a>
      </div>
    </>
  );
}

function ProfileEditor({ demo, signIn, invitationCode, onSaved }: Pick<ProfilePageProps, "demo" | "signIn" | "invitationCode" | "onSaved">) {
  const [record, setRecord] = useState<MemberProfileResponse | null>(null);
  const [error, setError] = useState<{ message: string; expired: boolean } | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const request = new AbortController();
    marketRequest<MemberProfileResponse>(undefined, "?profile=1", request.signal)
      .then((result) => { if (!request.signal.aborted) setRecord(result); })
      .catch((cause) => {
        if (!request.signal.aborted) setError({ message: requestError(cause), expired: cause instanceof MarketRequestError && cause.status === 401 });
      });
    return () => request.abort();
  }, [attempt]);

  if (error?.expired) return <ProfileSignIn signIn={signIn} invitationCode={invitationCode} />;

  return (
    <>
      <div className="section-heading">
        <div>
          <h1>{record?.registered ? "Thông tin thành viên" : "Đăng ký thành viên"}</h1>
          {record && <p>{record.registered ? "Cập nhật thông tin liên hệ và sinh nhật của bạn." : "Điền thông tin để hoàn tất hồ sơ thành viên ANZ."}</p>}
        </div>
      </div>
      {demo && <p className="profile-demo">Bản trải nghiệm. Hãy dùng thông tin mẫu khi điền hồ sơ.</p>}
      {record ? <ProfileForm record={record} demo={demo} signIn={signIn} invitationCode={invitationCode} onSaved={(result) => { setRecord(result); onSaved(); }} /> : error ? (
        <div className="panel profile-entry">
          <p role="alert">{error.message}</p>
          <button type="button" className="button button-outline" onClick={() => { setError(null); setAttempt((value) => value + 1); }}>Thử lại</button>
        </div>
      ) : <p className="loading-panel" role="status">Đang tải hồ sơ thành viên…</p>}
    </>
  );
}

function ProfileForm({ record, demo, signIn, invitationCode, onSaved }: {
  record: MemberProfileResponse; demo: boolean; signIn: string; invitationCode: string; onSaved: (result: MemberProfileResponse) => void;
}) {
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<{ type: "saved" | "error" | "expired"; message: string } | null>(null);
  const { profile, registered } = record;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    const data = new FormData(event.currentTarget);
    const referralCode = String(data.get("referralCode") ?? "").trim();
    const nextProfile: MemberProfile = {
      name: String(data.get("name") ?? ""),
      phone: String(data.get("phone") ?? ""),
      email: String(data.get("email") ?? ""),
      birthdayDay: Number(data.get("birthdayDay")) || null,
      birthdayMonth: Number(data.get("birthdayMonth")) || null,
    };

    setSaving(true);
    setNotice(null);
    try {
      const saved = await marketRequest<MemberProfileResponse>({
        action: "save-profile", accountId: record.accountId, demo: record.demo, profile: { ...nextProfile, referralCode },
      });
      onSaved(saved);
      const message = registered ? "Đã lưu thay đổi." : "Đã hoàn tất đăng ký thành viên.";
      setNotice({ type: "saved", message: saved.referralPoints ? `${message} Người giới thiệu đã nhận ${saved.referralPoints} điểm.` : message });
    } catch (error) {
      const expired = error instanceof MarketRequestError && error.status === 401;
      setNotice({ type: expired ? "expired" : "error", message: requestError(error) });
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className="panel profile-form" onSubmit={submit} onChange={() => setNotice(null)}>
      <fieldset className="form-grid profile-fields" disabled={saving}>
        <label className="full-field">Họ và tên <span>(bắt buộc)</span>
          <input name="name" autoComplete={demo ? "off" : "name"} defaultValue={profile.name} maxLength={100} required />
        </label>
        <label>Số điện thoại <span>(không bắt buộc)</span>
          <input type="tel" name="phone" autoComplete={demo ? "off" : "tel"} defaultValue={profile.phone} maxLength={32} placeholder="+36 …" />
        </label>
        <label>Email liên hệ <span>(bắt buộc)</span>
          <input type="email" name="email" autoComplete={demo ? "off" : "email"} autoCapitalize="none" spellCheck={false} defaultValue={profile.email} maxLength={254} required />
        </label>
        {!registered && <label className="full-field">Mã giới thiệu của bạn bè <span>(không bắt buộc)</span>
          <input name="referralCode" defaultValue={invitationCode} autoComplete="off" autoCapitalize="characters" spellCheck={false}
            maxLength={32} placeholder="ANZ-1234ABCD" />
        </label>}
        <fieldset className="profile-birthday full-field" aria-describedby="profile-birthday-help">
          <legend>Sinh nhật <span>(không bắt buộc)</span></legend>
          <p id="profile-birthday-help" className="muted">Chỉ cần chọn ngày và tháng.</p>
          <div className="profile-birthday-selects">
            <label>Ngày
              <span className="profile-select">
                <select name="birthdayDay" defaultValue={profile.birthdayDay ?? ""}>
                  <option value="">Chọn ngày</option>
                  {birthdayDays.map((day) => <option key={day} value={day}>{day}</option>)}
                </select>
                <ChevronDown size={16} aria-hidden="true" />
              </span>
            </label>
            <label>Tháng
              <span className="profile-select">
                <select name="birthdayMonth" defaultValue={profile.birthdayMonth ?? ""}>
                  <option value="">Chọn tháng</option>
                  {BIRTHDAY_MONTH_LENGTHS.map((_, index) => <option key={index + 1} value={index + 1}>Tháng {index + 1}</option>)}
                </select>
                <ChevronDown size={16} aria-hidden="true" />
              </span>
            </label>
          </div>
        </fieldset>
      </fieldset>
      <p className="profile-data-note muted">Tên hiển thị trên hồ sơ và thẻ ANZ. Email và số điện thoại dùng để liên hệ khi cần hỗ trợ hồ sơ. <a className="underlined" href="/#the-le-tich-diem" target="_blank" rel="noopener">Dữ liệu thành viên và quyền riêng tư</a></p>
      {notice?.type === "saved" && <p className="profile-saved" role="status"><CircleCheck size={18} aria-hidden="true" /> {notice.message}</p>}
      {registered && invitationCode && !notice && <p className="muted">Bạn đã là thành viên. Mã giới thiệu chỉ áp dụng khi đăng ký lần đầu.</p>}
      {registered && <a className="text-button underlined" href="#tich-diem">Xem mã giới thiệu của tôi</a>}
      {notice && notice.type !== "saved" && <p className="field-error" role="alert">{notice.message}</p>}
      {notice?.type === "expired" && <a className="button button-outline" href={signIn} target="_top">Đăng nhập lại</a>}
      <button className="button button-primary profile-submit" type="submit" disabled={saving}>{saving ? "Đang lưu…" : registered ? "Lưu thay đổi" : "Hoàn tất đăng ký"}</button>
    </form>
  );
}
