import { NextResponse } from "next/server";
import z from "zod/v4";
import { isAdmin } from "@/lib/auth";
import { getRequestSession } from "@/lib/driver-auth";
import { emailInvoice } from "@/lib/invoice-email";
import { getInvoiceByReferenceOrNumber } from "@/lib/invoices";

const EmailInvoiceSchema = z.object({
  to: z.email("Enter a valid email address"),
  subject: z.string().trim().max(200).optional(),
  message: z.string().trim().max(5000).optional(),
});

export async function POST(request: Request, { params }: { params: Promise<{ reference: string }> }) {
  const session = await getRequestSession(request);
  if (!session) return NextResponse.json({ success: false, error: "Unauthenticated" }, { status: 401 });
  if (!isAdmin(session)) return NextResponse.json({ success: false, error: "Forbidden" }, { status: 403 });

  const parsed = EmailInvoiceSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ success: false, error: parsed.error.issues[0]?.message || "Validation failed" }, { status: 400 });

  try {
    const invoice = await getInvoiceByReferenceOrNumber((await params).reference);
    if (!invoice) return NextResponse.json({ success: false, error: "Invoice not found" }, { status: 404 });
    const result = await emailInvoice(invoice, parsed.data);
    if (result.rejected.length) return NextResponse.json({ success: false, error: `The mail server rejected ${result.rejected.join(", ")}` }, { status: 502 });
    return NextResponse.json({ success: true, to: parsed.data.to, messageId: result.messageId });
  } catch (error) {
    return NextResponse.json({ success: false, error: error instanceof Error ? error.message : "Failed to send invoice" }, { status: 502 });
  }
}
