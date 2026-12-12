"use client";

import { Camera, CircleCheck, Info, ScanBarcode, X } from "lucide-react";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import { readMemberCode } from "../lib/member-profile";
import { useLanguage } from "./language";

function CameraPreview({ onRead, onClose }: {
  onRead: (value: string) => void; onClose: (error?: string) => void;
}) {
  const { t } = useLanguage();
  const video = useRef<HTMLVideoElement>(null);
  const [ready, setReady] = useState(false);
  const read = useEffectEvent(onRead);
  const close = useEffectEvent(onClose);

  useEffect(() => {
    const element = video.current!;
    let stopped = false;
    let stream: MediaStream | undefined;
    let timer: number | undefined;

    function stop() {
      stopped = true;
      window.clearTimeout(timer);
      stream?.getTracks().forEach(track => track.stop());
      element.srcObject = null;
    }
    function hide() {
      if (document.hidden) { stop(); close(); }
    }

    async function start() {
      try {
        const { BrowserMultiFormatReader, BarcodeFormat, DecodeHintType } = await import("@zxing/library");
        if (stopped) return;
        const reader = new BrowserMultiFormatReader(new Map([[DecodeHintType.POSSIBLE_FORMATS, [
          BarcodeFormat.CODE_128, BarcodeFormat.CODE_39, BarcodeFormat.EAN_13, BarcodeFormat.EAN_8,
          BarcodeFormat.ITF, BarcodeFormat.QR_CODE,
        ]]]));
        stream = await navigator.mediaDevices.getUserMedia({
          audio: false, video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 }, height: { ideal: 720 } },
        });
        if (stopped) { stop(); return; }
        element.srcObject = stream;
        await element.play();
        if (stopped) return;
        setReady(true);
        function scan() {
          if (stopped) return;
          let code: string | undefined;
          try { code = reader.decode(element).getText(); } catch { /* No readable barcode in this frame. */ }
          if (code) { stop(); read(code); }
          else timer = window.setTimeout(scan, 220);
        }
        scan();
      } catch {
        if (!stopped) {
          stop();
          close("Không mở được camera. Hãy cho phép dùng camera hoặc nhập mã thẻ bên dưới.");
        }
      }
    }

    void start();
    document.addEventListener("visibilitychange", hide);
    window.addEventListener("pagehide", stop);
    return () => {
      stop();
      document.removeEventListener("visibilitychange", hide);
      window.removeEventListener("pagehide", stop);
    };
  }, []);

  return (
    <div className="card-camera">
      <div className="card-camera-frame"><video ref={video} muted playsInline aria-label={t("Camera quét thẻ")} /></div>
      <p role="status">{ready ? t("Đặt mã vạch hoặc mã QR vào giữa khung.") : t("Đang mở camera…")}</p>
      <button type="button" className="button button-outline" onClick={() => onClose()}><X size={18} /> {t("Tắt camera")}</button>
    </div>
  );
}

export function MemberCardScanner({ syncAvailable, onCode, onBack }: {
  syncAvailable: boolean; onCode: (code: string) => void; onBack: () => void;
}) {
  const { t } = useLanguage();
  const [active, setActive] = useState(false);
  const [input, setInput] = useState("");
  const [error, setError] = useState("");
  const [readOnly, setReadOnly] = useState(false);

  function accept(value: string) {
    setActive(false);
    const code = readMemberCode(value);
    if (!code) {
      setError("Quét lại thẻ hoặc nhập mã in dưới mã vạch.");
      return;
    }
    setInput(code);
    setError("");
    if (syncAvailable) onCode(code);
    else setReadOnly(true);
  }

  return (
    <>
      <div className="section-heading"><h1>{t("Quét thẻ thành viên")}</h1></div>
      <section className="panel registration-scan">
        {!syncAvailable && <p className="registration-unavailable" role="status">
          <Info size={20} aria-hidden="true" />
          {t("Cửa hàng chưa bật đồng bộ thẻ. Bạn có thể kiểm tra mã thẻ và quay lại liên kết sau.")}
        </p>}
        {active ? <CameraPreview onRead={accept} onClose={message => {
          setActive(false); setError(message ?? "");
        }} /> : (
          <button type="button" className="button button-primary" onClick={() => {
            setReadOnly(false); setError(""); setActive(true);
          }}>
            <Camera size={20} aria-hidden="true" /> {t("Mở camera quét thẻ")}
          </button>
        )}
        {error && <p role="alert" className="field-error">{t(error)}</p>}
        <form className="registration-code" onSubmit={event => { event.preventDefault(); accept(input); }}>
          <label htmlFor="store-card-code">{t("Hoặc nhập mã in trên thẻ")}</label>
          <div className="coupon-field">
            <input id="store-card-code" autoComplete="off" autoCapitalize="characters" spellCheck={false}
              value={input} placeholder={t("Mã thẻ thành viên")} maxLength={64} required
              onFocus={() => setActive(false)}
              onChange={event => { setInput(event.target.value); setError(""); setReadOnly(false); }} />
            <button type="submit" className="button button-outline" disabled={!input.trim()}>
              <ScanBarcode size={18} aria-hidden="true" />{syncAvailable ? t("Tiếp tục") : t("Kiểm tra mã")}
            </button>
          </div>
        </form>
        {readOnly && <p className="profile-saved" role="status"><CircleCheck size={18} aria-hidden="true" />
          {t("Đã đọc mã thẻ. Thẻ chưa được liên kết với tài khoản.")}
        </p>}
      </section>
      <button type="button" className="text-button underlined registration-back" onClick={onBack}>{t("Quay lại")}</button>
    </>
  );
}
