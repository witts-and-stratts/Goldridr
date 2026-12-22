"use client";

import Link from "next/link";
import { toast } from "sonner";
import { AlertTriangle, ArrowRight, ArrowUpRight, Banknote, CalendarCheck, ChevronDown, Clock, Copy, CreditCard, Download, ExternalLink, FileJson, Fingerprint, Landmark, Mail, RotateCcw, Route, Undo2, UserRound, WalletCards, type LucideIcon } from "lucide-react";
import { siAmericanexpress, siApplepay, siCashapp, siDiscover, siMastercard, siPaypal, siStripe, siVenmo, siVisa, siZelle, type SimpleIcon } from "simple-icons";
import { Button } from "@/components/admin-ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/admin-ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";
import type { Payment } from "../types";
import { formatMethod, formatMoney, hasReceipt, isRefundable } from "../utils";
import { PaymentStatusBadge } from "./payment-status-badge";

interface PaymentTransactionDialogProps {
  payment: Payment | null;
  onClose: () => void;
  onRefund: ( payment: Payment ) => void;
  onEmailReceipt: ( payment: Payment ) => void;
}

function formatDate( value: string | null ) {
  if ( !value ) return "—";
  return new Date( value ).toLocaleString( "en-US", { dateStyle: "medium", timeStyle: "short" } );
}

function formatDay( value: string | null ) {
  return value ? new Date( value ).toLocaleDateString( "en-US", { dateStyle: "medium" } ) : "—";
}

function formatTime( value: string | null ) {
  return value ? new Date( value ).toLocaleTimeString( "en-US", { hour: "numeric", minute: "2-digit" } ) : undefined;
}

function processorResponse( value: unknown ) {
  if ( value === null || value === undefined ) return "";
  if ( typeof value === "object" && !Array.isArray( value ) && Object.keys( value as Record<string, unknown> ).length === 0 ) return "";
  return JSON.stringify( value, null, 2 ) || "";
}

const PROCESSOR_MARKS: Record<Payment["provider"], { label: string; icon: SimpleIcon | null }> = {
  stripe: { label: "Stripe", icon: siStripe },
  paypal: { label: "PayPal", icon: siPaypal },
  manual: { label: "Manual", icon: null },
};

function ProcessorMark( { provider }: { provider: Payment["provider"] } ) {
  const mark = PROCESSOR_MARKS[ provider ];
  return <span className="inline-flex h-9 shrink-0 items-center gap-2 rounded-md border bg-background px-2.5 text-sm font-medium text-foreground" aria-label={ `${ mark.label } processor` }>{ mark.icon ? <svg aria-hidden="true" viewBox="0 0 24 24" className="size-4" fill="currentColor"><path d={ mark.icon.path } /></svg> : <Landmark aria-hidden="true" className="size-4" /> }<span>{ mark.label }</span></span>;
}

function BrandGlyph( { icon }: { icon: SimpleIcon } ) {
  return <svg aria-hidden="true" viewBox="0 0 24 24" className="size-4 shrink-0" fill="currentColor"><path d={ icon.path } /></svg>;
}

function PaymentMethodValue( { payment }: { payment: Payment } ) {
  const brand = payment.cardBrand?.toLowerCase().replaceAll( /[\s-]+/g, "_" );
  const cardIcon = brand === "visa" ? siVisa : brand === "mastercard" ? siMastercard : [ "amex", "american_express" ].includes( brand || "" ) ? siAmericanexpress : brand === "discover" ? siDiscover : null;
  const methodIcon = payment.method === "zelle" ? siZelle : payment.method === "apple_pay" ? siApplepay : payment.method === "cash_app" ? siCashapp : payment.method === "venmo" ? siVenmo : payment.method === "card" ? cardIcon : null;
  const fallback = payment.method === "cash" ? <Banknote aria-hidden="true" className="size-4 shrink-0" /> : payment.method === "bank_transfer" ? <Landmark aria-hidden="true" className="size-4 shrink-0" /> : payment.method === "other" ? <WalletCards aria-hidden="true" className="size-4 shrink-0" /> : <CreditCard aria-hidden="true" className="size-4 shrink-0" />;
  return <span className="inline-flex items-center gap-2">{ methodIcon ? <BrandGlyph icon={ methodIcon } /> : fallback }<span>{ formatMethod( payment.method ) }</span></span>;
}

