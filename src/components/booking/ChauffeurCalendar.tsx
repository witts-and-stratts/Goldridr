"use client";

import { RoundTripBadge } from "@/components/booking/RoundTripBadge";
import { Calendar } from "@/components/calendar";
import type { CalendarEvent, CalendarBlockout, CalendarFilterGroup } from "@/components/calendar";

// ── Domain types ───────────────────────────────────────────────────────────────
export interface Booking {
  id: number; reference: string; tripType: string;
  date: string; time: string; duration: number;
  name: string; email: string; phone?: string; notes?: string;
  status: string; chauffeurId?: string | null;
  /** Set on each leg of a round trip; both legs share the booking id. */
  leg?: "outbound" | "return";
  tripDetails: Record<string, string | number | boolean | null | undefined>;
  createdAt: string;
}
export interface BlockedSlot {
  id: number; title: string; date: string; endDate?: string;
  isFullDay?: number; time: string; duration: number;
  recurring: string; chauffeurId?: string | null;
}
export interface Chauffeur { id: string; name: string; email?: string; phone?: string; }

interface ChauffeurCalendarProps {
  bookings: Booking[];
  blockedSlots?: BlockedSlot[];
  chauffeurs?: Chauffeur[];
  onSelectBooking?: (booking: Booking) => void;
  onDeleteBlockedSlot?: (id: number) => void;
  className?: string;
}

// ── Filter groups (mirrors old CATEGORIES) ────────────────────────────────────
const FILTER_GROUPS: CalendarFilterGroup[] = [
  { key: "airport", label: "Airport transfers", color: "bg-info" },
  { key: "hourly",  label: "Hourly charters", color: "bg-plum" },
  { key: "city",    label: "City transfers", color: "bg-brand" },
  { key: "blocked", label: "Blocked times", color: "bg-destructive" },
];

// ── Mapping helpers ────────────────────────────────────────────────────────────
function tripTypeToColor(tripType: string): CalendarEvent["color"] {
  const t = tripType.toLowerCase();
  if (t === "airport") return "blue";
  if (t === "hourly")  return "purple";
  return "amber";
}

function tripTypeToFilterKey(tripType: string): string {
  const t = tripType.toLowerCase();
  if (t === "airport") return "airport";
  if (t === "hourly")  return "hourly";
  return "city";
}

function bookingToEvent(b: Booking): CalendarEvent {
  return {
    id:       b.reference,
    date:     b.date,
    time:     b.time,
    duration: b.duration,
    title:    b.name,
    subtitle: b.reference,
    color:    tripTypeToColor(b.tripType),
    filterKey: tripTypeToFilterKey(b.tripType),
    data:     b,
  };
}

function blockedToBlockout(b: BlockedSlot): CalendarBlockout {
  return {
    id:        String(b.id),
    title:     b.title,
    date:      b.date,
    endDate:   b.endDate,
    isFullDay: b.isFullDay === 1,
    time:      b.time || "00:00",
    duration:  b.duration,
    recurring: b.recurring as CalendarBlockout["recurring"],
  };
}

// ── Booking event card (passed as renderEvent) ────────────────────────────────
function BookingCard({
  event, compact, chauffeurs,
}: {
  event: CalendarEvent;
  compact?: boolean;
  chauffeurs: Chauffeur[];
}) {
  const booking = event.data as Booking;
  const driver = chauffeurs.find((c) => c.id === booking?.chauffeurId);
  const pickup = booking?.tripDetails?.pickupLocation || booking?.tripDetails?.pickup || "";

  if (compact) {
    return (
      <>
        <p className="flex items-center gap-1.5 text-xs tabular-nums text-muted-foreground">
          {event.time}
          {booking?.leg && <RoundTripBadge compact leg={booking.leg} />}
        </p>
        <p className="truncate text-sm font-medium text-foreground">{event.title}</p>
        {driver && <p className="truncate text-xs text-muted-foreground">{driver.name.split(" ")[0]}</p>}
      </>
    );
  }

  return (
    <>
      <p className="flex items-center gap-3 text-xs tabular-nums text-muted-foreground">
        <span>{event.time}</span>
        <span>{event.subtitle}</span>
        {booking?.leg && <RoundTripBadge compact leg={booking.leg} />}
      </p>
      <p className="mt-0.5 truncate text-sm font-medium text-foreground">{event.title}</p>
      {(pickup || driver) && (
        <p className="truncate text-xs text-muted-foreground">
          {[pickup, driver?.name].filter(Boolean).join(" · ")}
        </p>
      )}
    </>
  );
}

// ── Chauffeur list for sidebar extra slot ─────────────────────────────────────
function ChauffeurList({ chauffeurs }: { chauffeurs: Chauffeur[] }) {
  if (!chauffeurs.length) return null;
  return (
    <div className="px-1.5">
      <p className="mb-2 text-sm font-medium text-foreground">Chauffeurs</p>
      {chauffeurs.map((c) => (
        <p key={c.id} className="truncate py-1.5 text-sm text-muted-foreground">{c.name}</p>
      ))}
    </div>
  );
}

// ── Main component ─────────────────────────────────────────────────────────────
export function ChauffeurCalendar({
  bookings,
  blockedSlots = [],
  chauffeurs = [],
  onSelectBooking,
  onDeleteBlockedSlot,
  className,
}: ChauffeurCalendarProps) {
  // Only show non-cancelled bookings
  const activeBookings = bookings.filter(
    (b) => b.status !== "cancelled" && b.status !== "rejected"
  );

  const events    = activeBookings.map(bookingToEvent);
  const blockouts = blockedSlots.map(blockedToBlockout);

  return (
    <Calendar
      className={className}
      events={events}
      blockouts={blockouts}
      filterGroups={FILTER_GROUPS}
      defaultView="week"
      onEventClick={(e) => onSelectBooking?.(e.data as Booking)}
      onBlockoutDelete={(id) => onDeleteBlockedSlot?.(Number(id))}
      renderEvent={(e, view) => (
        <BookingCard
          event={e}
          compact={view === "week"}
          chauffeurs={chauffeurs}
        />
      )}
      sidebarContent={<ChauffeurList chauffeurs={chauffeurs} />}
    />
  );
}
