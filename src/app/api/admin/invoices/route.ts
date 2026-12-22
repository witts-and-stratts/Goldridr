import { NextResponse } from "next/server";
import { isAdmin } from "@/lib/auth";
import { getRequestSession } from "@/lib/driver-auth";
import { createCustomInvoice, getInvoices } from "@/lib/invoices";
import { parseCustomInvoiceRequest } from "./input";

export async function GET(request: Request) {
  const session = await getRequestSession(request);
  if (!session) return NextResponse.json({ success: false, error: "Unauthenticated" }, { status: 401 });
  if (!isAdmin(session)) return NextResponse.json({ success: false, error: "Forbidden" }, { status: 403 });
  try {
    return NextResponse.json({ success: true, invoices: await getInvoices() });
  } catch (error) {
    return NextResponse.json({ success: false, error: error instanceof Error ? error.message : "Failed to fetch invoices" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const session = await getRequestSession(request);
  if (!session) return NextResponse.json({ success: false, error: "Unauthenticated" }, { status: 401 });
  if (!isAdmin(session)) return NextResponse.json({ success: false, error: "Forbidden" }, { status: 403 });

  const parsed = await parseCustomInvoiceRequest(request);
  if ("error" in parsed) return parsed.error;

  try {
    const invoice = await createCustomInvoice(parsed.input);
    return NextResponse.json({
      success: true,
      invoice,
      pdfUrl: `/api/admin/invoices/${encodeURIComponent(invoice.number)}/pdf`,
    }, { status: 201 });
  } catch (error) {
    return NextResponse.json({ success: false, error: error instanceof Error ? error.message : "Failed to generate invoice" }, { status: 500 });
  }
}