export function PaymentTransactionDialog( { payment, onClose, onRefund, onEmailReceipt }: PaymentTransactionDialogProps ) {
  const rawResponse = processorResponse( payment?.providerMetadata );

  return (
    <Dialog open={ Boolean( payment ) } onOpenChange={ open => { if ( !open ) onClose(); } }>
      <DialogContent className="flex max-h-[90vh] w-[calc(100%-2rem)] max-w-3xl flex-col gap-0 overflow-hidden p-0">
        { payment ? <>
          <DialogHeader className="border-b px-7 py-5 pr-16">
            <div className="flex items-center gap-4">
              <ProcessorMark provider={ payment.provider } />
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-3">
                  <DialogTitle>Payment transaction</DialogTitle>
                  <PaymentStatusBadge status={ payment.status } />
                </div>
                <DialogDescription className="mt-1">
                  Booking{ " " }
                  <Link href={ `/admin/bookings?ref=${ encodeURIComponent( payment.bookingReference ) }` } className="inline-flex items-center gap-0.5 text-foreground underline-offset-4 hover:underline">
                    { payment.bookingReference }<ArrowUpRight className="size-3.5 text-muted-foreground" aria-hidden />
                  </Link>
                  { " · " }{ payment.provider === "manual" ? "Recorded by hand" : `Processed by ${ PROCESSOR_MARKS[ payment.provider ].label }` }
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>

          <ScrollArea className="min-h-0 flex-1">
            <div className="divide-y px-7">
              <section className="py-6" aria-label="Transaction summary">
                <div className="flex flex-wrap items-end justify-between gap-4">
                  <div>
                    <p className="text-xs text-muted-foreground">Amount</p>
                    <p className="mt-1 font-display text-3xl tabular-nums">{ formatMoney( payment.amountCents, payment.currency ) }</p>
                  </div>
                  { payment.refundedCents > 0 ? (
                    <div className="text-right">
                      <p className="text-xs text-muted-foreground">Refunded</p>
                      <p className="mt-1 tabular-nums text-destructive">−{ formatMoney( payment.refundedCents, payment.currency ) }</p>
                      <p className="text-xs text-muted-foreground">Kept { formatMoney( payment.amountCents - payment.refundedCents, payment.currency ) }</p>
                    </div>
                  ) : null }
                </div>
                <dl className="mt-6 grid gap-x-6 gap-y-5 sm:grid-cols-2 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.5fr)_minmax(0,1fr)_minmax(0,1fr)]">
                  <Detail label="Method" value={ <PaymentMethodValue payment={ payment } /> } />
                  <Detail icon={ UserRound } label="Customer" value={ payment.customerName || "—" } secondary={ payment.customerEmail } />
                  <Detail icon={ CalendarCheck } label="Paid" value={ formatDay( payment.paidAt ) } secondary={ formatTime( payment.paidAt ) } />
                  <Detail icon={ Clock } label="Recorded" value={ formatDay( payment.createdAt ) } secondary={ formatTime( payment.createdAt ) } />
                </dl>
              </section>

              { payment.legs?.length ? (
                <Section icon={ Route } title="Round trip legs">
                  <div className="grid gap-3 sm:grid-cols-2">
                    { payment.legs.map( leg => {
                      const LegIcon = leg.leg === "outbound" ? ArrowRight : Undo2;
                      return (
                        <div key={ leg.leg } className="flex items-start gap-3 rounded-lg border p-4">
                          <span className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full bg-brand-soft text-brand"><LegIcon className="size-3.5" aria-hidden /></span>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-3">
                              <p className="font-medium first-letter:uppercase">{ leg.leg } leg</p>
                              <p className={ `tabular-nums ${ leg.active ? "" : "text-muted-foreground line-through" }` }>{ formatMoney( leg.chargedCents, payment.currency ) }</p>
                            </div>
                            <p className="mt-0.5 text-xs text-muted-foreground">{ formatTrip( leg.date, leg.time ) }{ leg.active ? "" : " · Cancelled" }</p>
                          </div>
                        </div>
                      );
                    } ) }
                  </div>
                </Section>
              ) : null }

              { payment.refunds?.length ? (
                <Section icon={ RotateCcw } title="Refunds">
                  <dl className="divide-y">
                    { payment.refunds.map( refund => (
                      <div key={ refund.reference } className="flex items-start justify-between gap-4 py-3 first:pt-0 last:pb-0">
                        <div className="min-w-0">
                          <dt>{ refund.legs.length ? `Cancelled ${ refund.legs.join( " and " ) } leg` : "No rides cancelled" }</dt>
                          <dd className="mt-0.5 text-xs text-muted-foreground">{ formatDate( refund.refundedAt ) }</dd>
                          <dd className="mt-0.5 break-all font-mono text-xs text-muted-foreground">{ refund.reference }</dd>
                        </div>
                        <dd className="shrink-0 font-medium tabular-nums text-destructive">−{ formatMoney( refund.amountCents, payment.currency ) }</dd>
                      </div>
                    ) ) }
                  </dl>
                </Section>
              ) : null }

              { payment.cardLast4 || payment.walletType ? (
                <Section icon={ CreditCard } title="Payment instrument">
                  <dl className="grid gap-x-6 gap-y-5 sm:grid-cols-3">
                    <Detail label="Card / wallet" value={ payment.cardLast4 ? `${ payment.cardBrand || "Card" } •••• ${ payment.cardLast4 }` : payment.walletType?.replaceAll( "_", " " ) || "—" } capitalize />
                    <Detail label="Expiry" value={ payment.cardExpiryMonth && payment.cardExpiryYear ? `${ String( payment.cardExpiryMonth ).padStart( 2, "0" ) }/${ String( payment.cardExpiryYear ).slice( -2 ) }` : "—" } />
                    <Detail label="Provider" value={ PROCESSOR_MARKS[ payment.provider ].label } />
                  </dl>
                </Section>
              ) : null }

              { payment.failureCode || payment.failureMessage ? (
                <Section icon={ AlertTriangle } title="Processor failure" tone="danger">
                  <div className="rounded-lg border border-destructive/30 bg-destructive/10 p-4 text-sm">
                    { payment.failureCode ? <p className="font-mono text-xs text-destructive">{ payment.failureCode }</p> : null }
                    <p className={ payment.failureCode ? "mt-1.5 text-muted-foreground" : "text-muted-foreground" }>{ payment.failureMessage }</p>
                  </div>
                </Section>
              ) : null }

              <Section icon={ Fingerprint } title="Processor identifiers">
                <dl className="divide-y">
                  <Identifier label="Payment reference" value={ payment.transactionReference } />
                  <Identifier label="Checkout / order ID" value={ payment.externalId } />
                  <Identifier label="Idempotency key" value={ payment.idempotencyKey } />
                  { payment.confirmationReference ? <Identifier label="Customer confirmation" value={ payment.confirmationReference } /> : null }
                </dl>
              </Section>

              <Section
                icon={ FileJson }
                title="Processor response"
                action={ payment.receiptUrl ? <Button asChild variant="outline" size="sm"><a href={ payment.receiptUrl } target="_blank" rel="noreferrer"><ExternalLink />Receipt</a></Button> : null }
              >
                { rawResponse ? (
                  <details className="group rounded-lg border">
                    <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 text-sm text-muted-foreground hover:text-foreground [&::-webkit-details-marker]:hidden">
                      The transaction object stored when the payment was verified
                      <ChevronDown className="size-4 shrink-0 transition-transform group-open:rotate-180" aria-hidden />
                    </summary>
                    <pre className="max-h-80 overflow-auto border-t px-4 py-3 font-mono text-xs leading-5 whitespace-pre-wrap break-all text-foreground">{ rawResponse }</pre>
                  </details>
                ) : <p className="text-sm text-muted-foreground">No processor response is stored for this payment.</p> }
              </Section>
            </div>
          </ScrollArea>

          <DialogFooter className="border-t px-7 py-5">
            <Button variant="ghost" onClick={ onClose } className="sm:mr-auto">Close</Button>
            { hasReceipt( payment ) ? <Button variant="outline" onClick={ () => onEmailReceipt( payment ) }><Mail />Email receipt</Button> : null }
            <Button asChild variant="outline"><a href={ `/api/admin/payments/${ payment.id }/pdf` }><Download />Download PDF</a></Button>
            { isRefundable( payment ) ? <Button variant="destructive" onClick={ () => onRefund( payment ) }><RotateCcw />Refund…</Button> : null }
          </DialogFooter>
        </> : null }
      </DialogContent>
    </Dialog>
  );
}

