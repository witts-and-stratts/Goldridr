import { GoldridrEmail, type EmailContent } from "./goldridr-email";
import { stringValue } from "@/lib/notifications/template-context";
import type { EmailEditableContent } from "@/lib/notifications/template-types";
export function BookingStatusExpiredEmail( { content }: { content: EmailContent } ) { return <GoldridrEmail content={ content } />; }
export function bookingStatusExpiredContent( payload: Record<string, unknown> ): EmailEditableContent {
  const reference = stringValue( payload.bookingReference ); const passenger = stringValue( payload.passengerName ) || "Passenger";
  return { subject: `Reservation ${ reference } expired`, preview: "Your chauffeur hold has been released.", heading: "Reservation expired", message: `Hi ${ passenger }, we did not receive a confirmed payment for booking ${ reference } in time, so the chauffeur we were holding has been released. You are welcome to book again.`, footerNote: "If you already paid, reply to this email with your payment reference and we will sort it out.", ctaLabel: "Book again" };
}
