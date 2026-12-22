"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { Loader2, RefreshCw, Lock } from "lucide-react";
import { ChauffeurCalendar, type Booking } from "@/components/booking/ChauffeurCalendar";
import { BookingDetailDialog } from "@/components/booking/BookingDetailDialog";
import { useAdmin } from "../context";
import { Button } from "@/components/admin-ui/button";
import { ConfirmDialog } from "@/components/admin-ui/confirm-dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/admin-ui/select";
import type { BlockedSlot } from "./types";
import { BlockCalendarDialog } from "./components/block-calendar-dialog";
import { CalendarSubscribeActions } from "../components/calendar-subscribe-actions";

const EMPTY_BLOCK_FORM = {
  title: "",
  date: "",
  endDate: "",
  fullDay: false,
  time: "",
  duration: 60,
  recurring: "none",
  chauffeurId: "",
};

export default function CalendarPage() {
  const searchParams = useSearchParams();
  const { chauffeurs, currentRole, selectedChauffeurId, setSelectedChauffeurId } = useAdmin();
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [blockedSlots, setBlocked] = useState<BlockedSlot[]>([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<Booking | null>(null);
  const [detailOpen, setDetailOpen] = useState(false);
  const [blockOpen, setBlockOpen] = useState(false);
  const [blockForm, setBlockForm] = useState(EMPTY_BLOCK_FORM);
  const [pendingDelete, setPendingDelete] = useState<string | null>(null);
  const [pendingDeleteBlock, setPendingDeleteBlock] = useState<{ id: number; title: string } | null>(null);

  useEffect(() => {
    if (currentRole.type !== "admin") return;
    const chauffeurParam = searchParams.get("chauffeur");
    if (!chauffeurParam) return;
    setSelectedChauffeurId(chauffeurParam);
  }, [currentRole.type, searchParams, setSelectedChauffeurId]);

  const fetchAll = async () => {
    setLoading(true);
    try {
      const [bRes, blRes] = await Promise.all([
        fetch("/api/admin/bookings"),
        fetch("/api/admin/blocked"),
      ]);
      const [bData, blData] = await Promise.all([bRes.json(), blRes.json()]);
      if (bData.success) setBookings(bData.bookings);
      if (blData.success) setBlocked(blData.blocks);
    } catch {
      toast.error("Failed to load data");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchAll(); }, []);

  const handleStatusChange = async (reference: string, newStatus: string) => {
    const promise = fetch("/api/admin/bookings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reference, status: newStatus }),
    }).then(async (res) => {
      const data = await res.json();
      if (!data.success) throw new Error(data.error);
      setBookings((prev) => prev.map((b) => b.reference === reference ? { ...b, status: newStatus } : b));
      setSelected((p) => p?.reference === reference ? { ...p, status: newStatus } : p);
      return data;
    });
    toast.promise(promise, { loading: "Updating…", success: `Booking ${reference} → ${newStatus}`, error: (e: Error) => e.message });
    return promise;
  };

  const requestDeleteBooking = (reference: string) => {
    setPendingDelete(reference);
    return false;
  };

  const confirmDeleteBooking = async () => {
    if (!pendingDelete) return;
    const res = await fetch(`/api/admin/bookings?reference=${encodeURIComponent(pendingDelete)}`, { method: "DELETE" });
    const data = await res.json();
    if (!data.success) throw new Error(data.error || "Failed to delete booking");
    setBookings((prev) => prev.filter((b) => b.reference !== pendingDelete));
    setDetailOpen(false);
    setSelected(null);
    toast.success("Booking deleted");
  };

  const handleChauffeurChange = async (reference: string, chauffeurId: string | null) => {
    try {
      const res = await fetch("/api/admin/bookings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reference, chauffeurId }),
      });
      const data = await res.json();
      if (!data.success) throw new Error(data.error);
      toast.success("Chauffeur updated");
      setBookings((prev) => prev.map((b) => b.reference === reference ? { ...b, chauffeurId } : b));
      setSelected((p) => p?.reference === reference ? { ...p, chauffeurId } : p);
      return true;
    } catch (err) {
      toast.error("Failed", { description: err instanceof Error ? err.message : "Unknown error" });
      return false;
    }
  };

  const handleCreateBlock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!blockForm.title || !blockForm.date) { toast.error("Title and start date are required"); return; }
    const promise = fetch("/api/admin/blocked", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: blockForm.title,
        date: blockForm.date,
        endDate: blockForm.endDate || undefined,
        isFullDay: blockForm.fullDay,
        time: blockForm.fullDay ? "00:00" : blockForm.time,
        duration: blockForm.fullDay ? 1440 : blockForm.duration,
        recurring: blockForm.recurring,
        chauffeurId: currentRole.type === "chauffeur" ? currentRole.id : (blockForm.chauffeurId || null),
      }),
    }).then(async (res) => {
      const data = await res.json();
      if (!data.success) throw new Error(data.error);
      setBlocked((prev) => [...prev, data.block]);
      setBlockOpen(false);
      setBlockForm(EMPTY_BLOCK_FORM);
      return data;
    });
    toast.promise(promise, { loading: "Scheduling…", success: "Blockout created", error: (e: Error) => e.message });
  };

  const requestDeleteBlock = (id: number) => {
    const block = blockedSlots.find((item) => item.id === id);
    setPendingDeleteBlock({ id, title: block?.title ?? "blocked time" });
  };

  const confirmDeleteBlock = async () => {
    if (!pendingDeleteBlock) return;
    const res = await fetch(`/api/admin/blocked?id=${pendingDeleteBlock.id}`, { method: "DELETE" });
    const data = await res.json();
    if (!data.success) throw new Error(data.error || "Failed to remove block");
    setBlocked((prev) => prev.filter((b) => b.id !== pendingDeleteBlock.id));
    toast.success("Block removed");
  };

  const activeBookings = bookings.filter((b) =>
    currentRole.type === "chauffeur"
      ? b.chauffeurId === currentRole.id
      : selectedChauffeurId === null || b.chauffeurId === selectedChauffeurId
  );
  const activeBlocks = blockedSlots.filter((b) =>
    currentRole.type === "chauffeur"
      ? b.chauffeurId === currentRole.id || b.chauffeurId == null
      : selectedChauffeurId === null
        ? true
        : b.chauffeurId === selectedChauffeurId || b.chauffeurId == null
  );
  const visibleChauffeurs = currentRole.type === "admin" && selectedChauffeurId !== null
    ? chauffeurs.filter((c) => c.id === selectedChauffeurId)
    : chauffeurs;

  if (loading) {
    return (
      <div className="flex items-center justify-center h-[calc(100dvh-4rem)] text-muted-foreground gap-2">
        <Loader2 className="size-5 animate-spin" />
        <span className="text-sm">Loading calendar…</span>
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col gap-8 overflow-hidden px-5 pt-6 pb-6 md:px-10 md:pt-8">
      <div className="flex shrink-0 flex-wrap items-start justify-between gap-x-8 gap-y-5">
        <div>
          <h1 className="ds-page-title">Calendar</h1>
          <p className="mt-1.5 text-sm text-muted-foreground">
            {selectedChauffeurId === null
              ? "All chauffeur schedules"
              : `${chauffeurs.find((c) => c.id === selectedChauffeurId)?.name ?? "Chauffeur"} schedule`}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          {currentRole.type === "admin" && (
            <Select
              value={selectedChauffeurId === null ? "__all__" : String(selectedChauffeurId)}
              onValueChange={(value) => setSelectedChauffeurId(value === "__all__" ? null : value)}
            >
              <SelectTrigger className="w-48">
                <SelectValue placeholder="All chauffeurs" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="__all__">All chauffeurs</SelectItem>
                {chauffeurs.map((c) => (
                  <SelectItem key={c.id} value={String(c.id)}>{c.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
          <Button variant="ghost" size="icon" className="text-muted-foreground" aria-label="Refresh" title="Refresh" onClick={fetchAll} disabled={loading}>
            {loading ? <Loader2 className="animate-spin" /> : <RefreshCw />}
          </Button>
          {currentRole.type === "admin" && <CalendarSubscribeActions />}
          {currentRole.type === "admin" && (
            <Button onClick={() => setBlockOpen(true)}>
              <Lock /> Block time
            </Button>
          )}
        </div>
      </div>

      <ChauffeurCalendar
        className="flex-1 min-h-0"
        bookings={activeBookings}
        blockedSlots={activeBlocks}
        chauffeurs={visibleChauffeurs}
        onSelectBooking={(booking) => { setSelected(booking); setDetailOpen(true); }}
        onDeleteBlockedSlot={requestDeleteBlock}
      />

      <BlockCalendarDialog
        open={blockOpen}
        onOpenChange={setBlockOpen}
        blockedSlots={blockedSlots}
        chauffeurs={chauffeurs}
        isAdmin={currentRole.type === "admin"}
        form={blockForm}
        onFormChange={(patch) => setBlockForm((prev) => ({ ...prev, ...patch }))}
        onSubmit={handleCreateBlock}
        onDeleteBlock={requestDeleteBlock}
      />

      <BookingDetailDialog
        booking={selected}
        open={detailOpen}
        onOpenChange={setDetailOpen}
        chauffeurs={chauffeurs}
        role={currentRole.type === "admin" ? "admin" : "chauffeur"}
        onStatusChange={handleStatusChange}
        onDelete={requestDeleteBooking}
        onChauffeurChange={handleChauffeurChange}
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
        onConfirm={confirmDeleteBooking}
      />

      <ConfirmDialog
        open={pendingDeleteBlock !== null}
        onOpenChange={(open) => { if (!open) setPendingDeleteBlock(null); }}
        title="Remove blocked time?"
        description={<>
          Remove <span className="font-medium text-foreground">{pendingDeleteBlock?.title}</span> from the calendar? This cannot be undone.
        </>}
        confirmLabel="Remove block"
        pendingLabel="Removing…"
        onConfirm={confirmDeleteBlock}
      />
    </div>
  );
}
