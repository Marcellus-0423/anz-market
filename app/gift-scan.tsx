"use client";

import { CircleCheck } from "lucide-react";
import { formatMoney } from "../lib/market";
import { marketRequest } from "../lib/market-client";
import type { GiftScan } from "../lib/gift-wallet";

export type WalletSession = { accountId: string; demo: boolean };

export function giftRequest(session: WalletSession, input: Record<string, unknown>, signal?: AbortSignal) {
  return marketRequest<GiftScan>({ ...input, ...session }, "", signal);
}

export function GiftResult({ scan, previous = false }: { scan: GiftScan; previous?: boolean }) {
  const receipt = scan.receipt;
  const title = receipt
    ? (previous ? "Mã này đã được thanh toán" : "Đã thanh toán bằng thẻ")
    : "Thẻ đã được thêm vào Ví";
  return (
    <div className="gift-result" role="status">
      <CircleCheck size={30} aria-hidden="true" />
      <h3>{title}</h3>
      <dl className="totals">
        {receipt ? <>
          <div><dt>Tổng hóa đơn</dt><dd>{formatMoney(receipt.billTotal)}</dd></div>
          <div><dt>Đã trả bằng thẻ</dt><dd>{formatMoney(receipt.amount)}</dd></div>
          <div className="grand-total"><dt>Còn phải trả</dt><dd>{formatMoney(receipt.billTotal - receipt.amount)}</dd></div>
          <div><dt>Số dư thẻ sau giao dịch</dt><dd>{formatMoney(receipt.balanceAfter)}</dd></div>
        </> : <>
          <div><dt>Mệnh giá</dt><dd>{formatMoney(scan.faceValue)}</dd></div>
          <div><dt>Số dư hiện tại</dt><dd>{formatMoney(scan.balance)}</dd></div>
        </>}
      </dl>
      {scan.confirmedAt && <small>{new Date(scan.confirmedAt).toLocaleString("vi-VN", {
        dateStyle: "short", timeStyle: "short", timeZone: "Europe/Budapest",
      })}</small>}
    </div>
  );
}
