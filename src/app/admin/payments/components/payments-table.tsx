"use client";

import Link from "next/link";
import { RoundTripBadge } from "@/components/booking/RoundTripBadge";
import { ArrowUpRight, Check, Copy, CreditCard, Download, Eye, Mail, MoreHorizontal, RotateCcw, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/admin-ui/button";
import { DataTable, DataTableColumnHeader, facetFilter, type DataTableColumnDef, type DataTableFacet } from "@/components/admin-ui/data-table";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/admin-ui/dropdown-menu";
import type { Payment, PaymentMethod, PaymentStatus } from "../types";
import { FILTER_OPTIONS, STATUS_OPTIONS } from "../constants";
import { formatMoney, formatMethod, hasReceipt, isRefundable } from "../utils";
import { PAYMENT_STATUS, PaymentStatusBadge } from "./payment-status-badge";

interface PaymentsTableProps {
  payments: Payment[];
  loading: boolean;
  onUpdateStatus: (payment: Payment, status: PaymentStatus) => void;
  onRemove: (payment: Payment) => void;
  onVerify: (payment: Payment, action: "approve" | "reject") => void;
  onRefund: (payment: Payment) => void;
  onViewDetails: (payment: Payment) => void;
  onEmailReceipt: (payment: Payment) => void;
}

const PROCESSOR_LABELS: Record<Payment["provider"], string> = { stripe: "Stripe", paypal: "PayPal", manual: "Recorded by hand" };
const METHODS: PaymentMethod[] = ["card", "apple_pay", "cash_app", "venmo", "zelle", "cash", "bank_transfer", "other"];

const copyText = (text: string, label: string) =>
  navigator.clipboard.writeText(text).then(() => toast.success(`${label} copied`), () => toast.error("Couldn't copy to clipboard"));

const formatRecorded = (date: string) => new Date(date).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });

