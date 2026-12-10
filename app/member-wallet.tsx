"use client";

import { Download, Wallet } from "lucide-react";
import { QRCodeCanvas } from "qrcode.react";
import { useRef, useState } from "react";
import "./member-wallet.css";

export type MemberCardData = { code: string; qr: string; walletAvailable: boolean };

export function MemberWallet({ card }: { card: MemberCardData }) {
  const [helpOpen, setHelpOpen] = useState(false);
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
        <p>Mở thẻ trên iPhone rồi chạm để thêm vào Ví.</p>
      </div>
    );
  }
  return (
    <details className="member-wallet-help" onToggle={(event) => setHelpOpen(event.currentTarget.open)}>
      <summary className="button button-outline"><Wallet size={18} aria-hidden="true" /> Cách thêm vào Ví Apple</summary>
      <p>Thêm trực tiếp đang chờ cửa hàng kích hoạt. Bạn có thể lưu ảnh QR, rồi mở Pass2U Wallet trên iPhone và chọn mã từ ảnh để thêm thẻ vào Ví.</p>
      {helpOpen && <QRCodeCanvas ref={qrCanvas} value={card.qr} size={368} marginSize={4} level="M" style={{ display: "none" }} aria-hidden="true" />}
      <button type="button" className="button button-primary" onClick={saveQrImage}><Download size={18} aria-hidden="true" /> Lưu ảnh QR</button>
      <a className="wallet-app-link" href="https://apps.apple.com/app/id1142473931" target="_blank" rel="noopener noreferrer">Pass2U Wallet trên App Store</a>
    </details>
  );
}
