import { contactFields, contactLimits } from "./checkout-contact";
import type { Contact, Delivery, OrderContact } from "./market";

export const checkoutDraftKey = "anz-market-contact-draft";
const recipientFields = ["name", "phone", "email", "postalCode", "city", "address"] as const;
type SavedRecipient = Partial<Pick<Contact, typeof recipientFields[number]>>;

function savedRecipientKey(memberId: string | null) {
  // Keep the existing key for live recipients. Trial addresses have a separate key.
  return "anz-market-recipient-v1:" + JSON.stringify([false, memberId]);
}

export function readSavedRecipient(memberId: string | null): SavedRecipient {
  const recipient: SavedRecipient = {};
  try {
    const saved = JSON.parse(localStorage.getItem(savedRecipientKey(memberId)) ?? "null");
    for (const field of recipientFields) {
      if (typeof saved?.[field] === "string") recipient[field] = saved[field].slice(0, contactLimits[field]);
    }
  } catch { /* A missing or unreadable record leaves the form editable. */ }
  return recipient;
}

export function saveRecipient(memberId: string | null, contact: OrderContact, delivery: Delivery) {
  const address = delivery === "pickup" ? readSavedRecipient(memberId) : {
    postalCode: contact.postalCode, city: contact.city, address: contact.address,
  };
  const recipient = { ...address, name: contact.name, phone: contact.phone, email: contact.email };
  try { localStorage.setItem(savedRecipientKey(memberId), JSON.stringify(recipient)); }
  catch { /* Browser storage is optional for placing the order. */ }
}

export function readContactDraft(memberId: string | null): Partial<Contact> {
  const draft: Partial<Contact> = {};
  try {
    const saved = JSON.parse(sessionStorage.getItem(checkoutDraftKey) ?? "null");
    // Older drafts belonged to signed-in customers in live mode.
    if (saved && (saved.demo ?? false) === false && (saved.memberId === memberId || saved.memberId === null)) {
      for (const field of contactFields) {
        if (typeof saved.contact?.[field] === "string") draft[field] = saved.contact[field];
      }
    }
  } catch { /* The form also works without session storage. */ }
  return draft;
}
