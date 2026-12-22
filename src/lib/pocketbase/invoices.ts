import { getPocketBaseClient } from "./client";
import { pocketBaseCollections } from "./collections";

export type CustomInvoiceMode = "general" | "trip";
export type CustomInvoiceDiscountKind = "" | "percent" | "fixed";

export interface CustomInvoiceLineItem {
  description: string;
  detail?: string;
  quantity: number;
  unitPriceCents: number;
}

export interface CustomInvoiceTrip {
  type: string;
  pickupLocation: string;
  dropoffLocation: string;
  date: string;
  time: string;
}

export interface CustomInvoiceRecord {
  id: string;
  number: string;
  customerName: string;
  customerEmail: string;
  issueDate: string;
  dueDate: string | null;
  currency: string;
  notes: string;
  mode: CustomInvoiceMode;
  lineItems: CustomInvoiceLineItem[];
  trip: CustomInvoiceTrip | null;
  subtotalCents: number;
  discountKind: CustomInvoiceDiscountKind;
  discountValue: number;
  discountCents: number;
  amountCents: number;
  status: string;
  createdAt: string;
}

const pb = () => getPocketBaseClient();

function parseLineItems(value: unknown): CustomInvoiceLineItem[] {
  const raw = Array.isArray(value) ? value : [];
  return raw.flatMap(item => {
    if (!item || typeof item !== "object") return [];
    const source = item as Record<string, unknown>;
    const description = String(source.description || "").trim();
    if (!description) return [];
    const quantity = Number(source.quantity || 1);
    const unitPriceCents = Number(source.unitPriceCents || 0);
    return [{
      description,
      detail: source.detail ? String(source.detail) : undefined,
      quantity: Number.isFinite(quantity) && quantity > 0 ? quantity : 1,
      unitPriceCents: Number.isFinite(unitPriceCents) ? Math.max(0, Math.round(unitPriceCents)) : 0,
    }];
  });
}

function parseDiscountKind(value: unknown): CustomInvoiceDiscountKind {
  return value === "percent" || value === "fixed" ? value : "";
}

function toRecord(row: Record<string, unknown>): CustomInvoiceRecord {
  const discountKind = parseDiscountKind(row.discountKind);
  const discountValue = Math.max(0, Number(row.discountValue || 0));
  const discountCents = Math.max(0, Math.round(Number(row.discountCents || 0)));
  const amountCents = Math.max(0, Math.round(Number(row.amountCents || 0)));
  const subtotalCents = Math.max(0, Math.round(Number(row.subtotalCents || amountCents + discountCents)));
  const tripType = String(row.tripType || "");
  const pickupLocation = String(row.pickupLocation || "");
  const dropoffLocation = String(row.dropoffLocation || "");
  return {
    id: String(row.id || ""),
    number: String(row.invoiceNumber || ""),
    customerName: String(row.customerName || ""),
    customerEmail: String(row.customerEmail || ""),
    issueDate: String(row.issueDate || ""),
    dueDate: row.dueDate ? String(row.dueDate) : null,
    currency: String(row.currency || "USD"),
    notes: String(row.notes || ""),
    mode: row.mode === "trip" || tripType ? "trip" : "general",
    lineItems: parseLineItems(row.lineItems),
    trip: tripType || pickupLocation || dropoffLocation ? {
      type: tripType || "city",
      pickupLocation,
      dropoffLocation,
      date: String(row.tripDate || ""),
      time: String(row.tripTime || ""),
    } : null,
    subtotalCents,
    discountKind,
    discountValue,
    discountCents,
    amountCents,
    status: String(row.status || "open"),
    createdAt: String(row.created || row.updated || ""),
  };
}

export async function getCustomInvoiceRecords(): Promise<CustomInvoiceRecord[]> {
  const rows = await pb().collection(pocketBaseCollections.invoices).getFullList({ sort: "-created" });
  return rows.map(row => toRecord(row as unknown as Record<string, unknown>));
}

export async function getCustomInvoiceRecordByNumber(invoiceNumber: string): Promise<CustomInvoiceRecord | undefined> {
  try {
    const row = await pb().collection(pocketBaseCollections.invoices).getFirstListItem(
      pb().filter("invoiceNumber = {:number}", { number: invoiceNumber }),
    );
    return toRecord(row as unknown as Record<string, unknown>);
  } catch (error) {
    if (error && typeof error === "object" && "status" in error && error.status === 404) return undefined;
    throw error;
  }
}

export interface CustomInvoiceRecordInput {
  number: string;
  customerName: string;
  customerEmail: string;
  issueDate: string;
  dueDate?: string | null;
  currency: string;
  notes?: string;
  mode: CustomInvoiceMode;
  lineItems: CustomInvoiceLineItem[];
  trip?: CustomInvoiceTrip | null;
  subtotalCents: number;
  discountKind: CustomInvoiceDiscountKind;
  discountValue: number;
  discountCents: number;
  amountCents: number;
}

function recordFields(input: Omit<CustomInvoiceRecordInput, "number">) {
  return {
    customerName: input.customerName,
    customerEmail: input.customerEmail,
    issueDate: input.issueDate,
    dueDate: input.dueDate || "",
    currency: input.currency,
    notes: input.notes || "",
    mode: input.mode,
    lineItems: input.lineItems,
    tripType: input.trip?.type || "",
    pickupLocation: input.trip?.pickupLocation || "",
    dropoffLocation: input.trip?.dropoffLocation || "",
    tripDate: input.trip?.date || "",
    tripTime: input.trip?.time || "",
    subtotalCents: input.subtotalCents,
    discountKind: input.discountKind,
    discountValue: input.discountValue,
    discountCents: input.discountCents,
    amountCents: input.amountCents,
  };
}

export async function createCustomInvoiceRecord(input: CustomInvoiceRecordInput): Promise<CustomInvoiceRecord> {
  const row = await pb().collection(pocketBaseCollections.invoices).create({
    invoiceNumber: input.number,
    ...recordFields(input),
    status: "open",
  });
  return toRecord(row as unknown as Record<string, unknown>);
}

export async function updateCustomInvoiceRecord(id: string, input: Omit<CustomInvoiceRecordInput, "number">): Promise<CustomInvoiceRecord> {
  const row = await pb().collection(pocketBaseCollections.invoices).update(id, recordFields(input));
  return toRecord(row as unknown as Record<string, unknown>);
}
