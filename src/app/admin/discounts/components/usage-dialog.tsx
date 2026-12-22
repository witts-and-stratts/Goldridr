"use client";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/admin-ui/dialog";
import Link from "next/link";
import { ArrowUpRight, CalendarClock, Copy, MoreHorizontal, TicketPercent } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/admin-ui/button";
import { DataTable, DataTableColumnHeader, facetFilter, type DataTableColumnDef, type DataTableFacet } from "@/components/admin-ui/data-table";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/admin-ui/dropdown-menu";
import { ScrollArea } from "@/components/ui/scroll-area";
import { BookingStatusBadge } from "@/components/booking/BookingStatusBadge";
import { formatBookingStatus } from "@/lib/booking-status-label";
import type { DiscountCode, DiscountUsage } from "../types";
import { formatMoney } from "../utils";

function formatTrip(date: string, time: string) {
  const parsed = new Date(`${date}T${time || "00:00"}`);
  if (Number.isNaN(parsed.getTime())) return `${date} ${time}`.trim();
  return `${parsed.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })} at ${parsed.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}`;
}

const bookingHref = (reference: string) => `/admin/bookings?ref=${encodeURIComponent(reference)}`;

const copyReference = (reference: string) => navigator.clipboard.writeText(reference).then(
  () => toast.success("Booking reference copied"),
  () => toast.error("Couldn't copy to clipboard"),
);

const columns: DataTableColumnDef<DiscountUsage>[] = [
  {
    id: "booking",
    accessorFn: (usage) => usage.bookingReference,
    header: ({ column }) => <DataTableColumnHeader column={column} title="Booking" />,
    cell: ({ row }) => (
      <>
        <Link
          href={bookingHref(row.original.bookingReference)}
          className="inline-flex items-center gap-1 font-medium tabular-nums underline-offset-4 hover:underline focus-visible:underline focus-visible:outline-none"
        >
          {row.original.bookingReference}
          <ArrowUpRight className="size-3.5 text-muted-foreground" aria-hidden />
        </Link>
        <div className="mt-0.5 text-xs"><BookingStatusBadge status={row.original.bookingStatus} /></div>
      </>
    ),
  },
  {
    id: "status",
    accessorFn: (usage) => usage.bookingStatus,
    enableHiding: true,
    filterFn: facetFilter,
  },
  {
    id: "rider",
    accessorFn: (usage) => usage.customerName,
    header: ({ column }) => <DataTableColumnHeader column={column} title="Rider" />,
    meta: { className: "max-w-56" },
    cell: ({ row }) => (
      <>
        <p className="truncate font-medium">{row.original.customerName}</p>
        <p className="truncate text-xs text-muted-foreground" title={row.original.customerEmail}>{row.original.customerEmail}</p>
      </>
    ),
  },
  {
    id: "trip",
    accessorFn: (usage) => `${usage.tripDate}T${usage.tripTime || "00:00"}`,
    header: ({ column }) => <DataTableColumnHeader column={column} title="Trip" />,
    cell: ({ row }) => (
      <>
        <p className="capitalize">{row.original.tripType === "city" ? "Around town" : row.original.tripType}</p>
        <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <CalendarClock className="size-3.5" aria-hidden />
          {formatTrip(row.original.tripDate, row.original.tripTime)}
        </p>
      </>
    ),
  },
  {
    id: "original",
    accessorFn: (usage) => usage.originalAmountCents,
    header: ({ column }) => <DataTableColumnHeader column={column} title="Original" />,
    meta: { align: "right", className: "tabular-nums text-muted-foreground" },
    cell: ({ row }) => formatMoney(row.original.originalAmountCents),
  },
  {
    id: "discount",
    accessorFn: (usage) => usage.discountAmountCents,
    header: ({ column }) => <DataTableColumnHeader column={column} title="Discount" />,
    meta: { align: "right", className: "tabular-nums text-success" },
    cell: ({ row }) => `−${formatMoney(row.original.discountAmountCents)}`,
  },
  {
    id: "final",
    accessorFn: (usage) => usage.finalAmountCents,
    header: ({ column }) => <DataTableColumnHeader column={column} title="Final" />,
    meta: { align: "right", className: "font-medium tabular-nums" },
    cell: ({ row }) => formatMoney(row.original.finalAmountCents),
  },
  {
    id: "actions",
    enableSorting: false,
    header: () => <span className="sr-only">Actions</span>,
    cell: ({ row }) => (
      <div className="flex justify-end">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon-sm" className="text-muted-foreground" aria-label={`Actions for ${row.original.bookingReference}`}>
              <MoreHorizontal className="size-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-48">
            <DropdownMenuItem asChild>
              <Link href={bookingHref(row.original.bookingReference)}><ArrowUpRight className="size-4" />Open booking</Link>
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => void copyReference(row.original.bookingReference)}><Copy className="size-4" />Copy reference</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    ),
  },
];

export function UsageDialog({ usageCode, onClose }: { usageCode: DiscountCode | null; onClose: () => void }) {
  const usages = usageCode?.usages ?? [];
  const statuses = Array.from(new Set(usages.map((usage) => usage.bookingStatus))).sort();
  const facets: DataTableFacet[] = statuses.length > 1
    ? [{ columnId: "status", title: "Status", options: statuses.map((status) => ({ label: formatBookingStatus(status), value: status })) }]
    : [];

  return (
    <Dialog open={Boolean(usageCode)} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-5xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <TicketPercent className="size-5" />
            {usageCode?.code} usage
          </DialogTitle>
          <DialogDescription>
            {usageCode?.trackedRedemptions || 0} tracked booking redemptions, {formatMoney(usageCode?.totalDiscountCents || 0)} granted.
          </DialogDescription>
        </DialogHeader>
        <ScrollArea className="min-h-0 [&>[data-slot=scroll-area-viewport]]:max-h-[60vh]">
          <DataTable
            key={usageCode?.id ?? "none"}
            columns={columns}
            data={usages}
            getRowId={(usage) => usage.bookingReference}
            searchText={usages.length > 5 ? (usage) => `${usage.bookingReference} ${usage.customerName} ${usage.customerEmail}` : undefined}
            searchPlaceholder="Search booking, rider or email"
            facets={facets}
            initialSorting={[{ id: "trip", desc: true }]}
            pageSize={10}
            noun="bookings"
            emptyIcon={<TicketPercent />}
            emptyTitle="Not used yet"
            emptyDescription="This code has not been used on a stored booking."
            hiddenColumns={["status"]}
          />
        </ScrollArea>
      </DialogContent>
    </Dialog>
  );
}
