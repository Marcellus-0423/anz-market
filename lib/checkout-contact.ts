import type { Contact, Delivery, OrderContact } from "./market";
import { validPhone } from "./member-profile";

export const contactLimits = { name: 100, phone: 32, email: 254, postalCode: 16, city: 100, address: 250, note: 400 } satisfies Record<keyof Contact, number>;
export const contactFields = Object.keys(contactLimits) as (keyof Contact)[];
export type ContactErrors = Partial<Record<keyof Contact, string>>;

export function contactErrors(contact: Contact, delivery: Delivery): ContactErrors {
  const errors: ContactErrors = {};
  if (!contact.name.trim()) errors.name = "Nhập họ tên người nhận.";
  if (!validPhone(contact.phone.trim())) errors.phone = "Nhập số điện thoại có từ 7 đến 15 chữ số.";
  if (!/^[^\s@,;<>]+@[^\s@.,;<>]+(?:\.[^\s@.,;<>]+)+$/u.test(contact.email.trim())) errors.email = "Nhập địa chỉ email hợp lệ.";
  if (delivery === "delivery") {
    if (!contact.postalCode.trim()) errors.postalCode = "Nhập mã bưu chính của địa chỉ giao hàng.";
    if (!contact.city.trim()) errors.city = "Nhập thành phố giao hàng.";
    if (!contact.address.trim()) errors.address = "Nhập tên đường và số nhà.";
  }
  for (const field of contactFields) {
    if (contact[field].trim().length > contactLimits[field]) errors[field] = `Nhập tối đa ${contactLimits[field]} ký tự.`;
  }
  return errors;
}

export function formatDeliveryAddress(contact: OrderContact) {
  const locality = [contact.postalCode?.trim(), contact.city?.trim()].filter(Boolean).join(" ");
  return [locality, contact.address.trim()].filter(Boolean).join(", ");
}
