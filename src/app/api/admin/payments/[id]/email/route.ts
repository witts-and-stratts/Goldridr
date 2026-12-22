import { NextResponse } from "next/server";
import z from "zod/v4";
import { isAdmin } from "@/lib/auth";
import { getRequestSession } from "@/lib/driver-auth";
import { emailPaymentReceipt, paymentReceiptDefaults, receiptFilename, RECEIPT_STATUSES } from "@/lib/payment-email";
import { paymentForId } from "@/lib/payments/repository";
import { getBookingByReference } from "@/lib/pocketbase/repository";

const EmailReceiptSchema = z.object( {
  to: z.email( "Enter a valid email address" ),
  subject: z.string().trim().max( 200 ).optional(),
  message: z.string().trim().max( 5000 ).optional(),
} );

async function load( request: Request, params: Promise<{ id: string }> ) {
  const session = await getRequestSession( request );
  if ( !session ) return { error: NextResponse.json( { success: false, error: "Unauthenticated" }, { status: 401 } ) };
  if ( !isAdmin( session ) ) return { error: NextResponse.json( { success: false, error: "Forbidden" }, { status: 403 } ) };
  const id = Number( ( await params ).id );
  const payment = Number.isInteger( id ) && id > 0 ? await paymentForId( id ) : undefined;
  const booking = payment ? await getBookingByReference( payment.bookingReference ) : undefined;
  if ( !payment || !booking ) return { error: NextResponse.json( { success: false, error: "Payment not found" }, { status: 404 } ) };
  if ( !RECEIPT_STATUSES.has( payment.status ) ) return { error: NextResponse.json( { success: false, error: "Only completed payments have a receipt" }, { status: 409 } ) };
  return { payment, booking };
}

export async function GET( request: Request, { params }: { params: Promise<{ id: string }> } ) {
  const loaded = await load( request, params );
  if ( "error" in loaded ) return loaded.error;
  return NextResponse.json( { success: true, to: loaded.booking.email, attachment: receiptFilename( loaded.payment ), email: await paymentReceiptDefaults( loaded.payment, loaded.booking ) } );
}

export async function POST( request: Request, { params }: { params: Promise<{ id: string }> } ) {
  const parsed = EmailReceiptSchema.safeParse( await request.json().catch( () => null ) );
  if ( !parsed.success ) return NextResponse.json( { success: false, error: parsed.error.issues[ 0 ]?.message || "Validation failed" }, { status: 400 } );
  const loaded = await load( request, params );
  if ( "error" in loaded ) return loaded.error;
  try {
    const result = await emailPaymentReceipt( loaded.payment, loaded.booking, parsed.data );
    if ( result.rejected.length ) return NextResponse.json( { success: false, error: `The mail server rejected ${ result.rejected.join( ", " ) }` }, { status: 502 } );
    return NextResponse.json( { success: true, to: parsed.data.to, messageId: result.messageId } );
  } catch ( error ) {
    return NextResponse.json( { success: false, error: error instanceof Error ? error.message : "Failed to send receipt" }, { status: 502 } );
  }
}
