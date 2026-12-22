"use client";
import { ridePrice } from "@/lib/ride-price";

import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Loader2, RefreshCw } from "lucide-react";
import { Button } from "@/components/admin-ui/button";
import { ConfirmDialog } from "@/components/admin-ui/confirm-dialog";
import { Page, PageHeader } from "@/components/admin-ui/page";
import { useAdmin } from "./context";
import type { DashboardBooking } from "./types";
import { StatsCards } from "./components/stats-cards";
import { DashboardCharts } from "./components/dashboard-charts";
import { RecentBookingsTable } from "./components/recent-bookings-table";
import { CalendarSyncCard } from "./components/calendar-sync-card";
import { BookingDetailDialog } from "@/components/booking/BookingDetailDialog";
import type { BookingDetail } from "@/components/booking/BookingDetailDialog";
import { qk } from "@/lib/query-keys";

export default function DashboardPage() {
  const { currentRole, chauffeurs } = useAdmin();
  const queryClient = useQueryClient();
  const [selectedBooking, setSelectedBooking] = useState<BookingDetail | null>(null);
  const [detailOpen, setDetailOpen] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<string | null>(null);

  const { data: bookingsData, isPending: loading, refetch } = useQuery( {
    queryKey: qk.bookings(),
    queryFn: async () => {
      const res = await fetch("/api/admin/bookings");
      const data = await res.json();
      if ( !data.success ) throw new Error( data.error ?? "Failed to load bookings" );
      return data.bookings as DashboardBooking[];
    },
  } );

  const bookings = bookingsData ?? [];

  const handleStatusChange = async ( reference: string, status: string ) => {
    try {
      const response = await fetch( "/api/admin/bookings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify( { reference, status } ),
      } );
      const data = await response.json();
      if ( !data.success ) throw new Error( data.error );
      setSelectedBooking( current => current?.reference === reference ? { ...current, status } : current );
      await queryClient.invalidateQueries( { queryKey: qk.bookings() } );
      toast.success( `Booking ${ reference } → ${ status }` );
      return true;
    } catch ( error ) {
      toast.error( error instanceof Error ? error.message : "Unable to update booking" );
      return false;
    }
  };

  const handleChauffeurChange = async ( reference: string, chauffeurId: string | null ) => {
    try {
      const response = await fetch( "/api/admin/bookings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify( { reference, chauffeurId } ),
      } );
      const data = await response.json();
      if ( !data.success ) throw new Error( data.error );
      setSelectedBooking( current => current?.reference === reference ? { ...current, chauffeurId } : current );
      await queryClient.invalidateQueries( { queryKey: qk.bookings() } );
      toast.success( "Chauffeur updated" );
      return true;
    } catch ( error ) {
      toast.error( error instanceof Error ? error.message : "Unable to update chauffeur" );
      return false;
    }
  };

  const requestDelete = ( reference: string ) => {
    setPendingDelete( reference );
    return false;
  };

  const confirmDelete = async () => {
    if ( !pendingDelete ) return;
    const response = await fetch( `/api/admin/bookings?reference=${ encodeURIComponent( pendingDelete ) }`, { method: "DELETE" } );
    const data = await response.json();
    if ( !data.success ) throw new Error( data.error || "Unable to delete booking" );
    setSelectedBooking( null );
    setDetailOpen( false );
    await queryClient.invalidateQueries( { queryKey: qk.bookings() } );
    toast.success( "Booking deleted" );
  };

  const active = bookings.filter((b) =>
    currentRole.type === "chauffeur" ? b.chauffeurId === currentRole.id : true
  );

  const stats = {
    total: active.length,
    pending: active.filter((b) => b.status === "pending").length,
    confirmed: active.filter((b) => b.status === "confirmed" || b.status === "accepted").length,
    revenue: active.reduce((sum, b) => {
      if (b.status === "cancelled" || b.status === "rejected") return sum;
      return sum + ridePrice(b);
    }, 0),
  };

  const recent = [...active]
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .slice(0, 6);

  return (
    <Page>
      <PageHeader
        title="Dashboard"
        description={new Date().toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", year: "numeric" })}
        actions={
          <Button variant="ghost" size="icon" className="text-muted-foreground" aria-label="Refresh" title="Refresh" onClick={() => void refetch()} disabled={loading}>
            {loading ? <Loader2 className="animate-spin" /> : <RefreshCw />}
          </Button>
        }
      />

      <StatsCards stats={stats} loading={loading} />
      <DashboardCharts bookings={active} loading={loading} isAdmin={currentRole.type === "admin"} />
      <RecentBookingsTable
        bookings={recent}
        loading={loading}
        onSelect={(b) => { setSelectedBooking(b as BookingDetail); setDetailOpen(true); }}
        onStatusChange={handleStatusChange}
        onDelete={requestDelete}
        isAdmin={currentRole.type === "admin"}
      />
      <CalendarSyncCard />

      <BookingDetailDialog
        booking={selectedBooking}
        open={detailOpen}
        onOpenChange={setDetailOpen}
        chauffeurs={chauffeurs}
        role={currentRole.type === "admin" ? "admin" : "chauffeur"}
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
    </Page>
  );
}
