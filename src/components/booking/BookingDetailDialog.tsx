"use client";

import { RoundTripBadge } from "@/components/booking/RoundTripBadge";
import { useState } from "react";
import { toast } from "sonner";
import {
  ArrowLeftRight, CalendarDays, Clock, Hash, Info, KeyRound, Mail, MapPin, Navigation, Phone, Plane, Receipt, Send, StickyNote, Trash2, UserRound, Users,
} from "lucide-react";
import { Button } from "@/components/admin-ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/admin-ui/dialog";
import { ChauffeurPicker } from "@/components/admin-ui/chauffeur-picker";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/admin-ui/input";
import { Checkbox } from "@/components/admin-ui/checkbox";
import { BookingStatusBadge } from "@/components/booking/BookingStatusBadge";

// ── Types ──────────────────────────────────────────────────────────────────────
export interface BookingDetail {
  id: number;
  reference: string;
  tripType: string;
  date: string;
  time: string;
  name: string;
  email: string;
  phone?: string;
  notes?: string;
  status: string;
  chauffeurId?: string | null;
  pin?: string | null;
  tripDetails: {
    pickupLocation?: string;
    dropoffLocation?: string;
    pickup?: string;
    destination?: string;
    flightNumber?: string;
    terminal?: string;
    passengers?: string | number;
    estimatedTotal?: number;
    estimatedPrice?: number;
    durationHours?: number;
    hourlyRate?: number;
    estimatedDistance?: string | number;
  };
  createdAt: string;
  /** Present when this ride is one leg of a round trip booking. */
  roundTrip?: {
    leg: "outbound" | "return";
    bookingReference: string;
    legChargeCents: number;
    totalCents: number;
    otherLeg: { reference: string; leg?: "outbound" | "return"; date: string; time: string; status: string };
  } | null;
}

interface Chauffeur { id: string; name: string; email?: string; phone?: string; }

interface BookingDetailDialogProps {
  booking: BookingDetail | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  chauffeurs?: Chauffeur[];
  /** "admin" shows all actions; "chauffeur" shows read-only */
  role?: "admin" | "chauffeur";
  onStatusChange?: (reference: string, newStatus: string) => Promise<unknown> | unknown;
  onDelete?: (reference: string) => Promise<unknown> | unknown;
  onChauffeurChange?: (reference: string, chauffeurId: string | null) => Promise<unknown> | unknown;
}

// ── Helpers ────────────────────────────────────────────────────────────────────
const formatPrice = (n?: number) =>
  Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(n || 0);

const initialsFor = (name: string) =>
  name.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]?.toUpperCase() ?? "").join("");

