"use client";

import { useLanguage } from "./language";
import { ChevronDown, CircleCheck, LogIn, ScanBarcode, UserRoundPlus } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { MarketRequestError, marketRequest, requestError } from "../lib/market-client";
import { BIRTHDAY_MONTH_LENGTHS, readMemberCode, type MemberProfile, type MemberProfileResponse } from "../lib/member-profile";
import { PassArt } from "./market-member";
import { MemberCardScanner } from "./member-card-scanner";
import "./market-profile.css";

type ProfilePageProps = {
  loading: boolean;
  accountId?: string;
  registered: boolean;
  syncAvailable: boolean;
  signIn: string;
  invitationCode: string;
  onSaved: () => void;
};

const birthdayDays = Array.from({ length: 31 }, (_, index) => index + 1);
const resumeKey = "anz.registration";
type Step = { page: "choice" | "scan" } | { page: "profile"; code?: string };

// Keep the scanned code out of the sign-in URL and browser history.
function rememberChoice(code?: string) {
  try {
    sessionStorage.setItem(resumeKey, JSON.stringify({ code, hash: location.hash, expires: Date.now() + 10 * 60_000 }));
  } catch { /* A browser without session storage can ask again on return. */ }
}

function initialStep({ accountId, registered }: ProfilePageProps): Step {
  if (accountId) {
    try {
      const resume = JSON.parse(sessionStorage.getItem(resumeKey) ?? "null");
      if (resume?.hash === location.hash && resume.expires > Date.now()) {
        if (!resume.code) return { page: "profile" };
        const code = readMemberCode(resume.code);
        if (code) return { page: "profile", code };
      }
    } catch { /* Ignore incomplete sign-in state. */ }
  }
  return { page: registered ? "profile" : "choice" };
}

export function MemberProfilePage(props: ProfilePageProps) {
  const { t } = useLanguage();
  return (
    <section className="page-section profile-page">
      {props.loading ? <p className="loading-panel" role="status">{t("Đang kiểm tra đăng nhập…")}</p> : <Registration {...props} />}
    </section>
  );
}

function Registration(props: ProfilePageProps) {
  const { t } = useLanguage();
  const { accountId, registered, signIn, invitationCode, syncAvailable } = props;
  const [step, setStep] = useState<Step>(() => initialStep(props));

  useEffect(() => {
    try { sessionStorage.removeItem(resumeKey); } catch { /* Storage is optional. */ }
  }, []);

  useEffect(() => { window.scrollTo(0, 0); }, [step]);

  const scan = () => setStep({ page: "scan" });
  const back = () => setStep({ page: registered ? "profile" : "choice" });
  if (step.page === "scan") {
    return <MemberCardScanner syncAvailable={syncAvailable} onCode={code => setStep({ page: "profile", code })} onBack={back} />;
  }
  if (step.page === "profile") {
    if (!accountId) return <ProfileSignIn signIn={signIn} code={step.code} invitationCode={invitationCode} onBack={step.code ? scan : back} />;
    return <ProfileEditor {...props} accountId={accountId} code={step.code} onScan={scan} onBack={step.code ? scan : back} />;
  }
  return (
    <>
      <div className="section-heading"><h1>{t("Đăng ký thành viên")}</h1></div>
      <section className="panel registration-entry" aria-labelledby="membership-question">
        <div className="member-paper registration-hero">
          <h2 id="membership-question">{t("Bạn đã là thành viên ANZ chưa?")}</h2>
          <PassArt />
        </div>
        <div className="registration-choices">
          <button type="button" className="registration-choice" onClick={scan}>
            <span className="feature-icon"><ScanBarcode size={25} aria-hidden="true" /></span>
            <span><strong>{t("Có, tôi đã là thành viên")}</strong><small>{t("Quét thẻ do cửa hàng cấp hoặc nhập mã thẻ.")}</small></span>
          </button>
          <button type="button" className="registration-choice" onClick={() => setStep({ page: "profile" })}>
            <span className="feature-icon"><UserRoundPlus size={23} aria-hidden="true" /></span>
            <span><strong>{t("Chưa, tôi muốn đăng ký")}</strong><small>{t("Tạo hồ sơ thành viên ANZ mới.")}</small></span>
          </button>
        </div>
      </section>
      <a className="text-button underlined registration-back" href="#the-le-tich-diem">{t("Xem thể lệ tích điểm")}</a>
    </>
  );
}

type SignInProps = Pick<ProfilePageProps, "signIn" | "invitationCode"> & { code?: string; onBack: () => void };

