"use client";

import { RoundTripBadge } from "@/components/booking/RoundTripBadge";
import { ridePrice } from "@/lib/ride-price";
import { useState } from "react";
import { toast } from "sonner";
import Link from "next/link";
import { ArrowRight, AtSign, BookOpen, CheckCircle2, Clock, Copy, ExternalLink, Eye, FileText, Mail, MoreHorizontal, Navigation, Plane, RotateCcw, Trash2, XCircle } from "lucide-react";
import { useRouter } from "next/navigation";
import { MessageComposer } from "@/components/notifications/MessageComposer";
import { Button } from "@/components/admin-ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/admin-ui/dropdown-menu";
import { Section } from "@/components/admin-ui/page";
import { DataTable, DataTableColumnHeader, type DataTableColumnDef } from "@/components/admin-ui/data-table";
import type { DashboardBooking } from "../types";
import { formatPrice } from "../utils";
import { StatusBadge } from "./status-badge";

interface Props {
  bookings: DashboardBooking[];
  loading: boolean;
  onSelect?: (booking: DashboardBooking) => void;
  onStatusChange?: (reference: string, status: string) => Promise<unknown> | unknown;
  onDelete?: (reference: string) => Promise<unknown> | unknown;
  isAdmin?: boolean;
}

export function RecentBookingsTable({ bookings, loading, onSelect, onStatusChange, onDelete, isAdmin = false }: Props) {
  const router = useRouter();
  const [messageTarget, setMessageTarget] = useState<DashboardBooking | null>(null);
  const [messageOpen, setMessageOpen] = useState(false);

  const copyText = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast.success(`${label} copied`);
    } catch {
      toast.error(`Unable to copy ${label.toLowerCase()}`);
    }
  };

  const columns: DataTableColumnDef<DashboardBooking>[] = [
    {
      id: "name",
      accessorFn: (b) => b.name,
      header: ({ column }) => <DataTableColumnHeader column={column} title="Passenger" />,
      cell: ({ row }) => <span className="font-medium">{row.original.name}</span>,
    },
    {
      id: "service",
      accessorFn: (b) => b.tripType,
      header: ({ column }) => <DataTableColumnHeader column={column} title="Service" />,
      meta: { className: "text-muted-foreground" },
      cell: ({ row }) => {
        const b = row.original;
        return (
          <span className="inline-flex items-center gap-2.5 capitalize">
            <span className="inline-flex items-center gap-1.5">
              {b.tripType === "airport" ? <Plane className="size-3.5" /> : b.tripType === "hourly" ? <Clock className="size-3.5" /> : <Navigation className="size-3.5" />}
              {b.tripType}
            </span>
            {b.roundTrip && <RoundTripBadge leg={b.roundTrip.leg} />}
          </span>
        );
      },
    },
    {
      id: "date",
      accessorFn: (b) => `${b.date} ${b.time ?? ""}`,
      header: ({ column }) => <DataTableColumnHeader column={column} title="Date" />,
      meta: { className: "text-muted-foreground" },
      cell: ({ row }) => new Date(row.original.date).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }),
    },
    {
      id: "value",
      accessorFn: (b) => ridePrice(b),
      header: ({ column }) => <DataTableColumnHeader column={column} title="Value" />,
      meta: { className: "tabular-nums" },
      cell: ({ row }) => formatPrice(ridePrice(row.original)),
    },
    {
      id: "status",
      accessorFn: (b) => b.status,
      header: ({ column }) => <DataTableColumnHeader column={column} title="Status" />,
      cell: ({ row }) => <StatusBadge status={row.original.status} />,
    },
    {
      id: "actions",
      enableSorting: false,
      header: () => null,
      cell: ({ row }) => {
        const b = row.original;
        const hasStatusActions = b.status === "pending" || b.status === "confirmed" || b.status === "accepted" || b.status === "cancelled" || b.status === "rejected";
        return (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon-sm" className="text-muted-foreground" aria-label={`Actions for ${b.reference}`}>
                <MoreHorizontal />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56">
              <DropdownMenuItem onClick={() => onSelect?.(b)}>
                <Eye className="size-4" /> View details
              </DropdownMenuItem>
              <DropdownMenuItem asChild>
                <Link href={`/admin/bookings?ref=${encodeURIComponent(b.roundTrip?.bookingReference || b.reference)}`}>
                  <ExternalLink className="size-4" /> Open in Bookings
                </Link>
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => { setMessageTarget(b); setMessageOpen(true); }}>
                <Mail className="size-4" /> Message passenger
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => router.push(`/api/admin/invoices/${encodeURIComponent(b.reference)}/pdf`)}>
                <FileText className="size-4" /> Download invoice
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={() => void copyText(b.reference, "Booking reference")}>
                <Copy className="size-4" /> Copy reference
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => void copyText(b.email, "Email")}>
                <AtSign className="size-4" /> Copy email
              </DropdownMenuItem>
              {isAdmin && hasStatusActions && (
                <>
                  <DropdownMenuSeparator />
                  {b.status === "pending" && (
                    <>
                      <DropdownMenuItem onClick={() => void onStatusChange?.(b.reference, "confirmed")} className="text-success">
                        <CheckCircle2 className="size-4" /> Confirm
                      </DropdownMenuItem>
                      <DropdownMenuItem onClick={() => void onStatusChange?.(b.reference, "rejected")} className="text-destructive">
                        <XCircle className="size-4" /> Reject
                      </DropdownMenuItem>
                    </>
                  )}
                  {(b.status === "confirmed" || b.status === "accepted") && (
                    <DropdownMenuItem onClick={() => void onStatusChange?.(b.reference, "cancelled")} className="text-destructive">
                      <XCircle className="size-4" /> Cancel booking
                    </DropdownMenuItem>
                  )}
                  {(b.status === "cancelled" || b.status === "rejected") && (
                    <DropdownMenuItem onClick={() => void onStatusChange?.(b.reference, "confirmed")} className="text-success">
                      <RotateCcw className="size-4" /> Restore booking
                    </DropdownMenuItem>
                  )}
                </>
              )}
              {isAdmin && (
                <>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={() => void onDelete?.(b.reference)} className="text-destructive">
                    <Trash2 className="size-4" /> Delete
                  </DropdownMenuItem>
                </>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        );
      },
    },
  ];

  return (
    <>
    <MessageComposer
      open={messageOpen}
      onOpenChange={setMessageOpen}
      initialRiderReference={messageTarget?.reference}
      initialRiderEmail={messageTarget?.email}
      initialRiderName={messageTarget?.name}
    />
    <Section
      title="Recent bookings"
      actions={
        <Button variant="ghost" size="sm" className="-mr-3.5 text-muted-foreground" asChild>
          <Link href="/admin/bookings">View all <ArrowRight /></Link>
        </Button>
      }
    >
      <DataTable
        columns={columns}
        data={bookings}
        loading={loading}
        getRowId={(b) => `${b.reference}-${b.date}-${b.time}-${b.tripType}`}
        onRowClick={onSelect}
        showToolbar={false}
        pageSize={0}
        noun=""
        emptyIcon={<BookOpen />}
        emptyTitle="No bookings yet"
        emptyDescription="Reservations will appear here once clients book."
      />
    </Section>
    </>
  );
}
