import { formatBookingStatus } from "@/lib/booking-status-label";
import { getBookingQrImageUrl, getBookingVerifyUrl } from "@/lib/booking-qr";
import { SMS_SUPPORT_EMAIL } from "@/lib/sms-consent-copy";

// Single canonical variable context shared by code defaults and admin overrides.
// Formatting lives here so email and SMS render from one source of truth.

export interface TemplateContext {
  booking: { reference: string; status: string; statusLabel: string };
  rider: { name: string; email: string; phone: string };
  trip: {
    type: string;
    serviceLabel: string;
    date: string;
    time: string;
    pickup: string;
    dropoff: string;
    passengers: string;
    flightNumber: string;
    terminal: string;
    duration: string;
    estimatedTotal: string;
    notes: string;
    /** "Outbound leg" or "Return leg" when the message is about one leg of a round trip. */
    leg: string;
    /** " (return leg)" style suffix for one-line messages; empty for whole bookings. */
    legNote: string;
  };
  /** The return leg of a round trip; every field is empty for one-way bookings. */
  returnTrip: { date: string; time: string; pickup: string; dropoff: string; flightNumber: string; statusLabel: string; summary: string };
  /** Payment and refund amounts for payment notifications; empty otherwise. */
  payment: { amount: string; method: string; reference: string; refundAmount: string; refundedTotal: string; refundLegs: string; fullyRefunded: boolean };
  /** Invoice details for invoice emails; empty otherwise. */
  invoice: { number: string; amount: string; dueDate: string; issued: string; status: string };
  chauffeur: { name: string };
  links: { payment: string; booking: string; verify: string; qrImage: string };
  company: { name: string; supportEmail: string; appUrl: string };
  pin: string;
  reminderHours: string;
  message: string;
  subject: string;
  legacy: Record<string, string>;
}

export interface TemplateContextOptions {
  appUrl?: string;
  companyName?: string;
  supportEmail?: string;
}

const DEFAULT_COMPANY_NAME = "Goldridr";
const FALLBACK_APP_URL = process.env.APP_URL?.trim() || "http://localhost:3000";

export const TEMPLATE_VARIABLE_PATTERN = /\{\{\s*([\w.]+)\s*\}\}/g;

export function stringValue( value: unknown ): string {
  if ( typeof value === "string" ) return value.trim();
  if ( typeof value === "number" ) return String( value );
  return "";
}

export function numberValue( value: unknown ): number | undefined {
  if ( typeof value === "number" && Number.isFinite( value ) ) return value;
  const parsed = Number( value );
  return Number.isFinite( parsed ) ? parsed : undefined;
}

