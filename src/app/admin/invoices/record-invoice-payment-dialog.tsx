"use client";

import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Check, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/admin-ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/admin-ui/dialog";
import { Input } from "@/components/admin-ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/admin-ui/select";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group";
import { Textarea } from "@/components/ui/textarea";
import { qk } from "@/lib/query-keys";
import type { PaymentMethod } from "@/app/admin/payments/types";
import { formatMethod } from "@/app/admin/payments/utils";

export interface PayableInvoice {
  number: string;
  bookingReference: string | null;
  customerName: string;
  amountCents: number;
  refundedCents: number;
}

// Methods taken outside the site; online card payments go through "Pay online".
const OFFLINE_METHODS: PaymentMethod[] = [ "cash", "zelle", "bank_transfer", "card", "other" ];

export function RecordInvoicePaymentDialog( { invoice, onClose }: { invoice: PayableInvoice | null; onClose: () => void } ) {
  return (
    <Dialog open={ Boolean( invoice ) } onOpenChange={ open => { if ( !open ) onClose(); } }>
      <DialogContent className="flex max-h-[90vh] w-[calc(100%-2rem)] max-w-lg flex-col gap-0 overflow-hidden p-0">
        { invoice ? <RecordPaymentForm key={ invoice.number } invoice={ invoice } onClose={ onClose } /> : null }
      </DialogContent>
    </Dialog>
  );
}

function RecordPaymentForm( { invoice, onClose }: { invoice: PayableInvoice; onClose: () => void } ) {
  const queryClient = useQueryClient();
  const [ amount, setAmount ] = useState( ( ( invoice.amountCents - invoice.refundedCents ) / 100 ).toFixed( 2 ) );
  const [ method, setMethod ] = useState<PaymentMethod>( "cash" );
  const [ transactionReference, setTransactionReference ] = useState( "" );
  const [ notes, setNotes ] = useState( "" );
  const [ saving, setSaving ] = useState( false );
  const amountCents = Math.round( Number( amount ) * 100 );
  const canSave = Number.isFinite( amountCents ) && amountCents > 0 && !saving;

  const submit = async ( event: React.FormEvent ) => {
    event.preventDefault();
    if ( !canSave || !invoice.bookingReference ) return;
    setSaving( true );
    try {
      const response = await fetch( "/api/admin/payments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify( {
          bookingReference: invoice.bookingReference,
          amountCents,
          currency: "USD",
          method,
          status: "paid",
          transactionReference: transactionReference.trim() || null,
          notes: notes.trim() || `Recorded from invoice ${ invoice.number }`,
        } ),
      } );
      const body = await response.json();
      if ( !response.ok || !body.success ) throw new Error( body.error || "Failed to record payment" );
      toast.success( `${ invoice.number } marked paid` );
      await Promise.all( [ qk.invoices(), qk.payments(), qk.bookings() ].map( queryKey => queryClient.invalidateQueries( { queryKey } ) ) );
      onClose();
    } catch ( error ) {
      toast.error( error instanceof Error ? error.message : "Failed to record payment" );
    } finally {
      setSaving( false );
    }
  };

  return (
    <form onSubmit={ submit } className="flex min-h-0 flex-1 flex-col">
      <DialogHeader className="border-b px-7 py-5 pr-16">
        <DialogTitle>Record payment for { invoice.number }</DialogTitle>
        <DialogDescription>Log a payment { invoice.customerName } made outside the site. The invoice and booking { invoice.bookingReference } are marked paid.</DialogDescription>
      </DialogHeader>
      <div className="min-h-0 flex-1 overflow-y-auto px-7 py-6">
        <FieldGroup className="gap-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field>
              <FieldLabel htmlFor="invoice-payment-amount">Amount</FieldLabel>
              <InputGroup>
                <InputGroupAddon>$</InputGroupAddon>
                <InputGroupInput id="invoice-payment-amount" type="number" min="0.01" step="0.01" value={ amount } onChange={ event => setAmount( event.target.value ) } required />
              </InputGroup>
            </Field>
            <Field>
              <FieldLabel htmlFor="invoice-payment-method">Method</FieldLabel>
              <Select value={ method } onValueChange={ value => setMethod( value as PaymentMethod ) }>
                <SelectTrigger id="invoice-payment-method" className="w-full"><SelectValue /></SelectTrigger>
                <SelectContent>
                  { OFFLINE_METHODS.map( option => <SelectItem key={ option } value={ option }>{ formatMethod( option ) }</SelectItem> ) }
                </SelectContent>
              </Select>
            </Field>
          </div>
          <Field>
            <FieldLabel htmlFor="invoice-payment-reference">Reference <span className="font-normal text-muted-foreground">(optional)</span></FieldLabel>
            <Input id="invoice-payment-reference" value={ transactionReference } onChange={ event => setTransactionReference( event.target.value ) } placeholder="Zelle confirmation, receipt number…" />
          </Field>
          <Field>
            <FieldLabel htmlFor="invoice-payment-notes">Notes <span className="font-normal text-muted-foreground">(optional)</span></FieldLabel>
            <Textarea id="invoice-payment-notes" rows={ 3 } value={ notes } onChange={ event => setNotes( event.target.value ) } />
          </Field>
        </FieldGroup>
      </div>
      <DialogFooter className="border-t px-7 py-5">
        <Button type="button" variant="outline" onClick={ onClose } disabled={ saving }>Cancel</Button>
        <Button type="submit" disabled={ !canSave }>
          { saving ? <Loader2 className="animate-spin" /> : <Check /> }
          { saving ? "Recording…" : "Record payment" }
        </Button>
      </DialogFooter>
    </form>
  );
}
