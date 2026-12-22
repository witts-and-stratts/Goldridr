import { NextResponse } from "next/server";
import { getAppUrl } from "@/lib/admin-settings";
import { getRequestSession } from "@/lib/driver-auth";
import { issuePaymentLink } from "@/lib/payments/repository";
import { getBookingByReference } from "@/lib/pocketbase/repository";
import { resendPocketBaseBookingEmail } from "@/lib/pocketbase/notifications";

export async function POST( request: Request, { params }: { params: Promise<{ reference: string }> } ) {
  const session = await getRequestSession( request );
  if ( !session ) return NextResponse.json( { success: false, error: "Unauthenticated" }, { status: 401 } );
  if ( session.role !== "admin" ) return NextResponse.json( { success: false, error: "Forbidden" }, { status: 403 } );

  const booking = await getBookingByReference( ( await params ).reference );
  if ( !booking ) return NextResponse.json( { success: false, error: "Booking not found" }, { status: 404 } );
  if ( !booking.email?.trim() ) return NextResponse.json( { success: false, error: "This booking has no email address" }, { status: 409 } );

  try {
    // The payment link can't be recovered from its stored hash, so a resent "Booking request received" carries a fresh one.
    let payment: { paymentUrl: string; holdExpiresAt: string } | undefined;
    if ( booking.status === "pending_payment" ) {
      const link = await issuePaymentLink( booking.bookingReference || booking.reference );
      if ( link.kind === "issued" ) payment = { paymentUrl: `${ ( await getAppUrl() ).replace( /\/$/, "" ) }/pay/${ encodeURIComponent( link.token ) }`, holdExpiresAt: link.holdExpiresAt };
    }
    const result = await resendPocketBaseBookingEmail( session, booking, payment );
    return NextResponse.json( { success: true, ...result } );
  } catch ( error ) {
    console.error( "Unable to resend booking email", error );
    return NextResponse.json( { success: false, error: error instanceof Error ? error.message : "Unable to resend email" }, { status: 500 } );
  }
}