function ProfileSignIn({ signIn, invitationCode, code, onBack }: SignInProps) {
  const { t } = useLanguage();
  return (
    <>
      <div className="section-heading"><h1>{code ? t("Liên kết thẻ thành viên") : t("Đăng ký thành viên")}</h1></div>
      <div className="panel profile-entry">
        {code ? <>
          <p className="profile-saved"><CircleCheck size={18} aria-hidden="true" /> {t("Mã thẻ")} ···· {code.slice(-4)}</p>
          <p>{t("Đăng nhập bằng email đã đăng ký tại cửa hàng để xác minh thẻ và xem lại thông tin của bạn.")}</p>
        </> : <>
          <p>{t("Đăng nhập bằng ChatGPT để xác thực tài khoản. Sau đó, bạn có thể nhập họ tên, số điện thoại, email và sinh nhật.")}</p>
          {invitationCode && <p>{t("Mã giới thiệu")} <strong>{invitationCode}</strong> {t("sẽ được điền sẵn khi bạn đăng ký.")}</p>}
        </>}
        <a className="button button-primary" href={signIn} target="_top" onClick={() => rememberChoice(code)}>
          <LogIn size={18} /> {t("Tiếp tục bằng ChatGPT")}
        </a>
      </div>
      <button type="button" className="text-button underlined registration-back" onClick={onBack}>{t("Quay lại")}</button>
    </>
  );
}

function ProfileEditor({ accountId, signIn, invitationCode, code, onSaved, onBack, onScan }: SignInProps & {
  accountId: string; onSaved: () => void; onScan: () => void;
}) {
  const { t } = useLanguage();
  const [record, setRecord] = useState<MemberProfileResponse | null>(null);
  const [error, setError] = useState<{ message: string; expired: boolean } | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const request = new AbortController();
    const lookup = code ? { action: "lookup-profile", accountId, cardCode: code } : undefined;
    marketRequest<MemberProfileResponse>(lookup, lookup ? "" : "?profile=1", request.signal)
      .then(result => {
        if (result.accountId !== accountId) throw new Error("Phiên đã thay đổi. Hãy tải lại trang trước khi lưu.");
        if (!request.signal.aborted) setRecord(result);
      })
      .catch(cause => {
        if (!request.signal.aborted) setError({ message: requestError(cause), expired: cause instanceof MarketRequestError && cause.status === 401 });
      });
    return () => request.abort();
  }, [accountId, attempt, code]);

  if (error?.expired) return <ProfileSignIn signIn={signIn} code={code} invitationCode={invitationCode} onBack={onBack} />;

  return (
    <>
      <div className="section-heading">
        <div>
          <h1>{record?.registered ? t("Thông tin thành viên") : code ? t("Kiểm tra thông tin") : t("Đăng ký thành viên")}</h1>
          {record && <p>{record.pendingLink ? t("Đây là thông tin cửa hàng đã lưu. Bạn có thể sửa trước khi xác nhận.")
            : record.registered ? t("Cập nhật thông tin liên hệ và sinh nhật của bạn.") : t("Điền thông tin để hoàn tất hồ sơ thành viên ANZ.")}</p>}
        </div>
      </div>
      {record ? <ProfileForm record={record} signIn={signIn} invitationCode={invitationCode} onScan={onScan} onBack={onBack}
        onSaved={result => { setRecord(result); onSaved(); }} /> : error ? (
        <div className="panel profile-entry">
          <p role="alert">{t(error.message)}</p>
          <button type="button" className="button button-outline" onClick={() => { setError(null); setAttempt(value => value + 1); }}>{t("Thử lại")}</button>
          {code ? <button type="button" className="text-button underlined registration-back" onClick={onBack}>{t("Quét lại thẻ")}</button>
            : <a className="text-button underlined registration-back" href="#trang-chu">{t("Về trang chủ")}</a>}
        </div>
      ) : <p className="loading-panel" role="status">{t("Đang tải hồ sơ thành viên…")}</p>}
    </>
  );
}