export function formatBookingDate( value: unknown ): string {
  const date = stringValue( value );
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec( date );
  if ( !match ) return date;
  return new Intl.DateTimeFormat( "en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  } ).format( new Date( Date.UTC( Number( match[ 1 ] ), Number( match[ 2 ] ) - 1, Number( match[ 3 ] ) ) ) );
}

export function formatBookingTime( value: unknown ): string {
  const time = stringValue( value );
  const match = /^(\d{1,2}):(\d{2})/.exec( time );
  if ( !match ) return time;
  const hours = Number( match[ 1 ] );
  return `${ hours % 12 || 12 }:${ match[ 2 ] } ${ hours >= 12 ? "PM" : "AM" }`;
}

export function formatCurrency( value: unknown ): string {
  const amount = numberValue( value );
  if ( amount === undefined ) return "";
  return new Intl.NumberFormat( "en-US", { style: "currency", currency: "USD" } ).format( amount );
}

export function tripTypeLabel( value: unknown ): string {
  switch ( stringValue( value ).toLowerCase() ) {
    case "airport":
      return "Airport transfer";
    case "hourly":
      return "Hourly service";
    case "city":
    case "town":
      return "Around town";
    default:
      return stringValue( value ) || "Chauffeur service";
  }
}

export function tripDurationLabel( payload: Record<string, unknown> ): string {
  const tripDetails = payload.tripDetails && typeof payload.tripDetails === "object"
    ? payload.tripDetails as Record<string, unknown>
    : {};
  const isHourly = stringValue( payload.tripType ).toLowerCase() === "hourly";
  if ( !isHourly ) return "";
  const durationMinutes = numberValue( payload.duration );
  const hours = numberValue( tripDetails.durationHours )
    ?? numberValue( tripDetails.duration )
    ?? ( durationMinutes ? durationMinutes / 60 : undefined );
  if ( !hours ) return "";
  return `${ hours } ${ hours === 1 ? "hour" : "hours" }`;
}

function tripDetailsOf( payload: Record<string, unknown> ): Record<string, unknown> {
  return payload.tripDetails && typeof payload.tripDetails === "object"
    ? payload.tripDetails as Record<string, unknown>
    : {};
}

function paymentOf( payload: Record<string, unknown> ): TemplateContext[ "payment" ] {
  const value = payload.payment && typeof payload.payment === "object" ? payload.payment as Record<string, unknown> : {};
  const currency = stringValue( value.currency ) || "USD";
  const money = ( cents: unknown ) => {
    const amount = Number( cents );
    return Number.isFinite( amount ) && cents !== undefined && cents !== null && cents !== ""
      ? new Intl.NumberFormat( "en-US", { style: "currency", currency } ).format( amount / 100 )
      : "";
  };
  const legs = Array.isArray( value.refundLegs ) ? value.refundLegs.map( String ) : [];
  const method = stringValue( value.method ).replaceAll( "_", " " );
  const last4 = stringValue( value.cardLast4 );
  return {
    amount: money( value.amountCents ),
    method: last4 ? `${ method } ending ${ last4 }` : method,
    reference: stringValue( value.transactionReference ),
    refundAmount: money( value.refundAmountCents ),
    refundedTotal: money( value.refundedCents ),
    refundLegs: legs.length ? `${ legs.join( " and " ) } leg${ legs.length > 1 ? "s" : "" }` : "",
    fullyRefunded: value.fullyRefunded === true,
  };
}

function invoiceOf( payload: Record<string, unknown> ): TemplateContext[ "invoice" ] {
  const value = payload.invoice && typeof payload.invoice === "object" ? payload.invoice as Record<string, unknown> : {};
  const cents = Number( value.amountCents );
  return {
    number: stringValue( value.number ),
    amount: Number.isFinite( cents ) && value.amountCents !== undefined
      ? new Intl.NumberFormat( "en-US", { style: "currency", currency: stringValue( value.currency ) || "USD" } ).format( cents / 100 )
      : "",
    dueDate: value.dueDate ? formatBookingDate( value.dueDate ) : "",
    issued: value.issued ? formatBookingDate( value.issued ) : "",
    status: stringValue( value.status ).replaceAll( "_", " " ),
  };
}

function returnTripOf( payload: Record<string, unknown> ): TemplateContext[ "returnTrip" ] {
  const value = payload.returnLeg && typeof payload.returnLeg === "object" ? payload.returnLeg as Record<string, unknown> : null;
  if ( !value ) return { date: "", time: "", pickup: "", dropoff: "", flightNumber: "", statusLabel: "", summary: "" };
  const details = value.tripDetails && typeof value.tripDetails === "object" ? value.tripDetails as Record<string, unknown> : {};
  const date = formatBookingDate( value.date );
  const time = formatBookingTime( value.time );
  const status = stringValue( value.status );
  const statusLabel = status ? formatBookingStatus( status ) : "";
  const cancelled = [ "cancelled", "rejected" ].includes( status );
  return {
    date,
    time,
    pickup: stringValue( details.pickupLocation || details.pickup ),
    dropoff: stringValue( details.dropoffLocation || details.destination ),
    flightNumber: stringValue( details.flightNumber ),
    statusLabel,
    summary: `Return trip: ${ [ date, time ].filter( Boolean ).join( " at " ) }${ cancelled ? ` (${ statusLabel.toLowerCase() })` : "" }.`,
  };
}

export function buildTemplateContext(
  payload: Record<string, unknown>,
  options: TemplateContextOptions = {}
): TemplateContext {
  const tripDetails = tripDetailsOf( payload );
  const reference = stringValue( payload.bookingReference );
  const status = stringValue( payload.status );
  const appUrl = ( options.appUrl || stringValue( payload.appUrl ) || FALLBACK_APP_URL ).replace( /\/$/, "" );
  const email = stringValue( payload.passengerEmail );
  const date = formatBookingDate( payload.date );
  const time = formatBookingTime( payload.time );
  const serviceLabel = tripTypeLabel( payload.tripType );
  const statusLabel = status ? formatBookingStatus( status ) : "";
  const pickup = stringValue( tripDetails.pickupLocation || tripDetails.pickup );
  const dropoff = stringValue( tripDetails.dropoffLocation || tripDetails.destination );
  const passengers = stringValue( tripDetails.passengers );
  const flightNumber = stringValue( tripDetails.flightNumber );
  const terminal = stringValue( tripDetails.terminal );
  const duration = tripDurationLabel( payload );
  const estimatedTotal = formatCurrency( tripDetails.estimatedTotal ?? tripDetails.estimatedPrice );
  const notes = stringValue( payload.notes );
  const passengerName = stringValue( payload.passengerName );
  const chauffeurName = stringValue( payload.chauffeurName );
  const paymentUrl = stringValue( payload.paymentUrl );
  const pin = stringValue( payload.pin );
  const reminderHours = stringValue( payload.reminderHours );
  const messageValue = stringValue( payload.message );
  const subjectValue = stringValue( payload.subject );
  const leg = stringValue( payload.leg );
  const legLabel = leg === "return" ? "Return leg" : leg === "outbound" ? "Outbound leg" : "";
  const returnTrip = returnTripOf( payload );

  const legacy: Record<string, string> = {
    bookingReference: reference,
    passengerName,
    passengerEmail: email,
    passengerPhone: stringValue( payload.passengerPhone ),
    date,
    time,
    tripType: stringValue( payload.tripType ),
    status,
    statusLabel,
    chauffeurName,
    pin,
    reminderHours,
    message: messageValue,
    subject: subjectValue,
    paymentUrl,
    appUrl,
    "tripDetails.pickupLocation": pickup,
    "tripDetails.dropoffLocation": dropoff,
    "tripDetails.flightNumber": flightNumber,
    "tripDetails.terminal": terminal,
    "tripDetails.passengers": passengers,
    "tripDetails.estimatedTotal": estimatedTotal,
    "tripDetails.durationHours": stringValue( tripDetails.durationHours ),
  };

  return {
    booking: { reference, status, statusLabel },
    rider: { name: passengerName, email, phone: stringValue( payload.passengerPhone ) },
    trip: { type: stringValue( payload.tripType ), serviceLabel, date, time, pickup, dropoff, passengers, flightNumber, terminal, duration, estimatedTotal, notes, leg: legLabel, legNote: legLabel ? ` (${ legLabel.toLowerCase() })` : "" },
    returnTrip,
    payment: paymentOf( payload ),
    invoice: invoiceOf( payload ),
    chauffeur: { name: chauffeurName },
    links: {
      payment: paymentUrl,
      booking: `${ appUrl }/admin/bookings`,
      verify: reference && email ? getBookingVerifyUrl( appUrl, reference, email ) : "",
      qrImage: reference && email ? getBookingQrImageUrl( appUrl, reference, email ) : "",
    },
    company: {
      name: options.companyName || DEFAULT_COMPANY_NAME,
      supportEmail: options.supportEmail || SMS_SUPPORT_EMAIL,
      appUrl,
    },
    pin,
    reminderHours,
    message: messageValue,
    subject: subjectValue,
    legacy,
  };
}

export function buildVariableLookup( context: TemplateContext ): Record<string, string> {
  const lookup: Record<string, string> = {};
  const walk = ( value: unknown, prefix: string ) => {
    if ( value && typeof value === "object" && !Array.isArray( value ) ) {
      for ( const [ key, nested ] of Object.entries( value as Record<string, unknown> ) ) {
        if ( key === "legacy" ) continue;
        walk( nested, prefix ? `${ prefix }.${ key }` : key );
      }
      return;
    }
    if ( prefix ) lookup[ prefix ] = value == null ? "" : String( value );
  };
  walk( context, "" );
  for ( const [ key, value ] of Object.entries( context.legacy ) ) {
    if ( !( key in lookup ) ) lookup[ key ] = value;
  }
  return lookup;
}

export function renderTemplate( template: string, context: TemplateContext ): string {
  const lookup = buildVariableLookup( context );
  return template.replace( TEMPLATE_VARIABLE_PATTERN, ( _match, name: string ) => {
    if ( Object.prototype.hasOwnProperty.call( lookup, name ) ) return lookup[ name ];
    console.warn( `[templates] Unknown variable {{ ${ name } }}` );
    return "";
  } );
}

export function renderHtmlTemplate( template: string, context: TemplateContext ): string {
  const lookup = buildVariableLookup( context );
  return template.replace( TEMPLATE_VARIABLE_PATTERN, ( _match, name: string ) => {
    if ( !Object.prototype.hasOwnProperty.call( lookup, name ) ) {
      console.warn( `[templates] Unknown variable {{ ${ name } }}` );
      return "";
    }
    return String( lookup[ name ] )
      .replaceAll( "&", "&amp;" )
      .replaceAll( "<", "&lt;" )
      .replaceAll( ">", "&gt;" )
      .replaceAll( '"', "&quot;" )
      .replaceAll( "'", "&#39;" );
  } );
}

export function extractVariables( template: string ): string[] {
  const found = new Set<string>();
  for ( const match of template.matchAll( TEMPLATE_VARIABLE_PATTERN ) ) found.add( match[ 1 ] );
  return [ ...found ];
}
