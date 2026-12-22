import { GoldridrEmail, type EmailContent } from "./goldridr-email";
import { stringValue } from "@/lib/notifications/template-context";
import type { EmailEditableContent } from "@/lib/notifications/template-types";
export function PaymentFailedEmail( { content }: { content: EmailContent } ) { return <GoldridrEmail content={ content } />; }
export function paymentFailedContent( payload: Record<string, unknown> ): EmailEditableContent {
  const reference = stringValue( payload.bookingReference ); const passenger = stringValue( payload.passengerName ) || "Passenger";
  return { subject: `Payment for ${ reference } did not go through`, preview: "Your payment was not completed.", heading: "Payment not completed", message: `Hi ${ passenger }, your payment for booking ${ reference } did not go through and you have not been charged. Use the payment link in your booking email to try again or choose another method before your hold expires.`, footerNote: "Need help? Reply to this email and our team will assist." };
}
