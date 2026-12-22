import type { PaymentMethod } from "./types";

import type { Payment } from "./types";

export function isRefundable(payment: Pick<Payment, "status" | "amountCents" | "refundedCents">): boolean {
  return (payment.status === "paid" || payment.status === "partially_refunded") && (payment.refundedCents || 0) < payment.amountCents;
}

/** Completed payments have a receipt to email; must match RECEIPT_STATUSES on the server. */
export function hasReceipt(payment: Pick<Payment, "status">): boolean {
  return payment.status === "paid" || payment.status === "partially_refunded" || payment.status === "refunded";
}

export function formatMoney(cents: number, currency = "USD") {
  return new Intl.NumberFormat("en-US", { style: "currency", currency }).format(cents / 100);
}

export function formatMethod(method: PaymentMethod): string {
  return { card: "Card", apple_pay: "Apple Pay", cash_app: "Cash App Pay", venmo: "Venmo", zelle: "Zelle", cash: "Cash", bank_transfer: "Bank transfer", other: "Other" }[method];
}
