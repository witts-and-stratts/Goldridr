import { NextResponse } from "next/server";
import { isAdmin } from "@/lib/auth";
import { getRequestSession } from "@/lib/driver-auth";
import { getInvoiceByReferenceOrNumber } from "@/lib/invoices";
import { issuePaymentLink } from "@/lib/payments/repository";

type PayLinkResult = { ok: true; url: string; holdExpiresAt: string } | { ok: false; error: string; status: number };

async function createPayLink( request: Request, reference: string ): Promise<PayLinkResult> {
  const session = await getRequestSession( request );
  if ( !session ) return { ok: false, error: "Unauthenticated", status: 401 };
  if ( !isAdmin( session ) ) return { ok: false, error: "Forbidden", status: 403 };

  const invoice = await getInvoiceByReferenceOrNumber( reference );
  if ( !invoice ) return { ok: false, error: "Invoice not found", status: 404 };
  if ( !invoice.bookingReference ) return { ok: false, error: "Only trip invoices can be paid online", status: 409 };

  const result = await issuePaymentLink( invoice.bookingReference );
  if ( result.kind === "not_found" ) return { ok: false, error: "Booking not found", status: 404 };
  if ( result.kind !== "issued" ) return { ok: false, error: "This booking is no longer awaiting payment", status: 409 };
  return { ok: true, url: `${ new URL( request.url ).origin }/pay/${ encodeURIComponent( result.token ) }`, holdExpiresAt: result.holdExpiresAt };
}

const escapeHtml = ( text: string ) => text.replace( /[&<>"']/g, char => `&#${ char.charCodeAt( 0 ) };` );

// GET backs the "Pay online" menu link (target=_blank) so the checkout opens in a real new tab
// without popup blocking; it issues a fresh link and redirects to it.
export async function GET( request: Request, { params }: { params: Promise<{ reference: string }> } ) {
  const result = await createPayLink( request, ( await params ).reference );
  if ( result.ok ) return NextResponse.redirect( result.url, { status: 303, headers: { "Cache-Control": "no-store" } } );
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Payment link unavailable</title><meta name="viewport" content="width=device-width,initial-scale=1"></head><body style="margin:0;min-height:100vh;display:grid;place-items:center;background:#1c1b19;color:#f4f1ec;font:15px/1.6 system-ui,sans-serif"><main style="max-width:28rem;padding:2rem;text-align:center"><h1 style="font-size:1.25rem;font-weight:500;margin:0 0 .5rem">Payment link unavailable</h1><p style="margin:0;color:#a8a29a">${ escapeHtml( result.error ) }</p></main></body></html>`;
  return new NextResponse( html, { status: result.status, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" } } );
}

export async function POST( request: Request, { params }: { params: Promise<{ reference: string }> } ) {
  const result = await createPayLink( request, ( await params ).reference );
  if ( !result.ok ) return NextResponse.json( { success: false, error: result.error }, { status: result.status } );
  return NextResponse.json( { success: true, url: result.url, holdExpiresAt: result.holdExpiresAt } );
}
