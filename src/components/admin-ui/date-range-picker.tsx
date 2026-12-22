"use client";

import { useId, useState } from "react";
import { CalendarIcon, CalendarRange, Check, ChevronDown } from "lucide-react";
import { Button } from "@/components/admin-ui/button";
import { Calendar } from "@/components/admin-ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/admin-ui/popover";
import { cn } from "@/lib/utils";

export type DateRangeValue = { from?: string; to?: string; custom?: true };
export type DateRangePreset = { label: string; from?: string; to?: string };

function toISODate(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function fromISODate(value?: string) {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return undefined;
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(year, month - 1, day);
  return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day ? date : undefined;
}

function validDate(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00Z`);
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

const displayDate = (date: string) =>
  new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${date}T00:00:00Z`));

function daysBack(today: string, days: number) {
  const end = new Date(`${today}T00:00:00Z`);
  const start = new Date(end);
  start.setUTCDate(start.getUTCDate() - (days - 1));
  return { from: start.toISOString().slice(0, 10), to: today };
}

function monthsBack(today: string, months: number, label: string): DateRangePreset {
  const end = new Date(`${today}T00:00:00Z`);
  const start = new Date(end);
  const day = start.getUTCDate();
  start.setUTCDate(1);
  start.setUTCMonth(start.getUTCMonth() - months);
  const lastDay = new Date(start);
  lastDay.setUTCMonth(lastDay.getUTCMonth() + 1, 0);
  start.setUTCDate(Math.min(day, lastDay.getUTCDate()));
  return { label, from: start.toISOString().slice(0, 10), to: today };
}

function buildPresets(today: string): DateRangePreset[] {
  const end = new Date(`${today}T00:00:00Z`);
  const year = end.getUTCFullYear();
  const month = end.getUTCMonth();
  const iso = (date: Date) => date.toISOString().slice(0, 10);

  const lastMonthStart = new Date(Date.UTC(year, month - 1, 1));
  const lastMonthEnd = new Date(Date.UTC(year, month, 0));
  const quarterStartMonth = Math.floor(month / 3) * 3;

  return [
    { label: "Last week", ...daysBack(today, 7) },
    { label: "Last 30 days", ...daysBack(today, 30) },
    { label: "This month", from: `${today.slice(0, 7)}-01`, to: today },
    { label: "Last month", from: iso(lastMonthStart), to: iso(lastMonthEnd) },
    { label: "This quarter", from: iso(new Date(Date.UTC(year, quarterStartMonth, 1))), to: today },
    monthsBack(today, 3, "Last 3 months"),
    monthsBack(today, 6, "Last 6 months"),
    { label: "Year to date", from: `${year}-01-01`, to: today },
    { label: "All time" },
  ];
}

function DateField({
  id,
  value,
  onChange,
  min,
  max,
}: {
  id: string;
  value: string;
  onChange: (next: string) => void;
  min?: string;
  max?: string;
}) {
  const [open, setOpen] = useState(false);
  const selected = fromISODate(value);
  const earliest = fromISODate(min);
  const latest = fromISODate(max);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          id={id}
          type="button"
          variant="outline"
          className={cn("h-9 w-full justify-between gap-2 px-3 font-normal tracking-normal", !selected && "text-muted-foreground")}
        >
          <span className="truncate">
            {selected
              ? selected.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })
              : "Select date"}
          </span>
          <CalendarIcon className="size-4 shrink-0 text-muted-foreground" />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-auto p-0">
        <Calendar
          mode="single"
          selected={selected}
          defaultMonth={selected}
          captionLayout="dropdown"
          startMonth={earliest ?? new Date(new Date().getFullYear() - 5, 0)}
          endMonth={latest ?? new Date(new Date().getFullYear() + 5, 11)}
          disabled={[
            ...(earliest ? [{ before: earliest }] : []),
            ...(latest ? [{ after: latest }] : []),
          ]}
          onSelect={(date) => {
            onChange(date ? toISODate(date) : "");
            setOpen(false);
          }}
          autoFocus
        />
      </PopoverContent>
    </Popover>
  );
}

export function DateRangePicker({
  value,
  onChange,
  presets,
  label = "Date range",
  maxDate,
}: {
  value: DateRangeValue;
  onChange: (next: DateRangeValue) => void;
  presets?: DateRangePreset[];
  label?: string;
  maxDate?: string;
}) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [from, setFrom] = useState(value.from || "");
  const [to, setTo] = useState(value.to || "");
  const resolvedPresets = presets ?? buildPresets(toISODate(new Date()));
  const activePreset =
    !value.custom &&
    resolvedPresets.find((preset) => preset.from === value.from && preset.to === value.to)?.label;

  const displayValue =
    activePreset ||
    (value.from && value.to
      ? `${displayDate(value.from)} – ${displayDate(value.to)}`
      : value.from
      ? `From ${displayDate(value.from)}`
      : value.to
      ? `Until ${displayDate(value.to)}`
      : "All time");

  const select = (next: DateRangeValue) => {
    onChange(next);
    setOpen(false);
  };

  const canApply = validDate(from) && validDate(to) && from <= to;

  return (
    <div className="min-w-0">
      <Popover
        open={open}
        onOpenChange={(next) => {
          if (next) {
            setFrom(value.from || "");
            setTo(value.to || "");
          }
          setOpen(next);
        }}
      >
        <PopoverTrigger asChild>
          <Button
            id={`${id}-period`}
            variant="outline"
            className="min-w-56 justify-between gap-3 font-sans font-normal tracking-normal"
            aria-label={`${label}: ${displayValue}`}
          >
            <CalendarRange className="size-4 shrink-0 text-muted-foreground" />
            <span className="min-w-0 flex-1 truncate text-left">{displayValue}</span>
            <ChevronDown className="size-4 shrink-0 text-muted-foreground" />
          </Button>
        </PopoverTrigger>
        <PopoverContent align="start" aria-label="Select date range" className="max-h-[var(--radix-popover-content-available-height)] w-80 max-w-[calc(100vw-2rem)] overflow-y-auto p-2">
          <div role="group" aria-label="Date range presets" className="space-y-0.5">
            {resolvedPresets.map((preset) => (
              <Button
                key={preset.label}
                type="button"
                variant="ghost"
                aria-pressed={preset.label === activePreset}
                className="h-9 w-full justify-between px-3 font-normal tracking-normal"
                onClick={() => select({ from: preset.from, to: preset.to })}
              >
                <span>{preset.label}</span>
                {preset.label === activePreset && <Check className="size-4 text-brand" />}
              </Button>
            ))}
          </div>
          <form
            onSubmit={(event) => {
              event.preventDefault();
              if (canApply) select({ from, to, custom: true });
            }}
            className="mt-2 space-y-4 border-t border-border p-3 pb-2"
          >
            <h2 className="text-sm font-medium">Custom range</h2>
            <div className="grid gap-3">
              <div className="min-w-0 space-y-2">
                <label htmlFor={`${id}-from`} className="text-sm text-muted-foreground">From</label>
                <DateField
                  id={`${id}-from`}
                  value={from}
                  onChange={setFrom}
                  max={to || maxDate}
                />
              </div>
              <div className="min-w-0 space-y-2">
                <label htmlFor={`${id}-to`} className="text-sm text-muted-foreground">To</label>
                <DateField
                  id={`${id}-to`}
                  value={to}
                  onChange={setTo}
                  min={from}
                  max={maxDate}
                />
              </div>
            </div>
            <Button type="submit" className="h-9 w-full" disabled={!canApply}>
              Apply range
            </Button>
          </form>
        </PopoverContent>
      </Popover>
    </div>
  );
}
