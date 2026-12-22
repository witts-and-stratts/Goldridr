import "server-only";
import { randomUUID } from "node:crypto";
import { invoicePdf, type Invoice } from "@/lib/invoices";
import { createEmailTransport } from "@/lib/notifications/email-transports";
import { resolveTemplate } from "@/lib/notifications/template-store";
import type { EmailEditableContent } from "@/lib/notifications/template-types";
import { renderNotificationEmail } from "@/templates/email/goldridr-email";

function invoicePayload(invoice: Invoice, to?: string): Record<string, unknown> {
  return {
    bookingReference: invoice.bookingReference ?? "",
    passengerName: invoice.customerName,
    passengerEmail: to || invoice.customerEmail,
    invoice: {
      number: invoice.number,
      amountCents: invoice.amountCents - invoice.refundedCents,
      currency: invoice.currency,
      dueDate: invoice.dueDate ?? "",
      issued: (invoice.source === "custom" ? invoice.tripDate : invoice.issuedAt).slice(0, 10),
      status: invoice.status,
    },
  };
}

async function invoiceTemplate(invoice: Invoice, to?: string) {
  const payload = invoicePayload(invoice, to);
  const resolved = await resolveTemplate("email", "invoice", payload);
  return { payload, content: (resolved?.content ?? { message: "" }) as EmailEditableContent };
}

export async function invoiceEmailDefaults(invoice: Invoice) {
  const { content } = await invoiceTemplate(invoice);
  return { subject: content.subject || "", message: content.message };
}

export async function emailInvoice(invoice: Invoice, input: { to: string; subject?: string; message?: string }) {
  const { payload, content } = await invoiceTemplate(invoice, input.to);
  const editable: EmailEditableContent = {
    ...content,
    subject: input.subject?.trim() || content.subject,
    message: input.message?.trim() || content.message,
  };
  const [email, pdf] = await Promise.all([
    renderNotificationEmail("invoice", input.to, payload, `invoice-email:${invoice.number}:${randomUUID()}`, undefined, editable),
    invoicePdf(invoice),
  ]);
  const transport = await createEmailTransport();
  try {
    return await transport.send({
      ...email,
      attachments: [{ filename: `${invoice.number}.pdf`, content: pdf, contentType: "application/pdf" }],
    });
  } finally {
    await transport.close();
  }
}
