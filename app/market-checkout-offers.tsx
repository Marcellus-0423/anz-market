"use client";

import { useLanguage } from "./language";
import { Check, LockKeyhole } from "lucide-react";
import { useState, type FormEvent } from "react";
import { getQuote, offers, type Cart, type Delivery } from "../lib/market";

export function CheckoutOfferPicker({ cart, delivery, points, selectedCode, onSelect }: {
  cart: Cart; delivery: Delivery; points: number; selectedCode: string; onSelect: (code: string) => void;
}) {
  const { t } = useLanguage();
  const [entry, setEntry] = useState("");
  const [error, setError] = useState("");
  const choices = offers.map(offer => ({
    offer, reason: getQuote(cart, delivery, offer.code, points).offerError,
  })).sort((a, b) => Number(Boolean(a.reason)) - Number(Boolean(b.reason)));

  function applyEntry(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const candidate = getQuote(cart, delivery, entry, points);
    if (candidate.offerError) setError(candidate.offerError);
    else if (candidate.code) onSelect(candidate.code);
  }

  return (
    <div className="offer-picker">
      <ul className="offer-choices">
        {choices.map(({ offer, reason }) => (
          <li key={offer.code}>
            <button type="button" className="offer-choice" disabled={!!reason}
              onClick={() => onSelect(offer.code)}>
              <span className="offer-choice-copy">
                <strong>{t(offer.title)}</strong>
                <span className="coupon-code">{offer.code}</span>
                <span>{t(reason || offer.description)}</span>
              </span>
              {reason ? <LockKeyhole size={18} aria-hidden="true" />
                : offer.code === selectedCode ? <span className="offer-choice-action"><Check size={16} aria-hidden="true" /> {t("Đã chọn")}</span>
                : <span className="offer-choice-action">{t("Chọn")}</span>}
            </button>
          </li>
        ))}
      </ul>
      <form className="offer-entry" onSubmit={applyEntry}>
        <label className="coupon-label" htmlFor="offer-code">{t("Nhập mã ưu đãi")}</label>
        <div className="coupon-field">
          <input id="offer-code" value={entry} maxLength={30} autoComplete="off" autoCapitalize="characters" spellCheck={false}
            aria-invalid={error ? true : undefined} aria-describedby={error ? "offer-entry-error" : undefined}
            onChange={event => { setEntry(event.target.value); setError(""); }} />
          <button type="submit" className="button button-outline" disabled={!entry.trim()}>{t("Áp dụng")}</button>
        </div>
        {error && <p className="field-error" id="offer-entry-error" role="alert">{t(error)}</p>}
      </form>
    </div>
  );
}
