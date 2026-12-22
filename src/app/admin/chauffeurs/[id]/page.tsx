"use client";

import { RoundTripBadge } from "@/components/booking/RoundTripBadge";
import { ridePrice } from "@/lib/ride-price";
import { useState } from "react";
import { useParams } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { qk } from "@/lib/query-keys";
import { useAdmin } from "../../context";
import {
  ArrowLeft, CalendarDays, BookOpen,
  CheckCircle2, XCircle, MoreHorizontal, Trash2, Copy, Eye, ExternalLink, FileText,
} from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/admin-ui/button";
import { ConfirmDialog } from "@/components/admin-ui/confirm-dialog";
import { EmptyState, Page, PageHeader, Section, Stats } from "@/components/admin-ui/page";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/admin-ui/avatar";
import { Status } from "@/components/admin-ui/status";
import { Skeleton } from "@/components/admin-ui/skeleton";
import { DataTable, DataTableColumnHeader, facetFilter, type DataTableColumnDef } from "@/components/admin-ui/data-table";
import { formatBookingStatus } from "@/lib/booking-status-label";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem,
  DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/admin-ui/dropdown-menu";
import { BookingDetailDialog, type BookingDetail } from "@/components/booking/BookingDetailDialog";
import { BookingStatusBadge } from "@/components/booking/BookingStatusBadge";

interface Vehicle {
  id: number;
  make: string;
  model: string;
  year?: number | null;
  colour?: string | null;
  plate?: string | null;
  status: string;
}

interface AdminChauffeur {
  id: string;
  name: string;
  email: string;
  phone?: string;
  status: string;
  avatarUrl?: string | null;
  vehicle?: Vehicle | null;
}

const SERVICE_OPTIONS = [
  { value: "airport", label: "Airport" },
  { value: "city", label: "Around Town" },
  { value: "hourly", label: "Hourly" },
];

const copyText = (text: string, label: string) =>
  navigator.clipboard.writeText(text).then(() => toast.success(`${label} copied`), () => toast.error(`Unable to copy ${label.toLowerCase()}`));

const formatPrice = (n?: number) =>
  Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(n || 0);


function ChauffeurStatusBadge({ status }: { status: string }) {
  const s = status?.toLowerCase();
  const tone = s === "active" ? "success" : s === "inactive" || s === "suspended" ? "danger" : "neutral";
  return <Status tone={tone} className="capitalize">{status}</Status>;
}

const STAT_LABELS = ["Upcoming", "Pending", "Confirmed", "Revenue generated"];

function Detail({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="mt-1 text-sm">{children}</dd>
    </div>
  );
}

