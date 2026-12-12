"use client";

import { useLanguage } from "./language";
import JsBarcode from "jsbarcode";
import { Download, Maximize, Minimize } from "lucide-react";
import { useCallback, useState } from "react";

// The white margin on each side spans 12 narrow bars at this module width.
const barcodeOptions = { format: "CODE128", width: 4, height: 224, margin: 48, background: "#ffffff", lineColor: "#000000" };

export default function MemberBarcode({ code }: { code: string }) {
  const { t } = useLanguage();
  const [enlarged, setEnlarged] = useState(false);
  const drawBarcode = useCallback((svg: SVGSVGElement | null) => {
    const frame = svg?.parentElement;
    if (!svg || !frame) return;
    JsBarcode(svg, code, { ...barcodeOptions, displayValue: false });
    const modules = svg.viewBox.baseVal.width / barcodeOptions.width;

    // Fractional module widths can make a one-pixel bar indistinguishable from a two-pixel bar.
    const fitBarcode = () => {
      const ratio = window.devicePixelRatio || 1;
      const pixelsPerModule = Math.floor(frame.getBoundingClientRect().width * ratio / modules);
      svg.style.width = pixelsPerModule > 0 ? `${modules * pixelsPerModule / ratio}px` : "100%";
    };
    fitBarcode();
    const observer = new ResizeObserver(fitBarcode);
    observer.observe(frame);
    window.addEventListener("resize", fitBarcode);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", fitBarcode);
    };
  }, [code]);

  async function saveBarcodeImage() {
    const canvas = document.createElement("canvas");
    JsBarcode(canvas, code, { ...barcodeOptions, displayValue: true, font: "monospace", fontSize: 44, textMargin: 16 });
    const png = canvas.toDataURL("image/png");
    const filename = "ANZ-MARKET-ma-vach.png";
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

  const ZoomIcon = enlarged ? Minimize : Maximize;
  return (
    <div className="member-scan" data-enlarged={enlarged || undefined}>
      <figure className="member-barcode">
        <div className="member-barcode-frame">
          <svg ref={drawBarcode} role="img" aria-label={t("Mã vạch thẻ tích điểm ANZ MARKET")}
            shapeRendering="crispEdges" preserveAspectRatio="none" />
        </div>
        <figcaption><span className="visually-hidden">{t("Mã thẻ")} </span><code>{code}</code></figcaption>
      </figure>
      <div className="member-scan-actions">
        {!enlarged && <p>{t("Đưa mã vạch cho nhân viên quét tại quầy.")}</p>}
        <button type="button" className="button member-zoom" onClick={() => setEnlarged((value) => !value)}>
          <ZoomIcon size={17} aria-hidden="true" /> {enlarged ? t("Thu nhỏ mã vạch") : t("Phóng to mã vạch")}
        </button>
        {!enlarged && <button type="button" className="button button-outline" onClick={saveBarcodeImage}>
          <Download size={18} aria-hidden="true" /> {t("Lưu ảnh mã vạch")}
        </button>}
      </div>
    </div>
  );
}