function ProfileForm({ record, signIn, invitationCode, onSaved, onBack, onScan }: {
  record: MemberProfileResponse; signIn: string; invitationCode: string; onSaved: (result: MemberProfileResponse) => void;
  onBack: () => void; onScan: () => void;
}) {
  const { t } = useLanguage();
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<{ type: "saved" | "error" | "expired"; message: string } | null>(null);
  const { profile, registered, pendingLink, linked } = record;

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
        action: "save-profile", accountId: record.accountId, linked, pendingLink, profile: { ...nextProfile, referralCode },
      });
      onSaved(saved);
      const message = pendingLink ? t("Đã liên kết thẻ và lưu thông tin thành viên.")
        : registered ? t("Đã lưu thay đổi.") : t("Đã hoàn tất đăng ký thành viên.");
      setNotice({ type: "saved", message: saved.referralPoints ? t("@ Người giới thiệu đã nhận @ điểm.", message, saved.referralPoints) : message });
    } catch (error) {
      const expired = error instanceof MarketRequestError && error.status === 401;
      setNotice({ type: expired ? "expired" : "error", message: requestError(error) });
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className="panel profile-form" onSubmit={submit} onChange={() => setNotice(null)}>
      {pendingLink && <div className="profile-link-card">
        <span><ScanBarcode size={19} aria-hidden="true" /> {t("Mã thẻ")} ···· {pendingLink.cardCode.slice(-4)}</span>
        <button type="button" className="text-button underlined" disabled={saving} onClick={onScan}>{t("Quét lại thẻ")}</button>
      </div>}
      {registered && (linked
        ? <p className="profile-saved"><CircleCheck size={18} aria-hidden="true" /> {t("Đã liên kết thẻ cửa hàng")}</p>
        : <button type="button" className="button button-outline" disabled={saving} onClick={onScan}>
            <ScanBarcode size={18} aria-hidden="true" /> {t("Liên kết thẻ cửa hàng")}
          </button>)}
      <fieldset className="form-grid profile-fields" disabled={saving}>
        <label className="full-field">{t("Họ và tên")} <span>{t("(bắt buộc)")}</span>
          <input name="name" autoComplete="name" defaultValue={profile.name} maxLength={100} required />
        </label>
        <label>{t("Số điện thoại")} <span>{t("(không bắt buộc)")}</span>
          <input type="tel" name="phone" autoComplete="tel" defaultValue={profile.phone} maxLength={32} placeholder="+36 …" />
        </label>
        <label>{t("Email liên hệ")} <span>{t("(bắt buộc)")}</span>
          <input type="email" name="email" autoComplete="email" autoCapitalize="none" spellCheck={false} defaultValue={profile.email} maxLength={254} required />
        </label>
        {!registered && !pendingLink && <label className="full-field">{t("Mã giới thiệu của bạn bè")} <span>{t("(không bắt buộc)")}</span>
          <input name="referralCode" defaultValue={invitationCode} autoComplete="off" autoCapitalize="characters" spellCheck={false}
            maxLength={32} placeholder={t("Nhập mã giới thiệu")} />
        </label>}
        <fieldset className="profile-birthday full-field" aria-describedby="profile-birthday-help">
          <legend>{t("Sinh nhật")} <span>{t("(không bắt buộc)")}</span></legend>
          <p id="profile-birthday-help" className="muted">{t("Chỉ cần chọn ngày và tháng.")}</p>
          <div className="profile-birthday-selects">
            <label>{t("Ngày")}
              <span className="profile-select">
                <select name="birthdayDay" defaultValue={profile.birthdayDay ?? ""}>
                  <option value="">{t("Chọn ngày")}</option>
                  {birthdayDays.map((day) => <option key={day} value={day}>{day}</option>)}
                </select>
                <ChevronDown size={16} aria-hidden="true" />
              </span>
            </label>
            <label>{t("Tháng")}
              <span className="profile-select">
                <select name="birthdayMonth" defaultValue={profile.birthdayMonth ?? ""}>
                  <option value="">{t("Chọn tháng")}</option>
                  {BIRTHDAY_MONTH_LENGTHS.map((_, index) => <option key={index + 1} value={index + 1}>{t("Tháng")} {index + 1}</option>)}
                </select>
                <ChevronDown size={16} aria-hidden="true" />
              </span>
            </label>
          </div>
        </fieldset>
      </fieldset>
      {(pendingLink || linked) && <p className="profile-data-note">{t("Thay đổi của bạn sẽ được lưu trên web và cập nhật vào hồ sơ tại cửa hàng.")}</p>}
      <p className="profile-data-note muted">{t("Tên hiển thị trên hồ sơ và thẻ ANZ. Email và số điện thoại dùng để liên hệ khi cần hỗ trợ hồ sơ.")} <a className="underlined" href="/#the-le-tich-diem" target="_blank" rel="noopener">{t("Dữ liệu thành viên và quyền riêng tư")}</a></p>
      {notice?.type === "saved" && <p className="profile-saved" role="status"><CircleCheck size={18} aria-hidden="true" /> {t(notice.message)}</p>}
      {(registered || pendingLink) && invitationCode && !notice && <p className="muted">{t("Bạn đã là thành viên. Mã giới thiệu chỉ áp dụng khi đăng ký lần đầu.")}</p>}
      {registered && <a className="text-button underlined" href="#tich-diem">{t("Xem mã giới thiệu của tôi")}</a>}
      {notice && notice.type !== "saved" && <p className="field-error" role="alert">{t(notice.message)}</p>}
      {notice?.type === "expired" && <a className="button button-outline" href={signIn} target="_top"
        onClick={() => rememberChoice(pendingLink?.cardCode)}>{t("Đăng nhập lại")}</a>}
      <button className="button button-primary profile-submit" type="submit" disabled={saving}>{saving ? t("Đang lưu…")
        : pendingLink ? t("Xác nhận và liên kết thẻ") : registered ? t("Lưu thay đổi") : t("Hoàn tất đăng ký")}</button>
      {!registered && !pendingLink && <button className="text-button underlined registration-back" type="button" disabled={saving} onClick={onBack}>{t("Quay lại")}</button>}
    </form>
  );
}