export default function ChauffeurDashboardPage() {
  const { id } = useParams<{ id: string }>();
  const queryClient = useQueryClient();
  const { chauffeurs: adminChauffeurs } = useAdmin();
  const [selected, setSelected] = useState<BookingDetail | null>(null);
  const [pendingDelete, setPendingDelete] = useState<string | null>(null);

  const { data: chauffeurs = [], isPending: chauffeursPending } = useQuery<AdminChauffeur[]>({
    queryKey: qk.chauffeurs(),
    queryFn: async () => {
      const res = await fetch("/api/admin/chauffeurs");
      const data = await res.json();
      if (!data.success) throw new Error(data.error ?? "Failed to load chauffeurs");
      return data.chauffeurs;
    },
  });

  const { data: allBookings = [], isPending: bookingsPending } = useQuery<BookingDetail[]>({
    queryKey: qk.bookings(),
    queryFn: async () => {
      const res = await fetch("/api/admin/bookings");
      const data = await res.json();
      if (!data.success) throw new Error(data.error ?? "Failed to load bookings");
      return data.bookings;
    },
  });

  const handleStatusChange = async (reference: string, newStatus: string) => {
    const promise = fetch("/api/admin/bookings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reference, status: newStatus }),
    }).then(async (res) => {
      const data = await res.json();
      if (!data.success) throw new Error(data.error);
      await queryClient.invalidateQueries({ queryKey: qk.bookings() });
      setSelected((prev) => prev ? { ...prev, status: newStatus } : null);
    });
    toast.promise(promise, { loading: "Updating…", success: `Booking → ${newStatus}`, error: "Failed to update" });
    return promise;
  };

  const handleChauffeurChange = async (reference: string, chauffeurId: string | null) => {
    const promise = fetch("/api/admin/bookings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reference, chauffeurId }),
    }).then(async (res) => {
      const data = await res.json();
      if (!data.success) throw new Error(data.error);
      await queryClient.invalidateQueries({ queryKey: qk.bookings() });
      setSelected((prev) => prev ? { ...prev, chauffeurId } : null);
    });
    toast.promise(promise, { loading: "Assigning…", success: "Chauffeur updated", error: "Failed to assign" });
    return promise;
  };

  const requestDelete = (reference: string) => {
    setPendingDelete(reference);
    return false;
  };

  const confirmDelete = async () => {
    if (!pendingDelete) return;
    const res = await fetch(`/api/admin/bookings?reference=${encodeURIComponent(pendingDelete)}`, { method: "DELETE" });
    const data = await res.json();
    if (!data.success) throw new Error(data.error || "Failed to delete booking");
    await queryClient.invalidateQueries({ queryKey: qk.bookings() });
    setSelected(null);
    toast.success("Booking deleted");
  };

  const loading = chauffeursPending || bookingsPending;
  const chauffeur = chauffeurs.find((c) => c.id === id);
  const bookings = allBookings.filter((b) => b.chauffeurId === id);

  const confirmed = bookings.filter((b) => b.status === "confirmed" || b.status === "accepted");
  const pending = bookings.filter((b) => b.status === "pending");
  const upcoming = bookings.filter((b) => {
    const d = new Date(b.date);
    return d >= new Date() && (b.status === "confirmed" || b.status === "accepted");
  });
  const revenue = confirmed.reduce(
    (sum, b) => sum + ridePrice(b),
    0,
  );

  const statusOptions = Array.from(new Set(bookings.map((b) => b.status))).map((status) => ({ value: status, label: formatBookingStatus(status) }));

  const columns: DataTableColumnDef<BookingDetail>[] = [
    {
      id: "name",
      accessorFn: (b) => b.name,
      header: ({ column }) => <DataTableColumnHeader column={column} title="Passenger" />,
      meta: { cellClassName: "font-medium" },
    },
    {
      id: "service",
      accessorFn: (b) => b.tripType,
      filterFn: facetFilter,
      header: ({ column }) => <DataTableColumnHeader column={column} title="Service" />,
      meta: { className: "text-muted-foreground" },
      cell: ({ row }) => (
        <span className="inline-flex items-center gap-2.5 capitalize">
          {row.original.tripType}
          {row.original.roundTrip && <RoundTripBadge leg={row.original.roundTrip.leg} />}
        </span>
      ),
    },
    {
      id: "from",
      accessorFn: (b) => b.tripDetails?.pickupLocation || b.tripDetails?.pickup || "—",
      header: ({ column }) => <DataTableColumnHeader column={column} title="From" />,
      meta: { className: "text-muted-foreground" },
      cell: ({ getValue }) => <p className="max-w-44 truncate" title={String(getValue())}>{String(getValue())}</p>,
    },
    {
      id: "pickup",
      accessorFn: (b) => `${b.date} ${b.time ?? ""}`,
      header: ({ column }) => <DataTableColumnHeader column={column} title="Pick-up time" />,
      cell: ({ row }) => <>
        {new Date(row.original.date).toLocaleDateString("en-US", { month: "short", day: "numeric" })}
        <span className="ml-2 text-muted-foreground tabular-nums">{row.original.time}</span>
      </>,
    },
    {
      id: "value",
      accessorFn: (b) => ridePrice(b),
      header: ({ column }) => <DataTableColumnHeader column={column} title="Value" />,
      meta: { className: "tabular-nums" },
      cell: ({ getValue }) => formatPrice(getValue() as number),
    },
    {
      id: "status",
      accessorFn: (b) => b.status,
      filterFn: facetFilter,
      header: ({ column }) => <DataTableColumnHeader column={column} title="Status" />,
      cell: ({ row }) => <BookingStatusBadge status={row.original.status} />,
    },
    {
      id: "actions",
      enableSorting: false,
      header: () => null,
      cell: ({ row }) => {
        const b = row.original;
        return (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon-sm" className="text-muted-foreground" aria-label={`Actions for ${b.reference}`}>
                <MoreHorizontal />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-52">
              <DropdownMenuItem onClick={() => setSelected(b)}>
                <Eye className="size-4" /> View details
              </DropdownMenuItem>
              <DropdownMenuItem asChild>
                <Link href={`/admin/bookings?ref=${encodeURIComponent(b.roundTrip?.bookingReference || b.reference)}`}>
                  <ExternalLink className="size-4" /> Open in Bookings
                </Link>
              </DropdownMenuItem>
              <DropdownMenuItem asChild>
                <a href={`/api/admin/invoices/${encodeURIComponent(b.reference)}/pdf`}>
                  <FileText className="size-4" /> Download invoice
                </a>
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => void copyText(b.reference, "Booking reference")}>
                <Copy className="size-4" /> Copy reference
              </DropdownMenuItem>
              {(b.status === "pending" || b.status === "confirmed" || b.status === "accepted") && <DropdownMenuSeparator />}
              {b.status === "pending" && (
                <>
                  <DropdownMenuItem onClick={() => handleStatusChange(b.reference, "confirmed")} className="text-success">
                    <CheckCircle2 className="size-4" /> Confirm
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => handleStatusChange(b.reference, "rejected")} className="text-destructive">
                    <XCircle className="size-4" /> Reject
                  </DropdownMenuItem>
                </>
              )}
              {(b.status === "confirmed" || b.status === "accepted") && (
                <DropdownMenuItem onClick={() => handleStatusChange(b.reference, "cancelled")} className="text-destructive">
                  <XCircle className="size-4" /> Cancel booking
                </DropdownMenuItem>
              )}
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={() => requestDelete(b.reference)} className="text-destructive">
                <Trash2 className="size-4" /> Delete
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        );
      },
    },
  ];

  return (
    <Page>
      <Button variant="ghost" size="sm" className="mb-4 -ml-3.5 text-muted-foreground" asChild>
        <Link href="/admin/chauffeurs"><ArrowLeft /> Chauffeurs</Link>
      </Button>
      <PageHeader
        title={
          <span className="flex items-center gap-4">
            <Avatar className="size-14">
              <AvatarImage src={chauffeur?.avatarUrl ?? undefined} alt="" />
              <AvatarFallback className="text-lg">{chauffeur?.name.charAt(0).toUpperCase()}</AvatarFallback>
            </Avatar>
            {loading ? <Skeleton className="h-8 w-48" /> : (chauffeur?.name ?? "Chauffeur")}
          </span>
        }
        actions={!loading && chauffeur ? <>
          <Button variant="outline" asChild>
            <Link href={`/admin/calendar?chauffeur=${id}`}><CalendarDays /> Calendar</Link>
          </Button>
          <Button variant="outline" asChild>
            <Link href={`/admin/bookings?chauffeur=${id}`}><BookOpen /> All bookings</Link>
          </Button>
        </> : undefined}
      />

      {loading ? (
        <Stats loading items={STAT_LABELS.map((label) => ({ label, value: null }))} />
      ) : !chauffeur ? (
        <EmptyState title="Chauffeur not found" />
      ) : (
        <>
          <dl className="mb-12 flex flex-wrap gap-x-12 gap-y-5">
            <Detail label="Status"><ChauffeurStatusBadge status={chauffeur.status} /></Detail>
            <Detail label="Email">{chauffeur.email}</Detail>
            {chauffeur.phone && <Detail label="Phone">{chauffeur.phone}</Detail>}
            {chauffeur.vehicle && (
              <Detail label="Vehicle">
                {[chauffeur.vehicle.year, chauffeur.vehicle.make, chauffeur.vehicle.model].filter(Boolean).join(" ")}
                {chauffeur.vehicle.plate && <span className="ml-2 text-muted-foreground">{chauffeur.vehicle.plate}</span>}
              </Detail>
            )}
          </dl>

          <Stats
            items={[
              { label: STAT_LABELS[0], value: upcoming.length },
              { label: STAT_LABELS[1], value: pending.length },
              { label: STAT_LABELS[2], value: confirmed.length },
              { label: STAT_LABELS[3], value: formatPrice(revenue) },
            ]}
          />

          <Section title="Bookings" description={`${bookings.length} booking${bookings.length !== 1 ? "s" : ""}`}>
            <DataTable
              columns={columns}
              data={bookings}
              getRowId={(b) => `${b.reference}-${b.date}-${b.time}-${b.tripType}`}
              onRowClick={setSelected}
              searchText={(b) => `${b.name} ${b.reference} ${b.email ?? ""} ${b.tripDetails?.pickupLocation || b.tripDetails?.pickup || ""}`}
              searchPlaceholder="Search passenger, reference or pickup"
              facets={[
                { columnId: "status", title: "Status", options: statusOptions },
                { columnId: "service", title: "Service", options: SERVICE_OPTIONS },
              ]}
              initialSorting={[{ id: "pickup", desc: true }]}
              noun="bookings"
              emptyIcon={<BookOpen />}
              emptyTitle="No bookings yet"
              emptyDescription="Rides assigned to this chauffeur will appear here."
            />
          </Section>

          <BookingDetailDialog
            booking={selected}
            open={selected !== null}
            onOpenChange={(open) => { if (!open) setSelected(null); }}
            chauffeurs={adminChauffeurs}
            onStatusChange={handleStatusChange}
            onChauffeurChange={handleChauffeurChange}
            onDelete={requestDelete}
          />

          <ConfirmDialog
            open={pendingDelete !== null}
            onOpenChange={(open) => { if (!open) setPendingDelete(null); }}
            title="Delete booking?"
            description={<>
              Delete booking <span className="font-mono text-foreground">{pendingDelete}</span>? This removes the booking record and cannot be undone.
            </>}
            confirmLabel="Delete booking"
            pendingLabel="Deleting…"
            onConfirm={confirmDelete}
          />
        </>
      )}
    </Page>
  );
}
