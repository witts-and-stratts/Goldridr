import { NextResponse } from "next/server";
import { isAdmin } from "@/lib/auth";
import { getRequestSession } from "@/lib/driver-auth";
import { getInvoiceByReferenceOrNumber, invoiceDocument, InvoiceNotEditableError, updateCustomInvoice } from "@/lib/invoices";
import { invoiceEmailDefaults } from "@/lib/invoice-email";
import { parseCustomInvoiceRequest } from "../input";

export async function GET(request: Request, { params }: { params: Promise<{ reference: string }> }) {
  const session = await getRequestSession(request);
  if (!session) return NextResponse.json({ success: false, error: "Unauthenticated" }, { status: 401 });
  if (!isAdmin(session)) return NextResponse.json({ success: false, error: "Forbidden" }, { status: 403 });
  try {
    const invoice = await getInvoiceByReferenceOrNumber((await params).reference);
    if (!invoice) return NextResponse.json({ success: false, error: "Invoice not found" }, { status: 404 });
    const { title, number, lines, intro, footer, customer, reference, referenceLabel, status, metadata } = await invoiceDocument(invoice);
    return NextResponse.json({ success: true, invoice, document: { title, number, lines, intro, footer, customer, reference, referenceLabel, status, metadata }, email: await invoiceEmailDefaults(invoice) });
  } catch (error) {
    return NextResponse.json({ success: false, error: error instanceof Error ? error.message : "Failed to load invoice" }, { status: 500 });
  }
}

export async function PATCH(request: Request, { params }: { params: Promise<{ reference: string }> }) {
  const session = await getRequestSession(request);
  if (!session) return NextResponse.json({ success: false, error: "Unauthenticated" }, { status: 401 });
  if (!isAdmin(session)) return NextResponse.json({ success: false, error: "Forbidden" }, { status: 403 });

  const parsed = await parseCustomInvoiceRequest(request);
  if ("error" in parsed) return parsed.error;

  try {
    const invoice = await updateCustomInvoice((await params).reference, parsed.input);
    if (!invoice) return NextResponse.json({ success: false, error: "Invoice not found" }, { status: 404 });
    return NextResponse.json({ success: true, invoice });
  } catch (error) {
    if (error instanceof InvoiceNotEditableError) return NextResponse.json({ success: false, error: error.message }, { status: 409 });
    return NextResponse.json({ success: false, error: error instanceof Error ? error.message : "Failed to update invoice" }, { status: 500 });
  }
}
