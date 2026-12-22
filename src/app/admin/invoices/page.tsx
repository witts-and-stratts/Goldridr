"use client";
import { useMemo, useState } from "react";
import Link from "next/link";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowUpRight, Banknote, CarFront, CircleDollarSign, CircleSlash, Clock, Copy, CreditCard, Download, ExternalLink, Eye, FileText, Mail, MoreHorizontal, Pencil, Plus, ReceiptText, Undo2 } from "lucide-react";
import { toast } from "sonner";
import { RoundTripBadge } from "@/components/booking/RoundTripBadge";
import { AdminBookingOverlay } from "@/components/booking/AdminBookingOverlay";
import { INVOICE_STATUS_TONES, InvoicePreviewDialog, type PreviewInvoice } from "./invoice-preview-dialog";
import { GenerateInvoiceDialog, type EditableInvoice } from "./generate-invoice-dialog";
import { EmailInvoiceDialog } from "./email-invoice-dialog";
import { RecordInvoicePaymentDialog, type PayableInvoice } from "./record-invoice-payment-dialog";
import { Button } from "@/components/admin-ui/button";
import { DataTable, DataTableColumnHeader, facetFilter, type DataTableColumnDef, type DataTableFacet } from "@/components/admin-ui/data-table";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/admin-ui/dropdown-menu";
import { Page, PageHeader } from "@/components/admin-ui/page";
import { Status } from "@/components/admin-ui/status";
import { qk } from "@/lib/query-keys";
type InvoiceStatus = "open" | "paid" | "partially_refunded" | "expired" | "void" | "refunded";
type Invoice = EditableInvoice & { source: "booking" | "custom"; service: string; amountCents: number; refundedCents: number; currency: string; status: InvoiceStatus; paymentId: number | null; issuedAt: string };
const formatMoney = (cents: number, currency: string) => new Intl.NumberFormat("en-US", { style: "currency", currency }).format(cents / 100);
const copyText = (text: string, label: string) => navigator.clipboard.writeText(text).then(() => toast.success(`${label} copied`), () => toast.error("Couldn't copy to clipboard"));
const formatDate = (date: string) => new Intl.DateTimeFormat("en-US", { dateStyle: "medium" }).format(new Date(`${date}T12:00:00`));
const formatStatus = (status: InvoiceStatus) => status.replaceAll("_", " ").replace(/^./, char => char.toUpperCase());
const FACETS: DataTableFacet[] = [
  { columnId: "status", title: "Status", options: [
    { value: "open", label: "Open", icon: Clock },
    { value: "paid", label: "Paid", icon: CircleDollarSign },
    { value: "partially_refunded", label: "Partially refunded", icon: Undo2 },
    { value: "refunded", label: "Refunded", icon: Undo2 },
    { value: "expired", label: "Expired", icon: Clock },
    { value: "void", label: "Void", icon: CircleSlash },
  ] },
  { columnId: "source", title: "Type", options: [
    { value: "booking", label: "Trip", icon: CarFront },
    { value: "custom", label: "Custom", icon: ReceiptText },
  ] },
];
const searchText = (invoice: Invoice) => `${invoice.number} ${invoice.bookingReference || ""} ${invoice.customerName} ${invoice.customerEmail}`;
export default function InvoicesPage() {
  const [previewInvoice, setPreviewInvoice] = useState<PreviewInvoice | null>(null);
  const [payInvoice, setPayInvoice] = useState<PayableInvoice | null>(null);
  const queryClient = useQueryClient();
  const [generateOpen, setGenerateOpen] = useState(false);
  const [bookingOpen, setBookingOpen] = useState(false);
  const [editInvoice, setEditInvoice] = useState<Invoice | null>(null);
  const [editOpen, setEditOpen] = useState(false);
  const [emailInvoice, setEmailInvoice] = useState<Invoice | null>(null);
  const { data, isPending } = useQuery({ queryKey: qk.invoices(), queryFn: async () => { const response = await fetch("/api/admin/invoices"); const body = await response.json(); if (!response.ok || !body.success) throw new Error(body.error || "Failed to load invoices"); return body.invoices as Invoice[]; } });
  const columns = useMemo<DataTableColumnDef<Invoice>[]>(() => [
    {
      accessorKey: "number",
      header: ({ column }) => <DataTableColumnHeader column={column} title="Invoice" />,
      cell: ({ row: { original: invoice } }) => (
        <div className="text-muted-foreground">
          <span className="inline-flex items-center gap-1.5" title={invoice.bookingReference ? `Booking ${invoice.bookingReference}` : "Standalone invoice"}>
            {invoice.number}
            {invoice.returnDate ? <RoundTripBadge compact /> : null}
          </span>
          {invoice.source === "custom" ? <p className="text-xs">Custom invoice</p> : null}
        </div>
      ),
    },
    {
      accessorKey: "customerName",
      header: ({ column }) => <DataTableColumnHeader column={column} title="Customer" />,
      cell: ({ row: { original: invoice } }) => (
        <div className="min-w-0">
          <p className="font-medium">{invoice.customerName}</p>
          {invoice.customerEmail ? <p className="max-w-56 truncate text-xs text-muted-foreground" title={invoice.customerEmail}>{invoice.customerEmail}</p> : null}
        </div>
      ),
    },
    {
      accessorKey: "tripDate",
      header: ({ column }) => <DataTableColumnHeader column={column} title="Date" />,
      cell: ({ row: { original: invoice } }) => (
        <div className="text-muted-foreground">
          {formatDate(invoice.tripDate)}
          {invoice.returnDate ? <p className="text-xs">Return {formatDate(invoice.returnDate)}</p> : null}
        </div>
      ),
    },
    {
      accessorKey: "amountCents",
      header: ({ column }) => <DataTableColumnHeader column={column} title="Amount" />,
      meta: { align: "right" },
      cell: ({ row: { original: invoice } }) => (
        <div className="tabular-nums">
          {formatMoney(invoice.amountCents, invoice.currency)}
          {invoice.refundedCents ? <p className="text-xs text-muted-foreground">−{formatMoney(invoice.refundedCents, invoice.currency)} refunded</p> : null}
        </div>
      ),
    },
    {
      accessorKey: "status",
      header: "Status",
      filterFn: facetFilter,
      enableSorting: false,
      cell: ({ row: { original: invoice } }) => <Status tone={INVOICE_STATUS_TONES[invoice.status]}>{formatStatus(invoice.status)}</Status>,
    },
    { accessorKey: "source", filterFn: facetFilter, enableSorting: false, enableHiding: true, header: () => null, cell: () => null, meta: { className: "hidden" } },
    {
      id: "actions",
      enableSorting: false,
      header: () => <span className="sr-only">Actions</span>,
      cell: ({ row: { original: invoice } }) => (
        <div className="flex justify-end">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon-sm" className="text-muted-foreground" aria-label={`Actions for ${invoice.number}`}><MoreHorizontal /></Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-60">
              <DropdownMenuItem onClick={() => setPreviewInvoice(invoice)}><Eye className="size-4" />Preview</DropdownMenuItem>
              {invoice.source === "custom" && invoice.status === "open" ? <DropdownMenuItem onClick={() => { setEditInvoice(invoice); setEditOpen(true); }}><Pencil className="size-4" />Edit</DropdownMenuItem> : null}
              {invoice.bookingReference ? <DropdownMenuItem asChild><Link href={`/admin/bookings?ref=${encodeURIComponent(invoice.bookingReference)}`}><ArrowUpRight className="size-4" />View booking</Link></DropdownMenuItem> : null}
              {invoice.bookingReference && invoice.status === "open" ? <>
                <DropdownMenuSeparator />
                <DropdownMenuItem asChild><a href={`/api/admin/invoices/${encodeURIComponent(invoice.bookingReference)}/pay-link`} target="_blank" rel="noopener noreferrer" onClick={() => toast.info("Checkout opened in a new tab", { description: "The link in the customer's earlier email no longer works." })}><CreditCard className="size-4" />Pay online<ExternalLink className="ml-auto size-3.5 text-muted-foreground" /></a></DropdownMenuItem>
                <DropdownMenuItem onClick={() => setPayInvoice(invoice)}><Banknote className="size-4" />Record payment…</DropdownMenuItem>
              </> : null}
              <DropdownMenuSeparator />
              <DropdownMenuItem asChild><a href={`/api/admin/invoices/${encodeURIComponent(invoice.bookingReference || invoice.number)}/pdf`}><Download className="size-4" />Download PDF</a></DropdownMenuItem>
              <DropdownMenuItem onClick={() => setEmailInvoice(invoice)}><Mail className="size-4" />Email customer…</DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={() => copyText(invoice.number, "Invoice number")}><Copy className="size-4" />Copy invoice number</DropdownMenuItem>
              {invoice.bookingReference ? <DropdownMenuItem onClick={() => copyText(invoice.bookingReference!, "Booking reference")}><Copy className="size-4" />Copy booking reference</DropdownMenuItem> : null}
              {invoice.customerEmail ? <DropdownMenuItem onClick={() => copyText(invoice.customerEmail, "Email")}><Copy className="size-4" />Copy customer email</DropdownMenuItem> : null}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      ),
    },
  ], []);
  return (
    <Page>
      <PageHeader
        title="Invoices"
        description="What each customer owes for a booking, and how it was settled."
        actions={
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => setGenerateOpen(true)}>
              <Plus />
              General invoice
            </Button>
            <Button onClick={() => setBookingOpen(true)}>
              <CarFront />
              Trip invoice
            </Button>
          </div>
        }
      />

      <DataTable
        columns={columns}
        data={data ?? []}
        loading={isPending}
        getRowId={invoice => invoice.number}
        onRowClick={invoice => setPreviewInvoice(invoice)}
        searchText={searchText}
        searchPlaceholder="Search invoice, booking, or customer"
        facets={FACETS}
        noun="invoices"
        emptyIcon={<FileText />}
        emptyTitle="No invoices yet"
        emptyDescription="Create a trip or general invoice to get started."
      />

      <AdminBookingOverlay
        isOpen={bookingOpen}
        title="Trip invoice"
        description="Book the trip for the customer. They get the booking email with a link to pay online and follow the trip; the invoice is created with it."
        confirmLabel="Create booking and invoice"
        onClose={() => setBookingOpen(false)}
        onSuccess={() => {
          setBookingOpen(false);
          void queryClient.invalidateQueries({ queryKey: qk.invoices() });
          void queryClient.invalidateQueries({ queryKey: qk.bookings() });
        }}
      />
      <GenerateInvoiceDialog open={generateOpen} onOpenChange={setGenerateOpen} onGenerated={invoice => setPreviewInvoice(invoice)} />
      {editInvoice ? <GenerateInvoiceDialog key={editInvoice.number} invoice={editInvoice} open={editOpen} onOpenChange={setEditOpen} onGenerated={invoice => setPreviewInvoice(invoice)} /> : null}
      <EmailInvoiceDialog invoice={emailInvoice} onClose={() => setEmailInvoice(null)} />
      <RecordInvoicePaymentDialog invoice={payInvoice} onClose={() => setPayInvoice(null)} />
      <InvoicePreviewDialog
        invoice={previewInvoice}
        onClose={() => setPreviewInvoice(null)}
        onEmail={previewInvoice && data?.some(invoice => invoice.number === previewInvoice.number) ? () => {
          setEmailInvoice(data.find(invoice => invoice.number === previewInvoice.number) ?? null);
          setPreviewInvoice(null);
        } : undefined}
      />
    </Page>
  );
}
