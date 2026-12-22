import { formatBookingStatus } from "@/lib/booking-status-label";
import {
  buildTemplateContext,
  formatBookingDate,
  formatBookingTime,
  formatCurrency,
  stringValue,
  tripDurationLabel,
  tripTypeLabel,
} from "@/lib/notifications/template-context";
import type { EmailEditableContent } from "@/lib/notifications/template-types";
import { bookingAssignmentAssignedContent } from "./booking-assignment-assigned";
import { bookingAssignmentUnassignedContent } from "./booking-assignment-unassigned";
import { bookingCreatedContent } from "./booking-created";
import { bookingDeletedContent } from "./booking-deleted";
import { bookingReminderContent } from "./booking-reminder";
import { bookingStatusConfirmedContent } from "./booking-status-confirmed";
import { bookingStatusUpdatedContent } from "./booking-status-updated";
import { bookingStatusCancelledContent } from "./booking-status-cancelled";
import { bookingStatusExpiredContent } from "./booking-status-expired";
import { paymentReceiptContent } from "./payment-receipt";
import { paymentFailedContent } from "./payment-failed";
import { paymentRefundContent } from "./payment-refund";
import { chauffeurAssignmentContent } from "./chauffeur-assignment";
import { chauffeurReminderContent } from "./chauffeur-reminder";
import { chauffeurUnassignedContent } from "./chauffeur-unassigned";
import { defaultContent } from "./default";
import { deliveryFailureContent } from "./delivery-failure";
import { invoiceContent } from "./invoice";

export interface BookingSummary {
  reference: string;
  statusLabel: string;
  service: string;
  date: string;
  time: string;
  pickup: string;
  dropoff?: string;
  passengers?: string;
  flightNumber?: string;
  terminal?: string;
  duration?: string;
  estimate?: string;
  estimateLabel?: string;
  notes?: string;
  /** Set when the email is about a single leg of a round trip. */
  leg?: string;
  returnTrip?: { date: string; time: string; pickup: string; dropoff: string; flightNumber: string; statusLabel: string };
}

export interface EmailLayout {
  appUrl: string;
  ctaUrl?: string;
  details?: Array<[ string, string ]>;
  booking?: BookingSummary;
}

export const RIDER_TRIP_EMAIL_TEMPLATES = new Set( [
  "booking_created",
  "payment_receipt",
  "payment_failed",
  "payment_refund",
  "booking_status",
  "booking_reminder",
  "booking_assignment",
  "booking_deleted",
  "manual_message",
] );

export function emailKey( templateId: string ): string {
  return templateId.split( ":" )[ 0 ];
}

export function emailVariant( templateId: string ): string {
  const parts = templateId.split( ":" );
  return parts.length > 1 ? parts.slice( 1 ).join( ":" ) : "";
}

function tripDetailsOf( payload: Record<string, unknown> ): Record<string, unknown> {
  return payload.tripDetails && typeof payload.tripDetails === "object"
    ? payload.tripDetails as Record<string, unknown>
    : {};
}

export function bookingContent(
  payload: Record<string, unknown>,
  reference: string,
  statusLabel: string
): BookingSummary {
  const tripDetails = tripDetailsOf( payload );
  const context = buildTemplateContext( payload );
  const roundTrip = Boolean( tripDetails.roundTrip ) || Boolean( context.returnTrip.date );
  const estimate = formatCurrency( tripDetails.estimatedTotal ?? tripDetails.estimatedPrice );
  return {
    reference,
    statusLabel,
    service: tripTypeLabel( payload.tripType ),
    date: formatBookingDate( payload.date ),
    time: formatBookingTime( payload.time ),
    pickup: stringValue( tripDetails.pickupLocation || tripDetails.pickup ) || "To be confirmed",
    dropoff: stringValue( tripDetails.dropoffLocation || tripDetails.destination ),
    passengers: stringValue( tripDetails.passengers ),
    flightNumber: stringValue( tripDetails.flightNumber ),
    terminal: stringValue( tripDetails.terminal ),
    duration: tripDurationLabel( payload ),
    // A return-leg ride carries no price of its own; the round trip total sits on the outbound leg.
    estimate,
    estimateLabel: roundTrip ? "Round trip total" : "Estimated total",
    notes: stringValue( payload.notes ),
    leg: context.trip.leg || undefined,
    returnTrip: context.returnTrip.date ? {
      date: context.returnTrip.date,
      time: context.returnTrip.time,
      pickup: context.returnTrip.pickup,
      dropoff: context.returnTrip.dropoff,
      flightNumber: context.returnTrip.flightNumber,
      statusLabel: context.returnTrip.statusLabel,
    } : undefined,
  };
}

