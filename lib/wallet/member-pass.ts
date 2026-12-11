/// <reference types="vite/client" />
import { Buffer } from "node:buffer";
import { PKPass, PassType } from "passkit-generator";
import { memberCardQr } from "../member-card";
import type { walletIssuer } from "./issuer";
import icon from "./icon.png?inline";
import icon2x from "./icon@2x.png?inline";
import icon3x from "./icon@3x.png?inline";

const icons = Object.fromEntries([["icon.png", icon], ["icon@2x.png", icon2x], ["icon@3x.png", icon3x]].map(
  ([filename, dataUrl]) => [filename, Buffer.from(dataUrl.split(",")[1], "base64")],
));

export function createMemberPass(issuer: NonNullable<ReturnType<typeof walletIssuer>>, member: {
  origin: string; code: string; name: string; points: number;
}) {
  const pass = new PKPass(icons, issuer.certificates, {
    formatVersion: 1,
    passTypeIdentifier: issuer.passTypeIdentifier,
    teamIdentifier: issuer.teamIdentifier,
    serialNumber: member.code,
    organizationName: "ANZ MARKET",
    logoText: "ANZ MARKET",
    description: "Thẻ thành viên ANZ MARKET",
    backgroundColor: "rgb(23, 58, 52)",
    foregroundColor: "rgb(255, 255, 255)",
    labelColor: "rgb(210, 235, 219)",
    sharingProhibited: true,
  });
  const storeCard = new PassType("storeCard");
  storeCard.primaryFields.push({
    key: "points", label: "Điểm lúc lưu",
    value: member.points, numberStyle: "PKNumberStyleDecimal",
  });
  storeCard.secondaryFields.push({ key: "name", label: "Thành viên", value: member.name });
  storeCard.backFields.push({
    key: "account", label: "Xem điểm hiện tại trên ANZ MARKET", value: new URL("/#tich-diem", member.origin).href,
    dataDetectorTypes: ["PKDataDetectorTypeLink"],
  });
  pass.types.push(storeCard);
  pass.setBarcodes({
    format: "PKBarcodeFormatCode128", message: member.code,
    messageEncoding: "iso-8859-1", altText: member.code,
  }, {
    // Wallet uses the first format the device can display.
    format: "PKBarcodeFormatQR", message: memberCardQr(member.origin, member.code),
    messageEncoding: "utf-8", altText: member.code,
  });
  return pass.getAsBuffer();
}
