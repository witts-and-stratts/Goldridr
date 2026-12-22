import "server-only";
import { randomUUID } from "node:crypto";
import type { BookingRecord } from "@/lib/pocketbase/repository";
import { paymentPdf } from "@/lib/invoices";
import { createEmailTransport } from "@/lib/notifications/email-transports";
import { resolveTemplate } from "@/lib/notifications/template-store";
import type { EmailEditableContent } from "@/lib/notifications/template-types";
import type { PaymentAttempt } from "@/lib/payments/types";
import { paymentReceiptPayload } from "@/lib/pocketbase/notifications";
import { renderNotificationEmail } from "@/templates/email/goldridr-email";

/** A receipt only makes sense once money actually changed hands. */
export const RECEIPT_STATUSES = new Set<PaymentAttempt["status"]>( [ "paid", "partially_refunded", "refunded" ] );

export const receiptFilename = ( payment: Pick<PaymentAttempt, "bookingReference"> ) => `receipt-${ payment.bookingReference }.pdf`;

async function receiptTemplate( payment: PaymentAttempt, booking: BookingRecord, to?: string ) {
  const payload = { ...paymentReceiptPayload( payment, booking ), ...( to ? { passengerEmail: to } : {} ) };
  const resolved = await resolveTemplate( "email", "payment_receipt", payload );
  return { payload, content: ( resolved?.content ?? { message: "" } ) as EmailEditableContent };
}

export async function paymentReceiptDefaults( payment: PaymentAttempt, booking: BookingRecord ) {
  const { content } = await receiptTemplate( payment, booking );
  return { subject: content.subject || "", message: content.message };
}

export async function emailPaymentReceipt( payment: PaymentAttempt, booking: BookingRecord, input: { to: string; subject?: string; message?: string } ) {
  const { payload, content } = await receiptTemplate( payment, booking, input.to );
  const editable: EmailEditableContent = {
    ...content,
    subject: input.subject?.trim() || content.subject,
    message: input.message?.trim() || content.message,
  };
  const [ email, pdf ] = await Promise.all( [
    renderNotificationEmail( "payment_receipt", input.to, payload, `payment-receipt-email:${ payment.id }:${ randomUUID() }`, undefined, editable ),
    paymentPdf( payment, booking ),
  ] );
  const transport = await createEmailTransport();
  try {
    return await transport.send( { ...email, attachments: [ { filename: receiptFilename( payment ), content: pdf, contentType: "application/pdf" } ] } );
  } finally {
    await transport.close();
  }
}
