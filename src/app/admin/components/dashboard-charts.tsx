"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowUpRight, ChartColumnIncreasing, CarFront } from "lucide-react";
import { Section } from "@/components/admin-ui/page";
import { formatMoneyCents, formatShare, reportStatusLabel } from "@/lib/report-data";
import { ridePrice } from "@/lib/ride-price";
import { DistributionChart } from "../reports/components/distribution-chart";
import { ReportPanel } from "../reports/components/report-panel";
import type { DashboardBooking } from "../types";

const STATUS_COLORS: Record<string, string> = {
  confirmed: "bg-[var(--chart-3)]",
  accepted: "bg-[var(--chart-3)]",
  completed: "bg-[var(--chart-3)]",
  pending: "bg-warning",
  pending_payment: "bg-warning",
  payment_review: "bg-warning",
  rejected: "bg-destructive",
};

export function DashboardCharts({ bookings, loading, isAdmin }: { bookings: DashboardBooking[]; loading: boolean; isAdmin: boolean }) {
  const [month] = useState(() => new Date().toISOString().slice(0, 7));
  const [selected, setSelected] = useState<string | null>(null);
  const [year, monthNumber] = month.split("-").map(Number);
  const buckets = Array.from({ length: 6 }, (_, index) => {
    const date = new Date(Date.UTC(year, monthNumber - 6 + index, 1));
    const key = date.toISOString().slice(0, 7);
    const trips = bookings.filter((booking) => booking.date.slice(0, 7) === key);
    return {
      key,
      label: date.toLocaleDateString("en-US", { month: "short", timeZone: "UTC" }),
      fullLabel: date.toLocaleDateString("en-US", { month: "long", year: "numeric", timeZone: "UTC" }),
      count: trips.length,
      bookedCents: trips.reduce((sum, booking) => ["cancelled", "rejected"].includes(booking.status) ? sum : sum + Math.round(ridePrice(booking) * 100), 0),
    };
  });
  const active = buckets.find((bucket) => bucket.key === selected) ?? buckets[buckets.length - 1];
  const max = Math.max(2, Math.ceil(Math.max(...buckets.map((bucket) => bucket.count)) / 2) * 2);
  const statuses = [...new Set(bookings.map((booking) => booking.status))].map((status) => {
    const count = bookings.filter((booking) => booking.status === status).length;
    return { key: status, label: reportStatusLabel(status), value: count, count, share: count / bookings.length };
  }).sort((a, b) => b.count - a.count);

  return (
    <Section title="Booking insights" description="Demand over time and the current state of your bookings." className="mb-14 [&_.ds-section-title]:text-2xl"
      actions={isAdmin ? <Link href="/admin/reports" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline focus-visible:underline">View reports<ArrowUpRight className="size-4" aria-hidden="true" /></Link> : undefined}>
      <div className="grid min-w-0 items-start gap-8 xl:grid-cols-2">
        <ReportPanel icon={ChartColumnIncreasing} title="Booking volume" description="By service date · last 6 months" className="rounded-xl bg-card p-5 [&>header]:bg-transparent [&>header]:px-0 [&>header]:pt-0">
          {loading ? <div className="h-72 animate-pulse rounded-md bg-secondary" aria-label="Loading booking volume" /> : !buckets.some((bucket) => bucket.count) ? <p className="flex h-72 items-center justify-center text-center text-sm text-muted-foreground">No trips scheduled in the last six months.</p> : <>
            <div className="mb-6 flex flex-wrap items-baseline justify-between gap-2 text-sm" aria-live="polite">
              <p className="font-medium">{active.fullLabel}<span className="ml-3 font-normal text-muted-foreground">{active.count} {active.count === 1 ? "trip" : "trips"}</span></p>
              <p className="tabular-nums">{formatMoneyCents(active.bookedCents)} <span className="text-xs text-muted-foreground">booked</span></p>
            </div>
            <div className="flex gap-3">
              <div className="flex h-48 w-6 shrink-0 flex-col justify-between text-right text-xs tabular-nums text-muted-foreground" aria-hidden="true"><span>{max}</span><span>{max / 2}</span><span>0</span></div>
              <div className="min-w-0 flex-1">
                <div className="relative flex h-48 items-end gap-2 border-b border-border">
                  <div className="pointer-events-none absolute inset-0 flex flex-col justify-between" aria-hidden="true"><span className="border-t border-dashed border-border" /><span className="border-t border-dashed border-border" /><span /></div>
                  {buckets.map((bucket) => <button key={bucket.key} type="button" aria-pressed={bucket.key === active.key} aria-label={`${bucket.fullLabel}: ${bucket.count} trips, ${formatMoneyCents(bucket.bookedCents)} booked`} onMouseEnter={() => setSelected(bucket.key)} onFocus={() => setSelected(bucket.key)} onClick={() => setSelected(bucket.key)} className="relative flex h-full min-w-0 flex-1 items-end justify-center rounded-t-md hover:bg-secondary/50 focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-offset-2"><span className={`w-full max-w-10 rounded-t-sm ${bucket.key === active.key ? "bg-brand" : "bg-foreground/30"}`} style={{ height: `${bucket.count / max * 100}%` }} aria-hidden="true" /></button>)}
                </div>
                <div className="mt-3 flex gap-2 text-xs text-muted-foreground" aria-hidden="true">{buckets.map((bucket) => <span key={bucket.key} className="min-w-0 flex-1 text-center">{bucket.label}</span>)}</div>
              </div>
            </div>
            <p className="mt-5 text-xs text-muted-foreground">Booked value excludes cancelled and rejected trips.</p>
          </>}
        </ReportPanel>
        <ReportPanel icon={CarFront} title="Booking status" description="All bookings · current status" bodyClassName="[&_li]:py-2 [&_li:first-child]:pt-0 [&_li:last-child]:pb-0">
          <DistributionChart items={statuses} loading={loading} totalValue={String(bookings.length)} totalLabel="Total trips" empty="No bookings recorded yet." colorFor={(item) => STATUS_COLORS[item.key] ?? "bg-muted-foreground/50"} formatValue={(item) => String(item.count)} formatDetail={(item) => formatShare(item.share)} />
        </ReportPanel>
      </div>
    </Section>
  );
}
