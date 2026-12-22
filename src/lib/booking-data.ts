import { zonedDateTimeToDate } from "@/lib/notifications/time";
import type { BookingRecord } from "@/lib/pocketbase/repository";
import { getNotificationTimeZone } from "@/lib/admin-settings";
import type { BookingData, BookingLegData, BookingResponses } from "@/types/booking";
import { rideView } from "@/lib/booking-legs";

function parseTripDetails( tripDetails: string ): Record<string, unknown> {
  try {
    const parsed = JSON.parse( tripDetails );
    return parsed && typeof parsed === "object" && !Array.isArray( parsed ) ? parsed as Record<string, unknown> : {};
  } catch {
    return {};
  }
}

function formatCurrency( value: unknown ): string | undefined {
  if ( value === null || value === undefined || value === "" ) return undefined;
  const numeric = typeof value === "number" ? value : Number( value );
  if ( Number.isFinite( numeric ) ) {
    return new Intl.NumberFormat( "en-US", {
      style: "currency",
      currency: "USD",
    } ).format( numeric );
  }
  return String( value );
}

function formatDistance( value: unknown ): string | undefined {
  if ( value === null || value === undefined || value === "" ) return undefined;
  if ( typeof value === "number" ) {
    return `${ value } miles`;
  }
  return String( value );
}

function formatDuration( booking: BookingRecord, tripDetails: Record<string, unknown> ): string {
  const explicit = tripDetails.estimatedDuration || tripDetails.duration;
  if ( typeof explicit === "string" && explicit.trim() ) return explicit;
  if ( typeof explicit === "number" && Number.isFinite( explicit ) ) return `${ explicit } mins`;
  if ( typeof tripDetails.durationHours === "number" && Number.isFinite( tripDetails.durationHours ) ) {
    return `${ tripDetails.durationHours } hours`;
  }
  return `${ booking.duration } mins`;
}

export function bookingRecordToResponses( booking: BookingRecord ): BookingResponses {
  const tripDetails = parseTripDetails( booking.tripDetails );

  return {
    pickup: String( tripDetails.pickupLocation || tripDetails.pickup || "" ) || undefined,
    destination: String( tripDetails.dropoffLocation || tripDetails.destination || "" ) || undefined,
    booking_type: booking.tripType,
    estimated_distance: formatDistance( tripDetails.estimatedDistance ),
    estimated_price: formatCurrency( tripDetails.estimatedPrice ?? tripDetails.estimatedTotal ),
    estimated_total: formatCurrency( tripDetails.estimatedTotal ?? tripDetails.estimatedPrice ),
    passengers: tripDetails.passengers !== undefined && tripDetails.passengers !== null
      ? String( tripDetails.passengers )
      : undefined,
    flight_number: tripDetails.flightNumber ? String( tripDetails.flightNumber ) : undefined,
    terminal: tripDetails.terminal ? String( tripDetails.terminal ) : undefined,
    duration: formatDuration( booking, tripDetails ),
    notes: booking.notes || undefined,
    booking_reference: booking.reference,
  };
}

function legTimes( booking: BookingRecord ) {
  const startDate = zonedDateTimeToDate( booking.date, booking.time );
  return { start: startDate.toISOString(), end: new Date( startDate.getTime() + booking.duration * 60_000 ).toISOString() };
}

function returnTripData( booking: BookingRecord ): BookingLegData | undefined {
  if ( booking.leg || !booking.returnLeg ) return undefined;
  const ride = rideView( booking, "return" );
  if ( !ride ) return undefined;
  return { reference: ride.reference, status: ride.status, ...legTimes( ride ), responses: bookingRecordToResponses( ride ) };
}

export async function bookingRecordToBookingData( booking: BookingRecord ): Promise<BookingData> {
  const tripDetails = parseTripDetails( booking.tripDetails );
  const startDate = zonedDateTimeToDate( booking.date, booking.time );
  const start = startDate.toISOString();
  const end = new Date( startDate.getTime() + booking.duration * 60_000 ).toISOString();

  return {
    uid: booking.reference,
    reference: booking.reference,
    status: booking.status,
    title: `GoldRidr booking ${ booking.reference }`,
    start,
    end,
    attendees: [
      {
        name: booking.name,
        email: booking.email,
        timeZone: await getNotificationTimeZone(),
      },
    ],
    responses: bookingRecordToResponses( booking ),
    metadata: {
      ...tripDetails,
      bookingReference: booking.reference,
      chauffeurId: booking.chauffeurId ?? null,
      status: booking.status,
      createdAt: booking.createdAt,
    },
    returnTrip: returnTripData( booking ),
  };
}