function formatTrip( date: string, time: string ) {
  const parsed = new Date( `${ date }T${ time || "00:00" }` );
  if ( Number.isNaN( parsed.getTime() ) ) return [ date, time ].filter( Boolean ).join( " " );
  return `${ parsed.toLocaleDateString( "en-US", { month: "short", day: "numeric", year: "numeric" } ) } at ${ parsed.toLocaleTimeString( "en-US", { hour: "numeric", minute: "2-digit" } ) }`;
}

function Section( { icon: Icon, title, action, tone, children }: { icon: LucideIcon; title: string; action?: React.ReactNode; tone?: "danger"; children: React.ReactNode } ) {
  return (
    <section className="py-6">
      <div className="mb-4 flex items-center justify-between gap-4">
        <h3 className={ `flex items-center gap-2 text-sm font-medium ${ tone === "danger" ? "text-destructive" : "" }` }>
          <Icon className={ `size-4 ${ tone === "danger" ? "" : "text-muted-foreground" }` } aria-hidden />{ title }
        </h3>
        { action }
      </div>
      { children }
    </section>
  );
}

function Detail( { icon: Icon, label, value, secondary, capitalize = false }: { icon?: LucideIcon; label: string; value: React.ReactNode; secondary?: string; capitalize?: boolean } ) {
  return (
    <div className="min-w-0">
      <dt className="flex items-center gap-1.5 text-xs text-muted-foreground">{ Icon ? <Icon className="size-3.5" aria-hidden /> : null }{ label }</dt>
      <dd className={ `mt-1 truncate text-sm font-medium ${ capitalize ? "capitalize" : "" }` }>{ value }</dd>
      { secondary ? <dd className="mt-0.5 truncate text-sm text-muted-foreground" title={ secondary }>{ secondary }</dd> : null }
    </div>
  );
}

function Identifier( { label, value }: { label: string; value: string | null } ) {
  return (
    <div className="grid items-center gap-1 py-2.5 first:pt-0 last:pb-0 sm:grid-cols-[11rem_minmax(0,1fr)_auto] sm:gap-4">
      <dt className="text-sm text-muted-foreground">{ label }</dt>
      <dd className="break-all font-mono text-xs text-foreground">{ value || "—" }</dd>
      <dd className="hidden sm:block">
        { value ? (
          <Button
            variant="ghost"
            size="icon-sm"
            className="text-muted-foreground"
            aria-label={ `Copy ${ label.toLowerCase() }` }
            onClick={ () => { void navigator.clipboard.writeText( value ).then( () => toast.success( `${ label } copied` ) ); } }
          >
            <Copy />
          </Button>
        ) : <span className="block size-(--control-h-sm)" /> }
      </dd>
    </div>
  );
}
