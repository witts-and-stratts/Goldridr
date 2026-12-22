import { NextResponse } from "next/server";
import z from "zod/v4";
import type { CustomInvoiceInput } from "@/lib/invoices";

const InvoiceLineItemSchema = z.object({
  description: z.string().trim().min(1, "Line item description is required").max(200),
  detail: z.string().trim().max(500).optional(),
  quantity: z.number().positive("Quantity must be greater than zero").max(10000),
  unitPriceCents: z.number().int().nonnegative().max(100_000_000),
});

const TripSchema = z.object({
  type: z.enum(["airport", "city", "hourly"]),
  pickupLocation: z.string().trim().min(1, "Pickup address is required").max(400),
  dropoffLocation: z.string().trim().max(400).optional(),
  date: z.union([z.literal(""), z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid trip date")]).optional(),
  time: z.string().trim().max(20).optional(),
  priceCents: z.number().int().positive("Enter a trip price greater than zero").max(100_000_000),
});

const DiscountSchema = z.object({
  kind: z.enum(["percent", "fixed"]),
  value: z.number().nonnegative("Discount must be zero or greater").max(100_000_000),
});

const InvoiceInputSchema = z.object({
  mode: z.enum(["general", "trip"]).optional(),
  customerName: z.string().trim().min(1, "Customer name is required").max(200),
  customerEmail: z.union([z.literal(""), z.email("Invalid email address")]).optional(),
  issueDate: z.union([z.literal(""), z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid issue date")]).optional(),
  dueDate: z.union([z.literal(""), z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid due date")]).optional(),
  currency: z.string().trim().length(3).optional(),
  notes: z.string().trim().max(2000).optional(),
  lineItems: z.array(InvoiceLineItemSchema).max(50).optional(),
  trip: TripSchema.optional(),
  discount: DiscountSchema.optional(),
});

export async function parseCustomInvoiceRequest(request: Request): Promise<{ input: CustomInvoiceInput } | { error: NextResponse }> {
  const fail = (error: string, details?: string) => ({ error: NextResponse.json({ success: false, error, ...(details ? { details } : {}) }, { status: 400 }) });
  const body = await request.json().catch(() => null);
  const parsed = InvoiceInputSchema.safeParse(body);
  if (!parsed.success) {
    return fail(parsed.error.issues[0]?.message || "Validation failed", z.prettifyError(parsed.error));
  }
  const input = parsed.data;
  const mode = input.mode === "trip" ? "trip" : "general";

  if (mode === "trip") {
    if (!input.trip) return fail("Trip details are required");
    if (input.trip.type !== "hourly" && !input.trip.dropoffLocation?.trim()) {
      return fail("Drop-off address is required");
    }
  } else if (!input.lineItems || input.lineItems.length === 0) {
    return fail("Add at least one line item");
  }

  const subtotalCents = mode === "trip"
    ? input.trip!.priceCents
    : input.lineItems!.reduce((sum, item) => sum + Math.round(item.quantity * item.unitPriceCents), 0);
  if (subtotalCents <= 0) {
    return fail("Invoice subtotal must be greater than zero");
  }
  if (input.discount?.kind === "percent" && input.discount.value > 100) {
    return fail("Discount percentage cannot exceed 100%");
  }
  const discountCents = input.discount
    ? input.discount.kind === "percent"
      ? Math.round(subtotalCents * input.discount.value / 100)
      : Math.min(subtotalCents, Math.round(input.discount.value))
    : 0;
  if (subtotalCents - discountCents <= 0) {
    return fail("Invoice total must be greater than zero");
  }

  return {
    input: {
      mode,
      customerName: input.customerName,
      customerEmail: input.customerEmail,
      issueDate: input.issueDate || undefined,
      dueDate: input.dueDate || null,
      currency: input.currency,
      notes: input.notes,
      lineItems: input.lineItems?.map(item => ({
        description: item.description,
        detail: item.detail || undefined,
        quantity: item.quantity,
        unitPriceCents: item.unitPriceCents,
      })),
      trip: input.trip,
      discount: input.discount,
    },
  };
}
