"use client";

import { qk } from "@/lib/query-keys";
import { EmailDocumentDialog } from "@/app/admin/components/email-document-dialog";

export interface EmailableInvoice {
  number: string;
  bookingReference: string | null;
  customerName: string;
  customerEmail: string;
}

const invoiceKey = ( invoice: EmailableInvoice ) => invoice.bookingReference || invoice.number;

export function EmailInvoiceDialog( { invoice, onClose }: { invoice: EmailableInvoice | null; onClose: () => void } ) {
  return (
    <EmailDocumentDialog
      onClose={ onClose }
      document={ invoice ? {
        id: invoice.number,
        title: `Email ${ invoice.number }`,
        description: "Sends from GoldRidr with the invoice PDF attached.",
        attachment: `${ invoice.number }.pdf`,
        defaultTo: invoice.customerEmail,
        url: `/api/admin/invoices/${ encodeURIComponent( invoiceKey( invoice ) ) }`,
        sendUrl: `/api/admin/invoices/${ encodeURIComponent( invoiceKey( invoice ) ) }/email`,
        queryKey: [ ...qk.invoices(), invoiceKey( invoice ), "email" ],
        sendLabel: "Send invoice",
        sentMessage: to => `${ invoice.number } sent to ${ to }`,
      } : null }
    />
  );
}
