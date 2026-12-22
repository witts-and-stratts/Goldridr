"use client";

import { useQuery } from "@tanstack/react-query";
import { AlertCircle, Building2, CalendarDays, CarFront, Download, ArrowRight, Info, Mail, Undo2, UserRound, type LucideIcon } from "lucide-react";
import { Button } from "@/components/admin-ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/admin-ui/dialog";
import { Skeleton } from "@/components/admin-ui/skeleton";
import { Status, type StatusTone } from "@/components/admin-ui/status";
import { RoundTripBadge } from "@/components/booking/RoundTripBadge";
import { qk } from "@/lib/query-keys";
import { ScrollArea } from "@/components/ui/scroll-area";

export interface PreviewInvoice {
  number: string;
  bookingReference: string | null;
  customerName: string;
  status: string;
  returnDate: string | null;
}

type DocumentLine = { text: string; emphasis?: boolean; amount?: string; detail?: string; quantity?: string };
type InvoiceDocument = {
  title: string;
  number?: string;
  lines: DocumentLine[];
  intro?: string;
  footer?: string;
  customer?: { name: string; email: string };
  reference?: string;
  referenceLabel?: string;
  status?: string;
  metadata?: Array<[string, string]>;
};

export const INVOICE_STATUS_TONES: Record<string, StatusTone> = {
  open: "warning",
  paid: "success",
  partially_refunded: "info",
  refunded: "neutral",
  expired: "neutral",
  void: "neutral",
};

const SUMMARY_LINE = /^(Subtotal|Discount|Round trip discount|Price adjustment)/i;

const legIcon = (text: string): LucideIcon | null => /^outbound\b/i.test(text) ? ArrowRight : /^return\b/i.test(text) ? Undo2 : null;

const invoiceKey = (invoice: PreviewInvoice) => invoice.bookingReference || invoice.number;
const pdfUrl = (invoice: PreviewInvoice) => `/api/admin/invoices/${encodeURIComponent(invoiceKey(invoice))}/pdf`;

export function InvoicePreviewDialog({ invoice, onClose, onEmail }: { invoice: PreviewInvoice | null; onClose: () => void; onEmail?: () => void }) {
  return (
    <Dialog open={Boolean(invoice)} onOpenChange={open => { if (!open) onClose(); }}>
      <DialogContent className="flex max-h-[90vh] w-[calc(100%-2rem)] max-w-3xl flex-col gap-0 overflow-hidden p-0">
        {invoice ? <InvoicePreview key={invoice.number} invoice={invoice} onClose={onClose} onEmail={onEmail} /> : null}
      </DialogContent>
    </Dialog>
  );
}

function InvoicePreview({ invoice, onClose, onEmail }: { invoice: PreviewInvoice; onClose: () => void; onEmail?: () => void }) {
  const { data, isPending, error } = useQuery({
    queryKey: [...qk.invoices(), invoiceKey(invoice)],
    queryFn: async () => {
      const response = await fetch(`/api/admin/invoices/${encodeURIComponent(invoiceKey(invoice))}`);
      const body = await response.json();
      if (!response.ok || !body.success) throw new Error(body.error || "Failed to load invoice");
      return body.document as InvoiceDocument;
    },
  });

  return (
    <>
      <DialogHeader className="border-b px-7 py-5 pr-16">
        <div className="flex flex-wrap items-center gap-3">
          <DialogTitle>{invoice.number}</DialogTitle>
          <Status tone={INVOICE_STATUS_TONES[invoice.status] ?? "neutral"}>
            <span className="inline-block first-letter:uppercase">{invoice.status.replaceAll("_", " ")}</span>
          </Status>
          {invoice.returnDate ? <RoundTripBadge /> : null}
        </div>
        <DialogDescription>
          {invoice.customerName}
          {invoice.bookingReference ? <> · booking <span className="text-foreground">{invoice.bookingReference}</span></> : <> · standalone invoice</>}
        </DialogDescription>
      </DialogHeader>

      <ScrollArea className="min-h-0 flex-1">
        <div className="px-7 py-6">
        {isPending ? <PreviewSkeleton /> : error ? (
          <div className="flex items-center gap-2 py-10 text-sm text-destructive">
            <AlertCircle className="size-4" />{error.message}
          </div>
        ) : <InvoiceBody document={data} />}
        </div>
      </ScrollArea>

      <DialogFooter className="border-t px-7 py-5">
        <Button variant="ghost" onClick={onClose} className="sm:mr-auto">Close</Button>
        {onEmail ? <Button variant="outline" onClick={onEmail}><Mail />Email customer</Button> : null}
        <Button asChild>
          <a href={pdfUrl(invoice)}><Download />Download PDF</a>
        </Button>
      </DialogFooter>
    </>
  );
}

function Label({ icon: Icon, children }: { icon: LucideIcon; children: React.ReactNode }) {
  return <p className="flex items-center gap-1.5 text-xs text-muted-foreground"><Icon className="size-3.5" aria-hidden />{children}</p>;
}