export function isConfirmedStatus( status: string ): boolean {
  const normalized = status.toLowerCase();
  return normalized === "confirmed" || normalized === "accepted";
}

/** Which booking_status template variant a status uses, shared by email and SMS. */
export function bookingStatusVariant( status: string ): "confirmed" | "cancelled" | "expired" | "updated" {
  const normalized = status.toLowerCase();
  if ( isConfirmedStatus( normalized ) ) return "confirmed";
  if ( normalized === "cancelled" || normalized === "rejected" ) return "cancelled";
  if ( normalized === "payment_expired" ) return "expired";
  return "updated";
}

function paymentDetails( payload: Record<string, unknown>, kind: "receipt" | "refund" ): Array<[ string, string ]> {
  const { payment } = buildTemplateContext( payload );
  if ( kind === "refund" ) {
    return [
      [ "Refunded", payment.refundAmount ],
      payment.refundLegs ? [ "Cancelled", payment.refundLegs ] : null,
      payment.refundedTotal && payment.refundedTotal !== payment.refundAmount ? [ "Total refunded", payment.refundedTotal ] : null,
    ].filter( ( row ): row is [ string, string ] => Boolean( row && row[ 1 ] ) );
  }
  return [
    [ "Amount paid", payment.amount ],
    [ "Method", payment.method ],
    [ "Payment reference", payment.reference ],
  ].filter( ( row ): row is [ string, string ] => Boolean( row[ 1 ] ) );
}

