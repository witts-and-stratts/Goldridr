import "server-only";
import React from "react";
import { renderToBuffer } from "@react-pdf/renderer";
import { getAllBookings, getAllPayments, getBookingByReference, type BookingRecord, type PaymentRecord } from "@/lib/pocketbase/repository";
import { GoldridrPdfDocument, type GoldridrPdfProps } from "@/templates/pdf/goldridr-documents";
import { formatInvoiceDate } from "@/lib/documents/date";
import { invoiceStatus, type InvoiceStatus } from "@/lib/documents/invoice-status";
import { resolvePdfContent } from "@/lib/notifications/template-store";
import { chargeLines, money, type DocumentLine, type RefundSource } from "@/lib/documents/charge-lines";
import { bookingTotalCents } from "@/lib/booking-legs";
import { paymentForId } from "@/lib/payments/repository";
import {
  createCustomInvoiceRecord,
  getCustomInvoiceRecordByNumber,
  getCustomInvoiceRecords,
  updateCustomInvoiceRecord,
  type CustomInvoiceLineItem,
  type CustomInvoiceMode,
  type CustomInvoiceRecord,
  type CustomInvoiceTrip,
} from "@/lib/pocketbase/invoices";

export type { InvoiceStatus } from "@/lib/documents/invoice-status";
export type { CustomInvoiceLineItem, CustomInvoiceMode, CustomInvoiceTrip };
export interface CustomInvoiceDiscountInput { kind: "percent" | "fixed"; value: number; }
export interface CustomInvoiceTripInput {
  type: "airport" | "city" | "hourly";
  pickupLocation: string;
  dropoffLocation?: string;
  date?: string;
  time?: string;
  priceCents: number;
}
const TRIP_TYPE_LABELS: Record<string, string> = { airport: "Airport transfer", city: "City transfer", hourly: "Hourly charter" };
export function tripTypeLabel(type: string): string { return TRIP_TYPE_LABELS[type] || "Chauffeur"; }
export interface Invoice {
  number: string;
  source: "booking" | "custom";
  bookingReference: string | null;
  customerName: string;
  customerEmail: string;
  service: string;
  tripDate: string;
  returnDate: string | null;
  amountCents: number;
  refundedCents: number;
  currency: string;
  status: InvoiceStatus;
  paymentId: number | null;
  issuedAt: string;
  dueDate?: string | null;
  notes?: string;
  mode?: CustomInvoiceMode;
  lineItems?: CustomInvoiceLineItem[];
  trip?: CustomInvoiceTrip | null;
  subtotalCents?: number;
  discountKind?: "" | "percent" | "fixed";
  discountValue?: number;
  discountCents?: number;
}
function latestPayment(reference: string, payments: PaymentRecord[]) { return payments.filter(item => item.bookingReference === reference).sort((a, b) => b.id - a.id)[0]; }
function invoiceFor(booking: BookingRecord, payments: PaymentRecord[]): Invoice {
  const payment = latestPayment(booking.reference, payments);
  const amountCents = bookingTotalCents(booking) || payment?.amountCents || 0;
  const status: InvoiceStatus = invoiceStatus(booking.status, payment?.status);
  return { number: `INV-${booking.reference}`, source: "booking", bookingReference: booking.reference, customerName: booking.name, customerEmail: booking.email, service: booking.tripType, tripDate: booking.date, returnDate: booking.returnLeg?.date ?? null, amountCents, refundedCents: payment?.refundedCents ?? 0, currency: booking.quoteCurrency || payment?.currency || "USD", status, paymentId: payment?.id ?? null, issuedAt: booking.createdAt };
}
function issuedTime(value: string): number {
  const parsed = Date.parse(/^\d{4}-\d{2}-\d{2}$/.test(value) ? `${value}T12:00:00` : value);
  return Number.isNaN(parsed) ? 0 : parsed;
}
function customInvoiceFor(record: CustomInvoiceRecord): Invoice {
  return {
    number: record.number,
    source: "custom",
    bookingReference: null,
    customerName: record.customerName,
    customerEmail: record.customerEmail,
    service: record.mode === "trip" && record.trip ? tripTypeLabel(record.trip.type) : "Custom invoice",
    tripDate: record.issueDate || record.createdAt.slice(0, 10),
    returnDate: null,
    amountCents: record.amountCents,
    refundedCents: 0,
    currency: record.currency,
    status: record.status as InvoiceStatus,
    paymentId: null,
    issuedAt: record.issueDate || record.createdAt,
    dueDate: record.dueDate,
    notes: record.notes || undefined,
    mode: record.mode,
    lineItems: record.lineItems,
    trip: record.trip,
    subtotalCents: record.subtotalCents,
    discountKind: record.discountKind,
    discountValue: record.discountValue,
    discountCents: record.discountCents,
  };
}
export async function getInvoices(): Promise<Invoice[]> {
  const [bookings, payments, custom] = await Promise.all([getAllBookings(), getAllPayments(), getCustomInvoiceRecords()]);
  return [
    ...custom.map(customInvoiceFor).filter(invoice => invoice.amountCents > 0),
    ...bookings.map(booking => invoiceFor(booking, payments)).filter(invoice => invoice.amountCents > 0),
  ].sort((a, b) => issuedTime(b.issuedAt) - issuedTime(a.issuedAt));
}
export async function getInvoice(reference: string): Promise<Invoice | undefined> { const [booking, payments] = await Promise.all([getBookingByReference(reference), getAllPayments()]); if (!booking) return undefined; const invoice = invoiceFor(booking, payments); return invoice.amountCents > 0 ? invoice : undefined; }
export async function getCustomInvoice(invoiceNumber: string): Promise<Invoice | undefined> {
  const record = await getCustomInvoiceRecordByNumber(invoiceNumber);
  return record ? customInvoiceFor(record) : undefined;
}
export async function getInvoiceByReferenceOrNumber(reference: string): Promise<Invoice | undefined> {
  return (await getInvoice(reference)) ?? (await getCustomInvoice(reference));
}

