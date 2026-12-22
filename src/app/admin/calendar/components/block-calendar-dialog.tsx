"use client";

import { CalendarIcon, Trash2 } from "lucide-react";
import { Button } from "@/components/admin-ui/button";
import { Input } from "@/components/admin-ui/input";
import { Badge } from "@/components/admin-ui/badge";
import { Checkbox } from "@/components/admin-ui/checkbox";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/admin-ui/popover";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/admin-ui/dialog";
import { Calendar } from "@/components/ui/calendar";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/admin-ui/select";
import { format } from "date-fns";
import type { BlockedSlot } from "../types";

interface Chauffeur {
  id: string;
  name: string;
}

interface BlockForm {
  title: string;
  date: string;
  endDate: string;
  fullDay: boolean;
  time: string;
  duration: number;
  recurring: string;
  chauffeurId: string;
}

interface Props {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  blockedSlots: BlockedSlot[];
  chauffeurs: Chauffeur[];
  isAdmin: boolean;
  form: BlockForm;
  onFormChange: (patch: Partial<BlockForm>) => void;
  onSubmit: (e: React.FormEvent) => void;
  onDeleteBlock: (id: number) => void;
}

export function BlockCalendarDialog({
  open, onOpenChange, blockedSlots, chauffeurs, isAdmin,
  form, onFormChange, onSubmit, onDeleteBlock,
}: Props) {
  const formatDateStr = (d: Date) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl p-0 gap-0 overflow-hidden">
        <div className="px-8 pt-8 pb-6">
          <DialogTitle>Block time</DialogTitle>
        </div>
        <DialogDescription className="sr-only">Schedule blockouts on the calendar</DialogDescription>
        <div className="grid gap-10 px-8 pb-8 md:grid-cols-[1.1fr_1fr] md:gap-14 max-h-[75dvh] overflow-y-auto">
          <form onSubmit={onSubmit} className="space-y-5">
            <div className="space-y-2">
              <label className="text-sm font-medium">Reason</label>
              <Input required placeholder="Fleet maintenance" value={form.title} onChange={(e) => onFormChange({ title: e.target.value })} />
            </div>
            {isAdmin && (
              <div className="space-y-2">
                <label className="text-sm font-medium">Applies to</label>
                <Select value={form.chauffeurId || "__global__"} onValueChange={(v) => onFormChange({ chauffeurId: v === "__global__" ? "" : v })}>
                  <SelectTrigger className="w-full"><SelectValue placeholder="All chauffeurs" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__global__">All chauffeurs</SelectItem>
                    {chauffeurs.map((c) => <SelectItem key={c.id} value={String(c.id)}>{c.name}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            )}
            <div className="flex items-center gap-2">
              <Checkbox id="fullDay" checked={form.fullDay} onCheckedChange={(checked) => onFormChange({ fullDay: checked === true })} />
              <label htmlFor="fullDay" className="text-sm font-medium cursor-pointer select-none">All day</label>
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <label className="text-sm font-medium">Start date</label>
                <Popover>
                  <PopoverTrigger asChild>
                    <Button variant="outline" className="w-full justify-start px-3 font-sans font-normal">
                      <CalendarIcon className="text-muted-foreground" />
                      {form.date ? format(new Date(`${form.date}T00:00:00`), "PPP") : <span className="text-muted-foreground">Pick date</span>}
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0" align="start">
                    <Calendar mode="single" autoFocus
                      selected={form.date ? new Date(`${form.date}T00:00:00`) : undefined}
                      onSelect={(d) => onFormChange({ date: d ? formatDateStr(d) : "" })} />
                  </PopoverContent>
                </Popover>
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium">End date (optional)</label>
                <Popover>
                  <PopoverTrigger asChild>
                    <Button variant="outline" disabled={form.recurring !== "none"} className="w-full justify-start px-3 font-sans font-normal">
                      <CalendarIcon className="text-muted-foreground" />
                      {form.endDate ? format(new Date(`${form.endDate}T00:00:00`), "PPP") : <span className="text-muted-foreground">Pick date</span>}
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0" align="start">
                    <Calendar mode="single" autoFocus
                      selected={form.endDate ? new Date(`${form.endDate}T00:00:00`) : undefined}
                      onSelect={(d) => onFormChange({ endDate: d ? formatDateStr(d) : "" })} />
                  </PopoverContent>
                </Popover>
              </div>
            </div>
            {!form.fullDay && (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <label className="text-sm font-medium">Start time</label>
                  <Input type="time" required value={form.time} onChange={(e) => onFormChange({ time: e.target.value })} />
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-medium">Duration (minutes)</label>
                  <Input type="number" min="1" required value={form.duration} onChange={(e) => onFormChange({ duration: parseInt(e.target.value) || 60 })} />
                </div>
              </div>
            )}
            <div className="space-y-2">
              <label className="text-sm font-medium">Recurrence</label>
              <Select value={form.recurring} onValueChange={(v) => onFormChange({ recurring: v, endDate: v !== "none" ? "" : form.endDate })}>
                <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">One-time</SelectItem>
                  <SelectItem value="daily">Daily</SelectItem>
                  <SelectItem value="weekly">Weekly</SelectItem>
                  <SelectItem value="weekends">Weekends only</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <Button type="submit" className="w-full">
              Block time
            </Button>
          </form>

          <div className="space-y-3">
            <p className="font-display text-base">
              Blocked times
            </p>
            <div className="divide-y">
              {blockedSlots.map((block) => {
                const c = chauffeurs.find((ch) => ch.id === block.chauffeurId);
                return (
                  <div key={block.id} className="flex items-start justify-between gap-3 py-4">
                    <div className="space-y-0.5 min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <p className="text-sm font-medium truncate">{block.title}</p>
                        {c && <Badge variant="secondary">{c.name.split(" ")[0]}</Badge>}
                        {block.recurring !== "none" && <Badge variant="outline" className="capitalize">{block.recurring}</Badge>}
                      </div>
                      <p className="text-sm text-muted-foreground">
                        {format(new Date(`${block.date}T00:00:00`), "MMM dd, yyyy")}
                        {block.endDate && ` – ${format(new Date(`${block.endDate}T00:00:00`), "MMM dd, yyyy")}`}
                      </p>
                      <p className="text-sm text-muted-foreground">
                        {block.isFullDay === 1 ? "All day" : `${block.time} · ${block.duration}min`}
                      </p>
                    </div>
                    <Button variant="ghost" size="icon" aria-label={`Delete ${block.title}`} className="text-muted-foreground hover:text-destructive shrink-0"
                      onClick={() => onDeleteBlock(block.id)}>
                      <Trash2 />
                    </Button>
                  </div>
                );
              })}
              {blockedSlots.length === 0 && (
                <p className="py-4 text-sm text-muted-foreground">Nothing is blocked.</p>
              )}
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