// ── Component ──────────────────────────────────────────────────────────────────
export function BookingDetailDialog({
  booking,
  open,
  onOpenChange,
  chauffeurs = [],
  role = "admin",
  onStatusChange,
  onDelete,
  onChauffeurChange,
}: BookingDetailDialogProps) {
  const [ showMessageComposer, setShowMessageComposer ] = useState( false );
  const [ messageSubject, setMessageSubject ] = useState( "" );
  const [ messageBody, setMessageBody ] = useState( "" );
  const [ messageChannels, setMessageChannels ] = useState( [ "email" ] );
  const [ sending, setSending ] = useState( false );
  if (!booking) return null;

  const roundTrip = booking.roundTrip ?? null;
  // On a round trip the stored estimate is the combined fare, so show what this leg was charged.
  const fare    = roundTrip ? roundTrip.legChargeCents / 100 : booking.tripDetails?.estimatedTotal || booking.tripDetails?.estimatedPrice || 0;
  const pickup  = booking.tripDetails?.pickupLocation || booking.tripDetails?.pickup || "—";
  const dropoff = booking.tripDetails?.dropoffLocation || booking.tripDetails?.destination || "—";
  const initials = initialsFor(booking.name);

  const sendMessage = async () => {
    setSending( true );
    try {
      const response = await fetch( "/api/admin/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify( {
          kind: "booking",
          reference: booking.reference,
          subject: messageSubject,
          message: messageBody,
          channels: messageChannels,
        } ),
      } );
      const data = await response.json();
      if ( !data.success ) throw new Error( data.error );
      setMessageSubject( "" );
      setMessageBody( "" );
      setShowMessageComposer( false );
      onOpenChange( false );
      toast.success( "Passenger message queued" );
    } catch ( error ) {
      toast.error( error instanceof Error ? error.message : "Unable to queue message" );
    } finally {
      setSending( false );
    }
  };

  const closeAfterSuccess = async ( action?: () => Promise<unknown> | unknown ) => {
    if ( !action ) return;
    try {
      const result = await action();
      if ( result !== false && result !== undefined ) onOpenChange( false );
    } catch {
      // Parent actions report errors and keep the dialog available for retry.
    }
  };

  return (
    <>
      <Dialog
        open={open}
        onOpenChange={(nextOpen) => {
          if (!nextOpen && showMessageComposer) return;
          if (!nextOpen) setShowMessageComposer(false);
          onOpenChange(nextOpen);
        }}
      >
        <DialogContent
          className="max-w-2xl p-0 overflow-hidden gap-0 bg-[#181818]"
          onEscapeKeyDown={(event) => {
            if (showMessageComposer) event.preventDefault();
          }}
          onPointerDownOutside={(event) => {
            if (showMessageComposer) event.preventDefault();
          }}
          onInteractOutside={(event) => {
            if (showMessageComposer) event.preventDefault();
          }}
        >
          <div className="sr-only">
            <DialogTitle>Booking {booking.reference}</DialogTitle>
            <DialogDescription>Booking details and management</DialogDescription>
          </div>

          <section className="booking-detail">
            <header className="booking-detail-head">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2 pr-10">
                  <span className="inline-flex items-center gap-1.5 rounded-md border border-border bg-white/[0.04] px-2 py-1 font-mono text-xs tracking-wide text-muted-foreground">
                    <Hash className="size-3 text-muted-foreground/70" />
                    {booking.reference}
                  </span>
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-secondary px-2.5 py-1 text-xs font-medium text-foreground capitalize">
                    {booking.tripType === "airport" ? <Plane className="size-3.5 text-muted-foreground" /> : booking.tripType === "hourly" ? <Clock className="size-3.5 text-muted-foreground" /> : <Navigation className="size-3.5 text-muted-foreground" />}
                    {booking.tripType}
                  </span>
                  {roundTrip && <RoundTripBadge leg={roundTrip.leg} />}
                </div>
                <p className="booking-detail-fare">{formatPrice(fare)}</p>
                {roundTrip && (
                  <p className="mt-1.5 flex items-start gap-1.5 text-sm text-muted-foreground">
                    <Receipt className="mt-1 size-3.5 shrink-0 text-muted-foreground/70" />
                    <span>of {formatPrice(roundTrip.totalCents / 100)} round trip · booking <span className="font-mono text-xs tracking-wide text-foreground/80">{roundTrip.bookingReference}</span></span>
                  </p>
                )}
              </div>
              <div className="booking-detail-meta">
                <span className="inline-flex items-center rounded-full border border-border bg-white/[0.045] px-3 py-1">
                  <BookingStatusBadge status={booking.status} />
                </span>
                <span className="flex items-center gap-1.5 text-sm text-muted-foreground">
                  <CalendarDays className="size-3.5 shrink-0 text-muted-foreground/70" />
                  {new Date(booking.date).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", year: "numeric" })} · {booking.time}
                </span>
              </div>
            </header>
            <div className="booking-detail-body">
              <div className="booking-detail-section">
                <p className="booking-detail-section-head">Contact</p>
                <div className="booking-detail-panel">
                  <div className="booking-detail-contact">
                    <span className="booking-detail-avatar" aria-hidden="true">{initials || <UserRound className="size-4" />}</span>
                    <div className="min-w-0">
                      <p className="text-sm font-medium">{booking.name}</p>
                      <div className="booking-detail-contact-links">
                        <a href={`mailto:${booking.email}`} className="booking-detail-contact-link"><Mail className="size-3.5" />{booking.email}</a>
                        {booking.phone && <a href={`tel:${booking.phone}`} className="booking-detail-contact-link"><Phone className="size-3.5" />{booking.phone}</a>}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
              <div className="booking-detail-section">
                <p className="booking-detail-section-head">Trip</p>
                <div className="booking-detail-panel">
                  <div className="booking-detail-rows">
                    <div className="booking-detail-row">
                      <p className="booking-detail-row-label"><Navigation className="booking-detail-row-icon" />Route</p>
                      <div className="text-sm">
                        <div className="flex items-start gap-2.5">
                          <div className="flex w-3.5 flex-col items-center shrink-0 pt-1.5">
                            <span className="size-2 rounded-full bg-foreground/70 ring-4 ring-foreground/10 block" />
                            {booking.tripType !== "hourly" && <span className="w-px h-4 bg-border block my-0.5" />}
                          </div>
                          <span className="font-medium leading-snug pb-1">{pickup}</span>
                        </div>
                        {booking.tripType !== "hourly" && <div className="flex items-start gap-2.5"><MapPin className="size-3.5 text-muted-foreground/70 shrink-0 mt-0.5" /><span className="text-muted-foreground">{dropoff}</span></div>}
                      </div>
                    </div>
                    {(booking.tripDetails?.passengers || booking.tripDetails?.flightNumber || booking.tripDetails?.terminal || booking.tripDetails?.durationHours) && (
                      <div className="booking-detail-row">
                        <p className="booking-detail-row-label"><Info className="booking-detail-row-icon" />Details</p>
                        <div className="flex flex-wrap gap-2 text-xs">
                          {booking.tripDetails.passengers && <span className="booking-detail-chip"><Users className="size-3.5" />{booking.tripDetails.passengers} passengers</span>}
                          {booking.tripDetails.flightNumber && <span className="booking-detail-chip"><Plane className="size-3.5" />{booking.tripDetails.flightNumber}</span>}
                          {booking.tripDetails.terminal && <span className="booking-detail-chip"><MapPin className="size-3.5" />Terminal {booking.tripDetails.terminal}</span>}
                          {booking.tripDetails.durationHours && <span className="booking-detail-chip"><Clock className="size-3.5" />{booking.tripDetails.durationHours}h</span>}
                        </div>
                      </div>
                    )}
                    {roundTrip && (
                      <div className="booking-detail-row">
                        <p className="booking-detail-row-label"><ArrowLeftRight className="booking-detail-row-icon" />{roundTrip.otherLeg.leg === "return" ? "Return leg" : "Outbound leg"}</p>
                        <div className="flex flex-wrap items-center gap-2 text-sm">
                          <span className="rounded-md border border-border bg-white/[0.04] px-2 py-0.5 font-mono text-xs text-foreground">{roundTrip.otherLeg.reference}</span>
                          <span className="text-sm text-muted-foreground">{new Date(`${roundTrip.otherLeg.date}T12:00:00`).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" })} · {roundTrip.otherLeg.time}</span>
                          <BookingStatusBadge status={roundTrip.otherLeg.status} />
                        </div>
                      </div>
                    )}
                    {booking.pin && (
                      <div className="booking-detail-row">
                        <p className="booking-detail-row-label"><KeyRound className="booking-detail-row-icon" />Pickup PIN</p>
                        <p className="inline-flex w-fit items-center rounded-md border border-border bg-secondary px-2.5 py-1 font-mono text-sm font-medium tracking-[0.25em] text-foreground">{booking.pin}</p>
                      </div>
                    )}
                    {booking.notes && (
                      <div className="booking-detail-row">
                        <p className="booking-detail-row-label"><StickyNote className="booking-detail-row-icon" />Notes</p>
                        <p className="rounded-md border-l-2 border-foreground/20 bg-white/[0.025] px-3 py-2 text-sm text-foreground/80 leading-relaxed">{booking.notes}</p>
                      </div>
                    )}
                  </div>
                </div>
              </div>
              {role === "admin" && (
                <div className="booking-detail-section">
                  <p className="booking-detail-section-head">Chauffeur</p>
                  <div className="booking-detail-panel">
                    <div className="booking-detail-row booking-detail-row-inline">
                      <p className="booking-detail-row-label"><UserRound className="booking-detail-row-icon" />Assigned to</p>
                      <ChauffeurPicker
                        chauffeurs={chauffeurs}
                        value={booking.chauffeurId}
                        onChange={(newId) => void closeAfterSuccess(() => onChauffeurChange?.(booking.reference, newId))}
                        className="min-w-56"
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>
            {role === "admin" && (
              <footer className="booking-detail-foot">
                <div className="inline-flex items-stretch overflow-hidden rounded-lg border border-border bg-secondary/40" role="group" aria-label="Booking actions">
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    onClick={() => setShowMessageComposer(true)}
                    aria-label="Message passenger"
                    title="Message passenger"
                    className="rounded-none text-muted-foreground hover:bg-accent hover:text-foreground focus-visible:ring-inset"
                  >
                    <Mail />
                  </Button>
                  <span aria-hidden="true" className="w-px bg-border" />
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    onClick={() => void closeAfterSuccess(() => onDelete?.(booking.reference))}
                    aria-label={roundTrip ? `Delete round trip booking ${roundTrip.bookingReference} (both legs)` : `Delete booking ${booking.reference}`}
                    title={roundTrip ? "Deletes both legs of this round trip" : undefined}
                    className="rounded-none text-destructive hover:bg-destructive/15 hover:text-destructive focus-visible:ring-inset"
                  >
                    <Trash2 />
                  </Button>
                </div>
                <div className="flex gap-2.5">
                {booking.status === "pending" && (<><Button variant="outline" onClick={() => void closeAfterSuccess(() => onStatusChange?.(booking.reference, "rejected"))}>Reject</Button><Button onClick={() => void closeAfterSuccess(() => onStatusChange?.(booking.reference, "confirmed"))}>Confirm</Button></>)}
                {(booking.status === "confirmed" || booking.status === "accepted") && <Button variant="destructive" onClick={() => void closeAfterSuccess(() => onStatusChange?.(booking.reference, "cancelled"))}>Cancel booking</Button>}
                {(booking.status === "cancelled" || booking.status === "rejected") && <Button onClick={() => void closeAfterSuccess(() => onStatusChange?.(booking.reference, "confirmed"))}>Restore</Button>}
                </div>
              </footer>
            )}
          </section>
        </DialogContent>
      </Dialog>

      <Dialog open={showMessageComposer} onOpenChange={setShowMessageComposer}>
        <DialogContent className="max-w-lg p-0 gap-0 overflow-hidden bg-[#181818]">
          <DialogHeader className="px-7 pt-7 pb-5">
            <DialogTitle>Message passenger</DialogTitle>
            <DialogDescription>Send an update to {booking.name} for booking {booking.reference}.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 px-7 pb-6">
            <Input value={messageSubject} onChange={event => setMessageSubject(event.target.value)} placeholder="Subject" />
            <Textarea value={messageBody} onChange={event => setMessageBody(event.target.value)} placeholder="Write a concise passenger update" rows={4} />
            <div className="flex gap-6 text-sm text-muted-foreground">
              {["email", "sms"].map(channel => (
                <label key={channel} className="flex items-center gap-2">
                  <Checkbox checked={messageChannels.includes(channel)} onCheckedChange={checked => setMessageChannels(current => checked ? [...current, channel] : current.filter(value => value !== channel))} />
                  {channel === "sms" ? "SMS" : "Email"}
                </label>
              ))}
            </div>
          </div>
          <DialogFooter className="px-7 pb-7">
            <Button variant="outline" onClick={() => setShowMessageComposer(false)} disabled={sending}>Cancel</Button>
            <Button onClick={sendMessage} disabled={sending || !messageSubject || !messageBody || messageChannels.length === 0}>
              <Send className="size-3.5" />{sending ? "Queueing..." : "Send"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