function InvoiceBody({ document }: { document: InvoiceDocument }) {
  const meta = new Map(document.metadata ?? []);
  const summaryStart = document.lines.findIndex(line => line.amount !== undefined && (line.emphasis || SUMMARY_LINE.test(line.text)));
  const serviceLines = summaryStart < 0 ? document.lines : document.lines.slice(0, summaryStart);
  const settlementLines = summaryStart < 0 ? [] : document.lines.slice(summaryStart);
  const summaryLines = settlementLines.filter(line => line.amount !== undefined);
  const notes = settlementLines.filter(line => line.amount === undefined);
  const defaultTitle = document.number ? `Invoice ${document.number}` : "Invoice";

  return (
    <div className="space-y-8 text-sm">
      {document.title !== defaultTitle || document.intro?.trim() ? (
        <div className="space-y-1.5">
          {document.title !== defaultTitle ? <p className="text-base font-medium">{document.title}</p> : null}
          {document.intro?.trim() ? <p className="whitespace-pre-line text-muted-foreground">{document.intro}</p> : null}
        </div>
      ) : null}

      <div className="grid grid-cols-2 gap-6 sm:grid-cols-4">
        <div className="space-y-1"><Label icon={CalendarDays}>Issued</Label><p>{meta.get("Issued") || "—"}</p></div>
        <div className="space-y-1"><Label icon={CarFront}>Service</Label><p className="first-letter:uppercase">{meta.get("Service") || "—"}</p></div>
        <div className="space-y-1"><Label icon={Building2}>From</Label><p className="font-medium">GoldRidr</p><p className="text-muted-foreground">Private chauffeur service</p></div>
        <div className="space-y-1">
          <Label icon={UserRound}>Bill to</Label>
          <p className="font-medium">{document.customer?.name || "—"}</p>
          {document.customer?.email ? <p className="truncate text-muted-foreground" title={document.customer.email}>{document.customer.email}</p> : null}
        </div>
      </div>

      <div>
        <div className="grid grid-cols-[1fr_5rem_7rem] gap-4 border-b pb-2.5 text-xs text-muted-foreground">
          <span>Description</span>
          <span className="text-right">Qty</span>
          <span className="text-right">Price</span>
        </div>
        {serviceLines.map((line, index) => {
          const Icon = legIcon(line.text);
          return (
          <div key={index} className="grid grid-cols-[1fr_5rem_7rem] gap-4 border-b py-3.5">
            <div className={Icon ? "flex min-w-0 gap-2.5" : "min-w-0"}>
              {Icon ? <span className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full bg-brand-soft text-brand"><Icon className="size-3" aria-hidden /></span> : null}
              <div className="min-w-0">
                <p>{line.text}</p>
                {line.detail ? <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{line.detail}</p> : null}
              </div>
            </div>
            <span className="text-right tabular-nums text-muted-foreground">{line.amount !== undefined ? (line.quantity ?? "1") : ""}</span>
            <span className="text-right tabular-nums">{line.amount}</span>
          </div>
          );
        })}

        {summaryLines.length ? (
          <div className="ml-auto mt-4 w-full max-w-xs space-y-2.5">
            {summaryLines.map((line, index) => (
              <div key={index} className={line.emphasis ? `flex items-baseline justify-between gap-4 text-base font-medium${index > 0 ? " border-t pt-3" : ""}` : "flex items-baseline justify-between gap-4 text-muted-foreground"}>
                <div className="min-w-0">
                  <p>{line.text}</p>
                  {line.detail ? <p className="text-xs text-muted-foreground">{line.detail}</p> : null}
                </div>
                <span className={line.emphasis ? "tabular-nums" : "tabular-nums text-foreground"}>{line.amount}</span>
              </div>
            ))}
          </div>
        ) : null}
      </div>

      {notes.length ? (
        <div className="flex gap-2.5 text-muted-foreground">
          <Info className="mt-1 size-4 shrink-0" aria-hidden />
          <div className="space-y-1.5">
            {notes.map((line, index) => (
              <p key={index} className="whitespace-pre-line">{line.text}{line.detail ? `\n${line.detail}` : ""}</p>
            ))}
          </div>
        </div>
      ) : null}

      {document.footer?.trim() ? <p className="whitespace-pre-line text-xs text-muted-foreground">{document.footer}</p> : null}
    </div>
  );
}

function PreviewSkeleton() {
  return (
    <div className="space-y-8">
      <div className="grid grid-cols-4 gap-6">
        {Array.from({ length: 4 }).map((_, index) => <div key={index} className="space-y-2"><Skeleton className="h-3 w-12" /><Skeleton className="h-4 w-24" /></div>)}
      </div>
      <div className="space-y-4">
        {Array.from({ length: 3 }).map((_, index) => <Skeleton key={index} className="h-10 w-full" />)}
      </div>
      <Skeleton className="ml-auto h-16 w-64" />
    </div>
  );
}
