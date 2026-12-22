// Automatic messages sent to riders, each switchable per channel in Settings.
// Manual messages and manual pickup reminders are always sent on the channels
// the admin picks, so they are not listed here.

export type CustomerChannel = "email" | "sms";

export const CUSTOMER_NOTIFICATION_EVENTS = [
  { key: "booking_received", label: "Booking received", description: "Booking request with the payment link and pickup PIN.", channels: [ "email", "sms" ] },
  { key: "payment_reminder", label: "Payment reminder", description: "Text sent an hour after booking while payment is still outstanding.", channels: [ "sms" ] },
  { key: "payment_received", label: "Payment received", description: "Receipt for a completed card, wallet or verified Zelle payment.", channels: [ "email", "sms" ] },
  { key: "payment_failed", label: "Payment failed", description: "A card or wallet payment was declined or failed.", channels: [ "email", "sms" ] },
  { key: "hold_expired", label: "Reservation expired", description: "The payment hold ran out or a Zelle payment could not be verified.", channels: [ "email", "sms" ] },
  { key: "booking_confirmed", label: "Booking confirmed", description: "The booking is confirmed after payment or by an admin.", channels: [ "email", "sms" ] },
  { key: "booking_cancelled", label: "Cancellation", description: "The booking, or one leg of a round trip, was cancelled or rejected.", channels: [ "email", "sms" ] },
  { key: "refund_issued", label: "Refund issued", description: "A full or partial refund, with any legs it cancelled.", channels: [ "email", "sms" ] },
  { key: "status_updates", label: "Other status changes", description: "In progress, completed and any other status change.", channels: [ "email", "sms" ] },
] as const satisfies ReadonlyArray<{ key: string; label: string; description: string; channels: readonly CustomerChannel[] }>;

export type CustomerNotificationEvent = ( typeof CUSTOMER_NOTIFICATION_EVENTS )[number]["key"];

export type CustomerNotificationSettings = Record<CustomerNotificationEvent, Record<CustomerChannel, boolean>>;

export function defaultCustomerNotificationSettings(): CustomerNotificationSettings {
  const settings = {} as CustomerNotificationSettings;
  for ( const event of CUSTOMER_NOTIFICATION_EVENTS ) {
    const channels = event.channels as readonly CustomerChannel[];
    settings[ event.key ] = { email: channels.includes( "email" ), sms: channels.includes( "sms" ) };
  }
  // The confirmation text already tells the rider the booking is paid for.
  settings.payment_received.sms = false;
  return settings;
}

/** Merges stored settings over the defaults, ignoring unknown events and channels an event does not support. */
export function normalizeCustomerNotificationSettings( value: unknown ): CustomerNotificationSettings {
  const settings = defaultCustomerNotificationSettings();
  const stored = value && typeof value === "object" ? value as Record<string, unknown> : {};
  for ( const event of CUSTOMER_NOTIFICATION_EVENTS ) {
    const entry = stored[ event.key ];
    if ( !entry || typeof entry !== "object" ) continue;
    for ( const channel of event.channels as readonly CustomerChannel[] ) {
      const flag = ( entry as Record<string, unknown> )[ channel ];
      if ( typeof flag === "boolean" ) settings[ event.key ][ channel ] = flag;
    }
  }
  return settings;
}

/** Which event a booking status message belongs to. */
export function bookingStatusEvent( status: string ): CustomerNotificationEvent {
  const value = status.toLowerCase();
  if ( value === "confirmed" || value === "accepted" ) return "booking_confirmed";
  if ( value === "cancelled" || value === "rejected" ) return "booking_cancelled";
  if ( value === "payment_expired" ) return "hold_expired";
  return "status_updates";
}
