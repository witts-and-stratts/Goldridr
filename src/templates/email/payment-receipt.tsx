import { GoldridrEmail, type EmailContent } from "./goldridr-email";
import { buildTemplateContext, stringValue } from "@/lib/notifications/template-context";
import type { EmailEditableContent } from "@/lib/notifications/template-types";
export function PaymentReceiptEmail( { content }: { content: EmailContent } ) { return <GoldridrEmail content={ content } />; }
export function paymentReceiptContent( payload: Record<string, unknown> ): EmailEditableContent {
  const reference = stringValue( payload.bookingReference ); const passenger = stringValue( payload.passengerName ) || "Passenger";
  const { payment } = buildTemplateContext( payload );
  return { subject: `Payment received for ${ reference }`, preview: `We received ${ payment.amount || "your payment" }.`, heading: "Payment received", message: `Hi ${ passenger }, thank you. We received ${ payment.amount || "your payment" } for booking ${ reference }. Your receipt and trip details are below.`, footerNote: "Keep this email as your payment receipt." };
}