export interface CustomInvoiceInput {
  customerName: string;
  customerEmail?: string;
  issueDate?: string;
  dueDate?: string | null;
  currency?: string;
  notes?: string;
  mode?: "general" | "trip";
  lineItems?: CustomInvoiceLineItem[];
  trip?: CustomInvoiceTripInput;
  discount?: CustomInvoiceDiscountInput | null;
}

function customInvoiceFields(input: CustomInvoiceInput) {
  const mode: CustomInvoiceMode = input.mode === "trip" ? "trip" : "general";
  const issueDate = input.issueDate || new Date().toISOString().slice(0, 10);
  let lineItems: CustomInvoiceLineItem[] = [];
  let trip: CustomInvoiceRecord["trip"] = null;
  let subtotalCents = 0;

  if (mode === "trip") {
    if (!input.trip) throw new Error("Trip details are required");
    const type = input.trip.type;
    if (!["airport", "city", "hourly"].includes(type)) throw new Error("Choose a trip type");
    const pickupLocation = input.trip.pickupLocation.trim();
    const dropoffLocation = input.trip.dropoffLocation?.trim() || "";
    if (!pickupLocation) throw new Error("Pickup address is required");
    if (type !== "hourly" && !dropoffLocation) throw new Error("Drop-off address is required");
    subtotalCents = Math.round(input.trip.priceCents);
    if (!Number.isFinite(subtotalCents) || subtotalCents <= 0) throw new Error("Enter a trip price greater than zero");
    trip = {
      type,
      pickupLocation,
      dropoffLocation,
      date: input.trip.date || issueDate,
      time: input.trip.time?.trim() || "",
    };
  } else {
    lineItems = (input.lineItems ?? []).map(item => ({
      description: item.description.trim(),
      detail: item.detail?.trim() || undefined,
      quantity: item.quantity,
      unitPriceCents: Math.round(item.unitPriceCents),
    })).filter(item => item.description && item.quantity > 0 && item.unitPriceCents >= 0);
    if (lineItems.length === 0) throw new Error("Add at least one line item");
    subtotalCents = lineItems.reduce((sum, item) => sum + Math.round(item.quantity * item.unitPriceCents), 0);
  }
  if (subtotalCents <= 0) throw new Error("Invoice subtotal must be greater than zero");

  let discountKind: "" | "percent" | "fixed" = "";
  let discountValue = 0;
  let discountCents = 0;
  if (input.discount && (input.discount.kind === "percent" || input.discount.kind === "fixed")) {
    const value = Number(input.discount.value);
    if (!Number.isFinite(value) || value < 0) throw new Error("Discount must be zero or greater");
    if (input.discount.kind === "percent") {
      if (value > 100) throw new Error("Discount percentage cannot exceed 100%");
      discountKind = "percent";
      discountValue = value;
      discountCents = Math.round(subtotalCents * value / 100);
    } else {
      discountKind = "fixed";
      discountValue = Math.round(value);
      discountCents = Math.min(subtotalCents, discountValue);
    }
  }
  const amountCents = subtotalCents - discountCents;
  if (amountCents <= 0) throw new Error("Invoice total must be greater than zero");

  return {
    customerName: input.customerName.trim(),
    customerEmail: input.customerEmail?.trim() || "",
    issueDate,
    dueDate: input.dueDate || null,
    currency: (input.currency || "USD").toUpperCase(),
    notes: input.notes?.trim() || "",
    mode,
    lineItems,
    trip,
    subtotalCents,
    discountKind: discountCents > 0 ? discountKind : "",
    discountValue: discountCents > 0 ? discountValue : 0,
    discountCents,
    amountCents,
  };
}

