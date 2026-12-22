"use client";

import { useMemo } from "react";
import Link from "next/link";
import { format } from "date-fns";
import { ArrowUpRight } from "lucide-react";
import { BookingStatusBadge } from "@/components/booking/BookingStatusBadge";
import { RoundTripBadge } from "@/components/booking/RoundTripBadge";
import { DataTable, DataTableColumnHeader, facetFilter, type DataTableColumnDef, type DataTableFacet } from "@/components/admin-ui/data-table";
import { Status, type StatusTone } from "@/components/admin-ui/status";
import { formatMoneyCents, parseISODate, paymentStateLabel, reportStatusLabel, tripTypeLabel, type LedgerRow, type PaymentState } from "@/lib/report-data";
import styles from "./ledger-table.module.css";

const PAYMENT_TONES: Record<PaymentState, StatusTone> = {
  paid: "success",
  partially_refunded: "info",
  refunded: "neutral",
  pending: "warning",
  failed: "danger",
  none: "neutral",
};

const PAYMENT_ORDER: PaymentState[] = ["paid", "partially_refunded", "pending", "refunded", "failed", "none"];

export function LedgerTable({ rows, loading }: { rows: LedgerRow[]; loading: boolean }) {
  const facets = useMemo<DataTableFacet[]>(() => {
    const statuses = [...new Set(rows.map((row) => row.status))].sort((a, b) => reportStatusLabel(a).localeCompare(reportStatusLabel(b)));
    const services = [...new Set(rows.map((row) => row.tripType.toLowerCase()))].sort((a, b) => tripTypeLabel(a).localeCompare(tripTypeLabel(b)));
    const payments = PAYMENT_ORDER.filter((state) => rows.some((row) => row.paymentState === state));
    return [
      {
        columnId: "status",
        title: "Status",
        options: statuses.map((status) => ({ value: status, label: reportStatusLabel(status) })),
      },
      {
        columnId: "service",
        title: "Service",
        options: services.map((service) => ({ value: service, label: tripTypeLabel(service) })),
      },
      {
        columnId: "paymentState",
        title: "Payment",
        options: payments.map((state) => ({ value: state, label: paymentStateLabel(state) })),
      },
    ];
  }, [rows]);

  const columns = useMemo<DataTableColumnDef<LedgerRow>[]>(() => [
    {
      id: "trip",
      accessorFn: (row) => row.baseReference,
      header: ({ column }) => <DataTableColumnHeader column={column} title="Trip" />,
      cell: ({ row: { original: row } }) => (
        <>
          <Link
            href={`/admin/bookings?ref=${encodeURIComponent(row.baseReference)}`}
            className="inline-flex items-center gap-1 font-medium tabular-nums underline-offset-4 hover:underline focus-visible:underline focus-visible:outline-none"
          >
            {row.baseReference}
            <ArrowUpRight className="size-3.5 text-muted-foreground" aria-hidden="true" />
          </Link>
          <p className="mt-1 flex items-center gap-1.5 text-xs text-muted-foreground">
            <span>{tripTypeLabel(row.tripType)}</span>
            {row.leg ? (
              <>
                <span aria-hidden="true">·</span>
                <RoundTripBadge leg={row.leg} />
              </>
            ) : null}
          </p>
        </>
      ),
    },
    {
      id: "date",
      accessorFn: (row) => `${row.date}T${row.time || "00:00"}`,
      header: ({ column }) => <DataTableColumnHeader column={column} title="Date" />,
      cell: ({ row: { original: row } }) => {
        const parsed = parseISODate(row.date);
        return (
          <div className="text-muted-foreground">
            <p className="text-foreground">{parsed ? format(parsed, "MMM d, yyyy") : row.date}</p>
            {row.time ? <p className="mt-0.5 text-xs tabular-nums">{row.time}</p> : null}
          </div>
        );
      },
    },
    {
      id: "customer",
      accessorFn: (row) => row.customerName,
      header: ({ column }) => <DataTableColumnHeader column={column} title="Customer" />,
      meta: { className: "w-44 min-w-40 whitespace-normal" },
      cell: ({ row: { original: row } }) => (
        <div className="min-w-0">
          <p className="font-medium" title={row.customerEmail || undefined}>{row.customerName || "—"}</p>
        </div>
      ),
    },
    {
      id: "route",
      accessorFn: (row) => row.route,
      enableSorting: false,
      header: "Journey",
      meta: { className: "w-[30%] min-w-64 whitespace-normal" },
      cell: ({ row: { original: row } }) => (
        <div className="space-y-2 py-1">
          {row.pickup || row.dropoff ? (
            <div className="relative space-y-2 before:absolute before:top-2 before:bottom-2 before:left-[3px] before:border-l before:border-border">
              <p className="relative flex items-start gap-2.5 text-sm leading-5"><span className="mt-1.5 size-2 shrink-0 rounded-full border border-muted-foreground bg-background" aria-hidden="true" /><span className="line-clamp-2" title={row.pickup}><span className="sr-only">Pickup: </span>{row.pickup || "Pickup not recorded"}</span></p>
              <p className="relative flex items-start gap-2.5 text-sm leading-5 text-muted-foreground"><span className="mt-1.5 size-2 shrink-0 rounded-sm bg-muted-foreground" aria-hidden="true" /><span className="line-clamp-2" title={row.dropoff}><span className="sr-only">Destination: </span>{row.dropoff || "Destination not recorded"}</span></p>
            </div>
          ) : <p>{row.route}</p>}
          <p className="pl-[18px] text-xs text-muted-foreground">{row.chauffeurId ? row.chauffeurName : "Unassigned chauffeur"}</p>
        </div>
      ),
    },
    {
      id: "service",
      accessorFn: (row) => row.tripType.toLowerCase(),
      filterFn: facetFilter,
      enableSorting: false,
      header: () => null,
      cell: () => null,
      meta: { className: "hidden" },
    },
    {
      id: "status",
      accessorKey: "status",
      filterFn: facetFilter,
      header: ({ column }) => <DataTableColumnHeader column={column} title="Status" />,
      cell: ({ row: { original: row } }) => (
        <div className="space-y-2">
          <BookingStatusBadge status={row.status} />
          <div className="text-xs text-muted-foreground"><Status tone={PAYMENT_TONES[row.paymentState]}>{paymentStateLabel(row.paymentState)}</Status></div>
        </div>
      ),
    },
    {
      id: "value",
      accessorKey: "bookedCents",
      header: ({ column }) => <DataTableColumnHeader column={column} title="Value" />,
      meta: { align: "right", cellClassName: "tabular-nums" },
      cell: ({ row: { original: row } }) => (
        <div>
          <p className="font-medium">{formatMoneyCents(row.bookedCents)}</p>
          {row.paymentCents > 0 ? <p className="mt-1 text-xs text-muted-foreground">{formatMoneyCents(row.paymentCents)} payment</p> : null}
        </div>
      ),
    },
    {
      id: "paymentState",
      accessorKey: "paymentState",
      filterFn: facetFilter,
      enableSorting: false,
      header: () => null,
      cell: () => null,
      meta: { className: "hidden" },
    },
  ], []);

  return (
    <DataTable
      className={styles.ledger}
      hiddenColumns={["service", "paymentState"]}
      columns={columns}
      data={rows}
      loading={loading}
      getRowId={(row) => row.reference}
      searchText={(row) => `${row.reference} ${row.baseReference} ${row.customerName} ${row.customerEmail} ${row.route} ${row.pickup} ${row.dropoff} ${row.chauffeurName}`}
      searchPlaceholder="Search reference, customer, route, or chauffeur"
      facets={facets}
      initialSorting={[{ id: "date", desc: true }]}
      pageSize={10}
      noun="trips"
      emptyTitle="No trips in this period"
      emptyDescription="Choose a wider date range or clear a filter."
    />
  );
}
