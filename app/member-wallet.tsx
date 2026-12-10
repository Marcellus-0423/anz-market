"use client";

import { Download } from "lucide-react";
import { QRCodeCanvas } from "qrcode.react";
import { useRef } from "react";
import "./member-wallet.css";

export type MemberCardData = { code: string; qr: string; walletAvailable: boolean };

export function MemberWallet({ card }: { card: MemberCardData }) {
  const qrCanvas = useRef<HTMLCanvasElement>(null);

  async function saveQrImage() {
    const png = qrCanvas.current?.toDataURL("image/png");
    if (!png) return;
    const filename = "ANZ-MARKET-QR.png";
    if (navigator.canShare) {
      const bytes = Uint8Array.from(atob(png.split(",")[1]), (letter) => letter.charCodeAt(0));
      const file = new File([bytes], filename, { type: "image/png" });
      if (navigator.canShare({ files: [file] })) {
        try {
          await navigator.share({ files: [file] });
          return;
        } catch (error) {
          if (error instanceof DOMException && error.name === "AbortError") return;
        }
      }
    }
    const link = document.createElement("a");
    link.href = png;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
  }

  if (card.walletAvailable) {
    return (
      <div className="member-wallet">
        <a className="member-wallet-badge" href="/api/wallet/member" target="_top">
          <img src="/market/add-to-apple-wallet.svg" alt="Thêm vào Ví Apple" width="139" height="44" />
        </a>
        <p>Trên iPhone, chạm Thêm để lưu thẻ.</p>
      </div>
    );
  }
  return (
    <div className="member-wallet">
      <p>ANZ MARKET chưa bật tính năng thêm thẻ vào Ví Apple.</p>
      <QRCodeCanvas ref={qrCanvas} value={card.qr} size={368} marginSize={4} level="M" style={{ display: "none" }} aria-hidden="true" />
      <button type="button" className="button button-outline" onClick={saveQrImage}><Download size={18} aria-hidden="true" /> Lưu ảnh QR</button>
    </div>
  );
}