export function emailLayout(
  templateId: string,
  payload: Record<string, unknown>,
  appUrl: string
): EmailLayout {
  const key = emailKey( templateId );
  const variant = emailVariant( templateId );
  const reference = stringValue( payload.bookingReference );
  const status = stringValue( payload.status ) ? formatBookingStatus( stringValue( payload.status ) ) : "";
  const dateTime = payload.date && payload.time ? `${ formatBookingDate( payload.date ) } at ${ formatBookingTime( payload.time ) }` : "";
  const layout: EmailLayout = { appUrl };

  switch ( key ) {
    case "booking_created": {
      layout.ctaUrl = stringValue( payload.paymentUrl );
      layout.booking = bookingContent( payload, reference, "Awaiting payment" );
      const pin = stringValue( payload.pin );
      if ( pin ) layout.details = [ [ "Your pickup PIN", pin ] ];
      return layout;
    }
    case "booking_status": {
      const resolved = variant || bookingStatusVariant( stringValue( payload.status ) );
      if ( resolved === "confirmed" ) {
        layout.booking = bookingContent( payload, reference, "Confirmed" );
        return layout;
      }
      if ( resolved === "cancelled" ) {
        layout.booking = bookingContent( payload, reference, "Cancelled" );
        return layout;
      }
      if ( resolved === "expired" ) {
        layout.ctaUrl = appUrl;
        layout.booking = bookingContent( payload, reference, "Expired" );
        return layout;
      }
      layout.details = [ [ "Pickup", dateTime ] ];
      layout.booking = bookingContent( payload, reference, status || "Updated" );
      return layout;
    }
    case "payment_receipt":
      layout.details = paymentDetails( payload, "receipt" );
      layout.booking = bookingContent( payload, reference, "Paid" );
      return layout;
    case "payment_failed":
      layout.booking = bookingContent( payload, reference, "Awaiting payment" );
      return layout;
    case "payment_refund":
      layout.details = paymentDetails( payload, "refund" );
      layout.booking = bookingContent( payload, reference, status || "Refunded" );
      return layout;
    case "booking_assignment": {
      const assigned = variant === "assigned" || ( !variant && [ "assigned", "reassigned" ].includes( stringValue( payload.action ) ) );
      layout.booking = bookingContent( payload, reference, assigned ? "Chauffeur assigned" : "Awaiting chauffeur" );
      return layout;
    }
    case "booking_deleted":
      layout.details = [ [ "Scheduled pickup", dateTime ] ];
      layout.booking = bookingContent( payload, reference, "Deleted" );
      return layout;
    case "booking_reminder":
      layout.details = [ [ "Reference", reference ] ];
      layout.booking = bookingContent( payload, reference, "Pickup reminder" );
      return layout;
    case "chauffeur_assignment":
      layout.ctaUrl = `${ appUrl }/admin/bookings`;
      layout.booking = bookingContent( payload, reference, "Assigned" );
      return layout;
    case "chauffeur_reminder":
      layout.ctaUrl = `${ appUrl }/admin/bookings`;
      layout.booking = bookingContent( payload, reference, "Pickup reminder" );
      return layout;
    case "delivery_failure":
      layout.ctaUrl = `${ appUrl }/admin/notifications`;
      return layout;
    case "invoice": {
      const { invoice } = buildTemplateContext( payload );
      const settled = invoice.status === "paid" || invoice.status === "refunded";
      layout.details = [
        [ "Invoice", invoice.number ],
        [ "Issued", invoice.issued ],
        [ settled ? "Total" : "Amount due", invoice.amount ],
        settled ? [ "Status", invoice.status.charAt( 0 ).toUpperCase() + invoice.status.slice( 1 ) ] : [ "Due", invoice.dueDate ],
        [ "Booking", reference ],
      ].filter( ( row ): row is [ string, string ] => Boolean( row[ 1 ] ) );
      return layout;
    }
    default:
      return layout;
  }
}

export function emailDefaultContent(
  templateId: string,
  payload: Record<string, unknown>
): EmailEditableContent {
  const key = emailKey( templateId );
  const variant = emailVariant( templateId );
  if ( key === "booking_created" ) return bookingCreatedContent( payload );
  if ( key === "booking_status" ) {
    const resolved = variant || bookingStatusVariant( stringValue( payload.status ) );
    if ( resolved === "confirmed" ) return bookingStatusConfirmedContent( payload );
    if ( resolved === "cancelled" ) return bookingStatusCancelledContent( payload );
    if ( resolved === "expired" ) return bookingStatusExpiredContent( payload );
    return bookingStatusUpdatedContent( payload );
  }
  if ( key === "payment_receipt" ) return paymentReceiptContent( payload );
  if ( key === "payment_failed" ) return paymentFailedContent( payload );
  if ( key === "payment_refund" ) return paymentRefundContent( payload );
  if ( key === "booking_assignment" ) return variant === "assigned" || ( !variant && [ "assigned", "reassigned" ].includes( stringValue( payload.action ) ) ) ? bookingAssignmentAssignedContent( payload ) : bookingAssignmentUnassignedContent( payload );
  if ( key === "booking_deleted" ) return bookingDeletedContent( payload );
  if ( key === "booking_reminder" ) return bookingReminderContent( payload );
  if ( key === "chauffeur_assignment" ) return chauffeurAssignmentContent( payload );
  if ( key === "chauffeur_unassigned" ) return chauffeurUnassignedContent( payload );
  if ( key === "chauffeur_reminder" ) return chauffeurReminderContent( payload );
  if ( key === "delivery_failure" ) return deliveryFailureContent( payload );
  if ( key === "invoice" ) return invoiceContent( payload );
  return defaultContent( payload );
}
