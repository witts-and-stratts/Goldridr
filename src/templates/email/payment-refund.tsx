import { GoldridrEmail, type EmailContent } from "./goldridr-email";
import { buildTemplateContext, stringValue } from "@/lib/notifications/template-context";
import type { EmailEditableContent } from "@/lib/notifications/template-types";
export function PaymentRefundEmail( { content }: { content: EmailContent } ) { return <GoldridrEmail content={ content } />; }
export function paymentRefundContent( payload: Record<string, unknown> ): EmailEditableContent {
  const reference = stringValue( payload.bookingReference ); const passenger = stringValue( payload.passengerName ) || "Passenger";
  const { payment } = buildTemplateContext( payload );
  const amount = payment.refundAmount || "your refund";
  const scope = payment.refundLegs ? ` for the ${ payment.refundLegs } of your round trip` : "";
  return { subject: `Refund issued for ${ reference }`, preview: `We refunded ${ amount }.`, heading: payment.fullyRefunded ? "Refund issued" : "Partial refund issued", message: `Hi ${ passenger }, we have refunded ${ amount }${ scope } on booking ${ reference }. Refunds usually reach your account within 5–10 business days, depending on your bank.`, footerNote: payment.fullyRefunded ? "Your booking has been cancelled and fully refunded." : "The rest of your booking is unchanged." };
}
