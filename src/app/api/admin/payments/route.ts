import { NextResponse } from "next/server";
import z from "zod/v4";
import { isAdmin } from "@/lib/auth";
import { getRequestSession } from "@/lib/driver-auth";
import {
  createPayment,
  deletePayment,
  getAllBookings,
  getAllPayments,
  updatePayment,
} from "@/lib/pocketbase/repository";
import { bookingCharges, isLegActive, rideView } from "@/lib/booking-legs";
import { getBookingByReference } from "@/lib/pocketbase/repository";
import { createPocketBaseBookingStatusUpdate, createPocketBasePaymentStatusUpdate } from "@/lib/pocketbase/notifications";
import { cancelPaymentReminder, paymentForId } from "@/lib/payments/repository";

/**
 * Manually recorded payments go through the same notifications as online ones:
 * an admin alert plus the rider's receipt (or failure/refund message), and the
 * booking confirmation when recording the payment confirmed the booking.
 */
async function notifyRecordedPayment( id: number, previousStatus: string | null, bookingStatusBefore: string | null ) {
  try {
    const payment = await paymentForId( id );
    if ( !payment || payment.status === previousStatus ) return;
    const booking = await getBookingByReference( payment.bookingReference );
    if ( booking && booking.status !== bookingStatusBefore ) {
      if ( booking.status === "confirmed" ) await cancelPaymentReminder( booking.reference );
      await createPocketBaseBookingStatusUpdate( booking );
    }
    await createPocketBasePaymentStatusUpdate( payment, booking );
  } catch ( error ) {
    console.error( `Unable to send notifications for recorded payment ${ id }`, error );
  }
}

const PaymentStatus = z.enum( [ "pending", "awaiting_verification", "paid", "refunded", "failed", "expired" ] );
const PaymentMethod = z.enum( [ "card", "zelle", "cash", "bank_transfer", "other" ] );

const CreatePaymentSchema = z.object( {
  bookingReference: z.string().min( 1 ),
  amountCents: z.number().int().nonnegative(),
  currency: z.string().length( 3 ).optional().default( "USD" ),
  method: PaymentMethod,
  status: PaymentStatus,
  transactionReference: z.string().trim().max( 120 ).nullable().optional(),
  notes: z.string().trim().max( 1000 ).nullable().optional(),
} );

const UpdatePaymentSchema = z.object( {
  id: z.number().int().positive(),
  amountCents: z.number().int().nonnegative().optional(),
  method: PaymentMethod.optional(),
  status: PaymentStatus.optional(),
  transactionReference: z.string().trim().max( 120 ).nullable().optional(),
  notes: z.string().trim().max( 1000 ).nullable().optional(),
} );

async function requireAdmin( request: Request ) {
  const session = await getRequestSession( request );
  if ( !session ) {
    return NextResponse.json( { success: false, error: "Unauthenticated" }, { status: 401 } );
  }
  if ( !isAdmin( session ) ) {
    return NextResponse.json( { success: false, error: "Forbidden" }, { status: 403 } );
  }
  return null;
}

export async function GET( request: Request ) {
  try {
    const authError = await requireAdmin( request );
    if ( authError ) return authError;

    const [ payments, bookings ] = await Promise.all( [ getAllPayments(), getAllBookings() ] );
    const byReference = new Map( bookings.map( booking => [ booking.reference, booking ] ) );
    // What each leg was charged, so a refund can default to the price of the leg being cancelled.
    return NextResponse.json( {
      success: true,
      payments: payments.map( payment => {
        const booking = byReference.get( payment.bookingReference );
        const legs = booking?.returnLeg
          ? bookingCharges( booking ).legs.map( item => ( { leg: item.leg, chargedCents: item.chargedCents, date: rideView( booking, item.leg )?.date ?? "", time: rideView( booking, item.leg )?.time ?? "", active: isLegActive( booking, item.leg ) } ) )
          : [];
        return { ...payment, legs };
      } ),
    } );
  } catch ( error: unknown ) {
    const message = error instanceof Error ? error.message : "Failed to fetch payments";
    return NextResponse.json( { success: false, error: message }, { status: 500 } );
  }
}

export async function POST( request: Request ) {
  try {
    const authError = await requireAdmin( request );
    if ( authError ) return authError;

    const parsed = CreatePaymentSchema.safeParse( await request.json() );
    if ( !parsed.success ) {
      return NextResponse.json(
        { success: false, error: "Invalid payment", details: z.prettifyError( parsed.error ) },
        { status: 400 }
      );
    }

    const bookingStatusBefore = ( await getBookingByReference( parsed.data.bookingReference ) )?.status ?? null;
    const payment = await createPayment( parsed.data );
    await notifyRecordedPayment( payment.id, null, bookingStatusBefore );
    return NextResponse.json( { success: true, payment }, { status: 201 } );
  } catch ( error: unknown ) {
    const message = error instanceof Error ? error.message : "Failed to create payment";
    const status = message === "Booking not found"
      ? 404
      : message === "Cannot record a payment for a cancelled booking"
        ? 422
        : 500;
    return NextResponse.json( { success: false, error: message }, { status } );
  }
}

export async function PATCH( request: Request ) {
  try {
    const authError = await requireAdmin( request );
    if ( authError ) return authError;

    const parsed = UpdatePaymentSchema.safeParse( await request.json() );
    if ( !parsed.success ) {
      return NextResponse.json(
        { success: false, error: "Invalid payment update", details: z.prettifyError( parsed.error ) },
        { status: 400 }
      );
    }

    const { id, ...updates } = parsed.data;
    const before = await paymentForId( id );
    const bookingStatusBefore = before ? ( await getBookingByReference( before.bookingReference ) )?.status ?? null : null;
    if ( !await updatePayment( id, updates ) ) {
      return NextResponse.json( { success: false, error: "Payment not found" }, { status: 404 } );
    }
    await notifyRecordedPayment( id, before?.status ?? null, bookingStatusBefore );
    return NextResponse.json( { success: true } );
  } catch ( error: unknown ) {
    const message = error instanceof Error ? error.message : "Failed to update payment";
    const status = message === "Cannot record a payment for a cancelled booking" ? 422 : 500;
    return NextResponse.json( { success: false, error: message }, { status } );
  }
}

export async function DELETE( request: Request ) {
  try {
    const authError = await requireAdmin( request );
    if ( authError ) return authError;

    const id = Number( new URL( request.url ).searchParams.get( "id" ) );
    if ( !Number.isInteger( id ) || id <= 0 ) {
      return NextResponse.json( { success: false, error: "Invalid payment id" }, { status: 400 } );
    }
    if ( !await deletePayment( id ) ) {
      return NextResponse.json( { success: false, error: "Payment not found" }, { status: 404 } );
    }
    return NextResponse.json( { success: true } );
  } catch ( error: unknown ) {
    const message = error instanceof Error ? error.message : "Failed to delete payment";
    return NextResponse.json( { success: false, error: message }, { status: 500 } );
  }
}