export function PaymentsTable({ payments, loading, onUpdateStatus, onRemove, onVerify, onRefund, onViewDetails, onEmailReceipt }: PaymentsTableProps) {
  const facets: DataTableFacet[] = [
    { columnId: "status", title: "Status", options: FILTER_OPTIONS.map(status => ({ value: status, label: PAYMENT_STATUS[status].label })) },
    { columnId: "method", title: "Method", options: METHODS.filter(method => payments.some(payment => payment.method === method)).map(method => ({ value: method, label: formatMethod(method) })) },
    { columnId: "provider", title: "Processor", options: (Object.keys(PROCESSOR_LABELS) as Payment["provider"][]).filter(provider => payments.some(payment => payment.provider === provider)).map(provider => ({ value: provider, label: PROCESSOR_LABELS[provider] })) },
  ];

  const columns: DataTableColumnDef<Payment>[] = [
    {
      id: "customer",
      accessorFn: payment => payment.customerName,
      header: ({ column }) => <DataTableColumnHeader column={column} title="Customer" />,
      cell: ({ row }) => <span className="font-medium">{row.original.customerName}</span>,
    },
    {
      id: "booking",
      accessorFn: payment => payment.bookingReference,
      header: ({ column }) => <DataTableColumnHeader column={column} title="Booking" />,
      cell: ({ row }) => (
        <span className="inline-flex items-center gap-1.5 text-muted-foreground">
          {row.original.bookingReference}
          {row.original.legs?.length ? <RoundTripBadge compact /> : null}
        </span>
      ),
    },
    {
      id: "method",
      accessorFn: payment => payment.method,
      header: ({ column }) => <DataTableColumnHeader column={column} title="Method" />,
      filterFn: facetFilter,
      enableSorting: false,
      cell: ({ row }) => {
        const payment = row.original;
        return <>
          {formatMethod(payment.method)}
          {payment.cardLast4 ? <span className="ml-2 text-muted-foreground">•••• {payment.cardLast4}</span> : payment.walletType ? <span className="ml-2 capitalize text-muted-foreground">{payment.walletType.replaceAll("_", " ")}</span> : null}
        </>;
      },
    },
    {
      id: "provider",
      accessorFn: payment => payment.provider,
      filterFn: facetFilter,
      enableHiding: true,
    },
    {
      id: "amount",
      accessorFn: payment => payment.amountCents,
      header: ({ column }) => <DataTableColumnHeader column={column} title="Amount" />,
      meta: { align: "right" },
      cell: ({ row }) => <span className="tabular-nums">{formatMoney(row.original.amountCents, row.original.currency)}</span>,
    },
    {
      id: "status",
      accessorFn: payment => payment.status,
      header: ({ column }) => <DataTableColumnHeader column={column} title="Status" />,
      filterFn: facetFilter,
      cell: ({ row }) => <PaymentStatusBadge status={row.original.status} />,
    },
    {
      id: "recorded",
      accessorFn: payment => new Date(payment.createdAt).getTime(),
      header: ({ column }) => <DataTableColumnHeader column={column} title="Recorded" />,
      cell: ({ row }) => <span className="text-muted-foreground">{formatRecorded(row.original.createdAt)}</span>,
    },
    {
      id: "actions",
      enableSorting: false,
      header: () => <span className="sr-only">Actions</span>,
      cell: ({ row }) => {
        const payment = row.original;
        const transactionId = payment.externalId || payment.transactionReference;
        return (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon-sm" className="text-muted-foreground" aria-label={`Actions for payment ${payment.bookingReference}`}>
                <MoreHorizontal className="size-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56">
              <DropdownMenuItem onClick={() => onViewDetails(payment)}><Eye className="size-4" />View transaction</DropdownMenuItem>
              <DropdownMenuItem asChild><Link href={`/admin/bookings?ref=${encodeURIComponent(payment.bookingReference)}`}><ArrowUpRight className="size-4" />View booking</Link></DropdownMenuItem>
              {hasReceipt(payment) ? <DropdownMenuItem onClick={() => onEmailReceipt(payment)}><Mail className="size-4" />Email receipt…</DropdownMenuItem> : null}
              <DropdownMenuItem asChild><a href={`/api/admin/payments/${payment.id}/pdf`}><Download className="size-4" />Download PDF</a></DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={() => copyText(payment.bookingReference, "Booking reference")}><Copy className="size-4" />Copy booking reference</DropdownMenuItem>
              {transactionId ? <DropdownMenuItem onClick={() => copyText(transactionId, "Transaction ID")}><Copy className="size-4" />Copy transaction ID</DropdownMenuItem> : null}
              <DropdownMenuSeparator />
              {payment.status === "awaiting_verification" ? <><DropdownMenuLabel>Zelle verification</DropdownMenuLabel><DropdownMenuItem onClick={() => onVerify(payment, "approve")}><Check className="size-4" />Approve payment</DropdownMenuItem><DropdownMenuItem onClick={() => onVerify(payment, "reject")} className="text-destructive"><X className="size-4" />Reject claim</DropdownMenuItem><DropdownMenuSeparator /></> : null}
              {isRefundable(payment) ? <><DropdownMenuItem onClick={() => onRefund(payment)}><RotateCcw className="size-4" />Issue refund…</DropdownMenuItem><DropdownMenuSeparator /></> : null}
              {payment.provider === "manual" && payment.status !== "awaiting_verification" && payment.status !== "paid" && payment.status !== "partially_refunded" ? <><DropdownMenuLabel>Set status</DropdownMenuLabel>{STATUS_OPTIONS.filter(option => option !== payment.status).map(option => (
                <DropdownMenuItem
                  key={option}
                  disabled={option === "paid" && payment.bookingStatus === "cancelled"}
                  onClick={() => onUpdateStatus(payment, option)}
                >
                  {PAYMENT_STATUS[option].label}
                </DropdownMenuItem>
              ))}<DropdownMenuSeparator /></> : null}
              <DropdownMenuItem className="text-destructive" disabled={payment.provider !== "manual"} onClick={() => onRemove(payment)}>
                <Trash2 className="size-4" />
                Delete record
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        );
      },
    },
  ];

  return (
    <DataTable
      columns={columns}
      data={payments}
      loading={loading}
      getRowId={payment => String(payment.id)}
      onRowClick={onViewDetails}
      searchText={payment => [payment.bookingReference, payment.customerName, payment.customerEmail, payment.transactionReference || "", payment.externalId || "", payment.confirmationReference || "", payment.cardLast4 || ""].join(" ")}
      searchPlaceholder="Search customer, booking or transaction"
      facets={facets}
      initialSorting={[{ id: "recorded", desc: true }]}
      hiddenColumns={["provider"]}
      noun="payments"
      emptyIcon={<CreditCard />}
      emptyTitle="No payment records"
      emptyDescription="Record the first payment against a booking."
    />
  );
}
