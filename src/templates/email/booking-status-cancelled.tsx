import { GoldridrEmail, type EmailContent } from "./goldridr-email";
import { stringValue } from "@/lib/notifications/template-context";
import type { EmailEditableContent } from "@/lib/notifications/template-types";
export function BookingStatusCancelledEmail( { content }: { content: EmailContent } ) { return <GoldridrEmail content={ content } />; }
export function bookingStatusCancelledContent( payload: Record<string, unknown> ): EmailEditableContent {
  const reference = stringValue( payload.bookingReference ); const passenger = stringValue( payload.passengerName ) || "Passenger";
  const leg = stringValue( payload.leg );
  const what = leg ? `the ${ leg } leg of your round trip ${ reference }` : `booking ${ reference }`;
  return { subject: leg ? `${ leg === "return" ? "Return" : "Outbound" } leg of ${ reference } cancelled` : `Booking ${ reference } cancelled`, preview: `We cancelled ${ what }.`, heading: leg ? "Leg cancelled" : "Booking cancelled", message: `Hi ${ passenger }, ${ what } has been cancelled.${ leg ? " The rest of your trip is unchanged." : "" } If a refund is due, you will receive a separate confirmation.`, footerNote: "If you did not expect this, reply to this email and our team will help." };
}
