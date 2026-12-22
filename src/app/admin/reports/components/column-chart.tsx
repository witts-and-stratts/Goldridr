"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";
import { formatCompactMoney, formatMoneyCents, type ReportBucket } from "@/lib/report-data";

function niceMax(value: number): number {
  if (!Number.isFinite(value) || value <= 0) return 1;
  const magnitude = 10 ** Math.floor(Math.log10(value));
  const normalized = value / magnitude;
  const step = normalized <= 1 ? 1 : normalized <= 2 ? 2 : normalized <= 5 ? 5 : 10;
  return step * magnitude;
}

export function ColumnChart({ buckets, loading = false }: { buckets: ReportBucket[]; loading?: boolean }) {
  const [activeKey, setActiveKey] = useState<string | null>(null);

  if (loading) {
    return (
      <div>
        <div className="mb-5 flex items-center justify-between gap-4">
          <div className="h-4 w-40 animate-pulse rounded bg-secondary" />
          <div className="h-4 w-56 animate-pulse rounded bg-secondary" />
        </div>
        <div className="h-52 animate-pulse rounded-lg bg-secondary/50" />
      </div>
    );
  }

  const hasValues = buckets.some((bucket) => bucket.bookedCents > 0 || bucket.collectedCents > 0);
  const peak = Math.max(0, ...buckets.map((bucket) => Math.max(bucket.bookedCents, bucket.collectedCents)));
  const max = niceMax(peak);
  const latestWithData = [...buckets].reverse().find((bucket) => bucket.collectedCents > 0 || bucket.bookedCents > 0);
  const active = buckets.find((bucket) => bucket.key === activeKey) ?? latestWithData ?? buckets[buckets.length - 1];

  if (!buckets.length || !hasValues || !active) {
    return (
      <div className="flex h-56 flex-col items-center justify-center gap-1 rounded-lg bg-secondary/30 px-6 text-center">
        <p className="text-sm text-muted-foreground">No booked or collected value in this period.</p>
        <p className="text-xs text-muted-foreground/80">Try a wider date range or another period preset.</p>
      </div>
    );
  }

  return (
    <div>
      <div className="mb-5 space-y-4">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-xs text-muted-foreground">
          <span className="inline-flex items-center gap-2">
            <span className="size-2.5 rounded-sm bg-brand" aria-hidden />
            Collected
          </span>
          <span className="inline-flex items-center gap-2">
            <span className="size-2.5 rounded-sm bg-foreground/25" aria-hidden />
            Booked value
          </span>
        </div>
        <div className="grid grid-cols-2 gap-x-6 gap-y-3 bg-secondary/40 p-4 text-sm sm:grid-cols-[1fr_1fr_auto]" aria-live="polite">
          <span className="col-span-2 text-xs text-muted-foreground sm:col-span-3">{active.fullLabel}</span>
          <span className="tabular-nums">
            <span className="mb-1 block text-xs text-muted-foreground">Collected</span>
            {formatMoneyCents(active.collectedCents)}
          </span>
          <span className="tabular-nums">
            <span className="mb-1 block text-xs text-muted-foreground">Booked value</span>
            {formatMoneyCents(active.bookedCents)}
          </span>
          <span className="col-span-2 tabular-nums sm:col-span-1 sm:text-right">
            <span className="mb-1 block text-xs text-muted-foreground">Trips</span>
            {active.trips}
          </span>
        </div>
      </div>

      <div className="flex gap-3">
        <div
          className="flex h-56 w-12 shrink-0 flex-col justify-between text-right text-xs tabular-nums text-muted-foreground"
          aria-hidden="true"
        >
          <span>{formatCompactMoney(max)}</span>
          <span>{formatCompactMoney(max / 2)}</span>
          <span>$0</span>
        </div>
        <div className="min-w-0 flex-1 overflow-x-auto pb-1">
          <div style={{ minWidth: `${Math.max(100, buckets.length * 44)}px` }}>
            <div className="relative">
              <div className="pointer-events-none absolute inset-x-0 top-0 h-56" aria-hidden="true">
                <div className="absolute inset-x-0 top-0 border-t border-dashed border-border/70" />
                <div className="absolute inset-x-0 top-1/2 border-t border-dashed border-border/50" />
                <div className="absolute inset-x-0 bottom-0 border-t border-border" />
              </div>
              <div className="relative flex h-56 items-end gap-1">
                {buckets.map((bucket) => {
                  const isActive = bucket.key === active.key;
                  const bookedHeight = bucket.bookedCents > 0 ? Math.max(2, (bucket.bookedCents / max) * 100) : 0;
                  const collectedHeight = bucket.collectedCents > 0 ? Math.max(2, (bucket.collectedCents / max) * 100) : 0;
                  return (
                    <button
                      key={bucket.key}
                      type="button"
                      aria-label={`${bucket.fullLabel}: ${formatMoneyCents(bucket.collectedCents)} collected, ${formatMoneyCents(bucket.bookedCents)} booked, ${bucket.trips} ${bucket.trips === 1 ? "trip" : "trips"}`}
                      aria-pressed={isActive}
                      onMouseEnter={() => setActiveKey(bucket.key)}
                      onFocus={() => setActiveKey(bucket.key)}
                      onClick={() => setActiveKey(bucket.key)}
                      className={cn(
                        "flex h-full min-w-0 flex-1 cursor-pointer items-end justify-center gap-1 rounded-md outline-none transition-colors focus-visible:bg-accent/70 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset",
                        isActive ? "bg-accent/45" : "hover:bg-accent/25",
                      )}
                    >
                      <span
                        aria-hidden="true"
                        className={cn("w-3 rounded-t-sm transition-colors", isActive ? "bg-foreground/35" : "bg-foreground/20")}
                        style={{ height: `${Math.min(100, bookedHeight)}%` }}
                      />
                      <span
                        aria-hidden="true"
                        className="w-3 rounded-t-sm bg-brand transition-colors"
                        style={{ height: `${Math.min(100, collectedHeight)}%` }}
                      />
                    </button>
                  );
                })}
              </div>
            </div>
            <div className="mt-2 flex gap-1">
              {buckets.map((bucket) => (
                <span
                  key={bucket.key}
                  className={cn(
                    "min-w-0 flex-1 truncate text-center text-xs",
                    bucket.key === active.key ? "text-foreground" : "text-muted-foreground",
                  )}
                >
                  {bucket.label}
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