export async function createCustomInvoice(input: CustomInvoiceInput): Promise<Invoice> {
  const fields = customInvoiceFields(input);
  const existing = await getCustomInvoiceRecords();
  const year = new Date().getFullYear();
  const prefix = `INV-${year}-`;
  const next = existing.reduce((max, record) => {
    if (!record.number.startsWith(prefix)) return max;
    const sequence = Number(record.number.slice(prefix.length));
    return Number.isFinite(sequence) ? Math.max(max, sequence) : max;
  }, 0) + 1;
  const record = await createCustomInvoiceRecord({ number: `${prefix}${String(next).padStart(4, "0")}`, ...fields });
  return customInvoiceFor(record);
}

export class InvoiceNotEditableError extends Error {}

export async function updateCustomInvoice(invoiceNumber: string, input: CustomInvoiceInput): Promise<Invoice | undefined> {
  const existing = await getCustomInvoiceRecordByNumber(invoiceNumber);
  if (!existing) return undefined;
  if (existing.status !== "open") throw new InvoiceNotEditableError(`Only open invoices can be edited; this one is ${existing.status.replaceAll("_", " ")}`);
  return customInvoiceFor(await updateCustomInvoiceRecord(existing.id, customInvoiceFields(input)));
}

function formatTimeLabel(value: string): string {
  const match = /^(\d{1,2}):(\d{2})/.exec(value || "");
  if (!match) return "";
  const hours = Number(match[1]);
  if (!Number.isFinite(hours)) return "";
  return `${hours % 12 || 12}:${match[2]} ${hours >= 12 ? "PM" : "AM"}`;
}

async function customInvoiceDocument(invoice: Invoice): Promise<GoldridrPdfProps> {
  const { content } = await resolvePdfContent("invoice", {
    bookingReference: "",
    passengerName: invoice.customerName,
    passengerEmail: invoice.customerEmail,
    number: invoice.number,
    id: "",
  });
  const title = content.title?.trim() || `Invoice ${invoice.number}`;
  const footer = content.footer ?? "Thank you for choosing GoldRidr.";
  const subtotalCents = invoice.subtotalCents ?? invoice.amountCents;
  const trip = invoice.trip;
  const serviceLines: DocumentLine[] = trip ? [{
    text: `${tripTypeLabel(trip.type)} service`,
    detail: [
      [formatInvoiceDate(trip.date), formatTimeLabel(trip.time)].filter(Boolean).join(" at "),
      [trip.pickupLocation, trip.dropoffLocation].filter(Boolean).join(" → "),
    ].filter(Boolean).join(" · ") || undefined,
    quantity: "1",
    amount: money(subtotalCents, invoice.currency),
  }] : (invoice.lineItems ?? []).map(item => ({
    text: item.description,
    detail: item.detail || undefined,
    quantity: Number.isInteger(item.quantity) ? String(item.quantity) : String(Number(item.quantity.toFixed(2))),
    amount: money(Math.round(item.quantity * item.unitPriceCents), invoice.currency),
  }));
  const discountCents = invoice.discountCents ?? 0;
  const discountLabel = invoice.discountKind === "percent"
    ? `Discount (${Number.isInteger(invoice.discountValue) ? invoice.discountValue : Number((invoice.discountValue ?? 0).toFixed(2))}%)`
    : "Discount";
  const lines: DocumentLine[] = [
    ...serviceLines,
    ...(discountCents > 0 ? [{ text: discountLabel, amount: `−${money(discountCents, invoice.currency)}` }] : []),
    { text: "Total", amount: money(invoice.amountCents, invoice.currency), emphasis: true },
    ...(invoice.dueDate ? [{ text: `Payment due ${formatInvoiceDate(invoice.dueDate)}` }] : []),
    ...(invoice.notes ? [{ text: invoice.notes }] : []),
  ];
  return {
    variant: "invoice",
    number: invoice.number,
    title,
    lines,
    intro: content.intro,
    footer,
    customer: { name: invoice.customerName, email: invoice.customerEmail },
    reference: invoice.number,
    referenceLabel: "Invoice",
    status: invoice.status.replaceAll("_", " ").toUpperCase(),
    metadata: [["Issued", formatInvoiceDate(invoice.tripDate)], ...(trip ? [["Service", tripTypeLabel(trip.type)] as [string, string]] : [])],
  };
}

export async function invoicePdf(invoice: Invoice, source?: { booking: BookingRecord; payment?: RefundSource }): Promise<Uint8Array> {
  return new Uint8Array(await renderToBuffer(React.createElement(GoldridrPdfDocument, await invoiceDocument(invoice, source))));
}

export async function invoiceDocument(invoice: Invoice, source?: { booking: BookingRecord; payment?: RefundSource }): Promise<GoldridrPdfProps> {
  if (invoice.source === "custom") return customInvoiceDocument(invoice);
  const bookingReference = invoice.bookingReference || invoice.number.replace(/^INV-/, "");
  const booking = source?.booking ?? await getBookingByReference(bookingReference);
  const payment = source ? source.payment : (invoice.paymentId ? await paymentForId(invoice.paymentId) : undefined);
  const { content } = await resolvePdfContent("invoice", {
    bookingReference,
    passengerName: invoice.customerName,
    passengerEmail: invoice.customerEmail,
    number: invoice.number,
    id: invoice.paymentId ?? "",
  });
  const title = content.title?.trim() || `Invoice ${invoice.number}`;
  const footer = content.footer ?? "Thank you for choosing GoldRidr.";
  const lines: DocumentLine[] = booking ? chargeLines(booking, invoice.currency, payment) : [{ text: "Total", amount: money(invoice.amountCents, invoice.currency), emphasis: true }];
  return {
    variant: "invoice", number: invoice.number,
    title, lines, intro: content.intro, footer,
    customer: { name: invoice.customerName, email: invoice.customerEmail },
    reference: bookingReference,
    status: invoice.status.replaceAll("_", " ").toUpperCase(),
    metadata: [["Issued", formatInvoiceDate(invoice.issuedAt)], ["Service", `${invoice.service.replaceAll("_", " ")}${booking?.returnLeg ? " (round trip)" : ""}`]],
  };
}

type PaymentPdfRecord = Pick<PaymentRecord, "id" | "amountCents" | "currency" | "status" | "method" | "transactionReference" | "paidAt" | "refundedCents" | "refunds">;

export async function paymentPdf(payment: PaymentPdfRecord, booking: BookingRecord): Promise<Uint8Array> {
  const { content } = await resolvePdfContent("payment", {
    bookingReference: booking.reference,
    passengerName: booking.name,
    passengerEmail: booking.email,
    id: payment.id,
    number: `PAY-${payment.id}`,
  });
  const title = content.title?.trim() || `Payment receipt #${payment.id}`;
  const footer = content.footer ?? "";
  return new Uint8Array(await renderToBuffer(React.createElement(GoldridrPdfDocument, {
    title, lines: chargeLines(booking, payment.currency, payment), intro: content.intro, footer,
    customer: { name: booking.name, email: booking.email },
    reference: booking.reference,
    status: payment.status.replaceAll("_", " ").toUpperCase(),
    metadata: [["Paid", formatInvoiceDate(payment.paidAt)], ["Service", `${booking.tripType.replaceAll("_", " ")}${booking.returnLeg ? " (round trip)" : ""}`]],
    paymentDetails: [["Amount paid", money(payment.amountCents, payment.currency)], ["Method", payment.method.replaceAll("_", " ")], ["Transaction reference", payment.transactionReference || "—"]],
  })));
}

const SAMPLE_INVOICE: Invoice = {
  number: "INV-GR-7F3K2",
  source: "booking",
  bookingReference: "GR-7F3K2",
  customerName: "Amara Okafor",
  customerEmail: "amara@example.com",
  service: "airport",
  tripDate: "2026-06-14",
  returnDate: "2026-06-18",
  amountCents: 33300,
  refundedCents: 0,
  currency: "USD",
  status: "paid",
  paymentId: 1042,
  issuedAt: "2026-06-01T14:20:00.000Z",
};

const SAMPLE_BOOKING: BookingRecord = {
  id: 1,
  reference: "GR-7F3K2",
  tripType: "airport",
  date: "2026-06-14",
  time: "09:30",
  duration: 3,
  name: "Amara Okafor",
  email: "amara@example.com",
  phone: "+17135550123",
  notes: "Please meet at the valet entrance.",
  status: "confirmed",
  tripDetails: JSON.stringify({ pickupLocation: "The Ritz-Carlton, 921 Canal St, New Orleans, LA", dropoffLocation: "Louis Armstrong New Orleans Intl (MSY)", terminal: "North Terminal", flightNumber: "UA 1533", passengers: "2", estimatedPrice: 333, roundTrip: { leg: "outbound", outboundCents: 18500, returnCents: 18500, discountPercent: 10, discountCents: 3700 } }),
  chauffeurId: null,
  smsConsentVersion: "2026-08",
  smsConsentedAt: "2026-06-01T14:20:00.000Z",
  pin: "4821",
  pinConfirmedAt: null,
  paymentTokenHash: null,
  holdExpiresAt: null,
  quoteSubtotalCents: 33300,
  quoteDiscountCents: 0,
  quoteTotalCents: 33300,
  quoteCurrency: "USD",
  paymentConfirmedAt: "2026-06-01T15:02:00.000Z",
  createdAt: "2026-06-01T14:20:00.000Z",
  returnLeg: { date: "2026-06-18", time: "17:45", duration: 45, chauffeurId: null, tripDetails: JSON.stringify({ pickupLocation: "Louis Armstrong New Orleans Intl (MSY)", dropoffLocation: "The Ritz-Carlton, 921 Canal St, New Orleans, LA", flightNumber: "UA 2210" }), status: null, pinConfirmedAt: null },
};

const SAMPLE_PAYMENT: PaymentPdfRecord = {
  id: 1042,
  amountCents: 33300,
  currency: "USD",
  status: "paid",
  method: "card",
  transactionReference: "ch_3PexampleTxnRef",
  paidAt: "2026-06-01T15:02:00.000Z",
  refundedCents: 0,
  refunds: [],
};

export async function buildPdfPreview(id: string): Promise<Uint8Array | null> {
  if (id === "invoice") return invoicePdf(SAMPLE_INVOICE, { booking: SAMPLE_BOOKING, payment: SAMPLE_PAYMENT });
  if (id === "payment") return paymentPdf(SAMPLE_PAYMENT, SAMPLE_BOOKING);
  return null;
}
