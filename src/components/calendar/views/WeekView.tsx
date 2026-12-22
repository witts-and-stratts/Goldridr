import { format, startOfWeek, addDays, isSameDay } from "date-fns";
import { AnimatePresence } from "motion/react";
import { cn } from "@/lib/utils";
import { ScrollArea, ScrollBar } from "@/components/ui/scroll-area";
import { useCalendar } from "../context";
import { HourLabels } from "../primitives/HourLabels";
import { GridLines } from "../primitives/GridLines";
import { TimelineEvent } from "../primitives/TimelineEvent";
import { TimelineBlockout } from "../primitives/TimelineBlockout";
import { useScrollToMorning } from "../use-scroll-to-morning";
import { calcPos, currentTimePct, TIMELINE_HEIGHT_PX } from "../utils";

const MIN_COL_PX = 104;
const GUTTER_W = 64; // w-16

export function WeekView() {
  const {
    currentDate, setCurrentDate, setView, now,
    filteredEvents, getBlockoutsForDate,
    onEventClick, onBlockoutDelete, renderEvent,
  } = useCalendar();

  const weekStart = startOfWeek(currentDate, { weekStartsOn: 0 });
  const weekDays = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));
  const nowPct = currentTimePct(now);
  const weekDates = new Set(weekDays.map((day) => format(day, "yyyy-MM-dd")));
  const timelineRef = useScrollToMorning(filteredEvents.filter((e) => weekDates.has(e.date)).map((e) => e.time));

  return (
    <ScrollArea className="flex-1 min-h-0">
      <div ref={timelineRef} style={{ minWidth: `${7 * MIN_COL_PX + GUTTER_W}px` }}>
        {/* Day headers — scroll horizontally with the columns */}
        <div className="flex shrink-0 border-b border-border sticky top-0 z-20 bg-background">
          {/* Corner cell — pinned left */}
          <div className="w-16 shrink-0 sticky left-0 z-30 bg-background" />
          <div className="flex flex-1">
            {weekDays.map((day, i) => {
              const isToday = isSameDay(day, new Date());
              return (
                <div
                  key={i}
                  onClick={() => { setCurrentDate(day); setView("day"); }}
                  className={cn(
                    "flex-1 h-[4.5rem] flex flex-col items-center justify-center gap-1 cursor-pointer hover:bg-accent/40 transition-colors min-w-26",
                  )}
                >
                  <span className={cn("text-xs",
                    isToday ? "text-brand" : "text-muted-foreground"
                  )}>{format(day, "EEE")}</span>
                  <span className={cn("font-display text-base size-8 flex items-center justify-center rounded-full",
                    isToday ? "bg-primary text-primary-foreground" : "text-foreground"
                  )}>{format(day, "d")}</span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Timeline: time labels + all 7 columns */}
        <div className="pt-2">
          <div className="flex" style={{ height: `${TIMELINE_HEIGHT_PX}px` }}>
            {/* Hours gutter — pinned left when scrolling horizontally */}
            <div className="w-16 shrink-0 select-none pointer-events-none sticky left-0 z-10 bg-background">
              <HourLabels />
            </div>
            {/* 7 day columns */}
            {weekDays.map((day, i) => {
              const ds = format(day, "yyyy-MM-dd");
              const dayEvents = filteredEvents.filter((e) => e.date === ds);
              const dayBlocks = getBlockoutsForDate(ds);
              const isToday = isSameDay(day, new Date());
              return (
                <div key={i} className={cn("flex-1 relative border-l border-border/60 min-w-26")}>
                  <GridLines />
                  {isToday && nowPct && (
                    <div className="absolute left-0 right-0 z-30 flex items-center pointer-events-none" style={{ top: nowPct }}>
                      <div className="size-1.5 rounded-full bg-brand shrink-0" />
                      <div className="h-px flex-1 bg-brand/60" />
                    </div>
                  )}
                  {dayBlocks.map((block) => {
                    const pos = block.isFullDay ? { top: "0%", height: "100%", visible: true } : calcPos(block.time ?? "00:00", block.duration ?? 60);
                    if (!pos.visible) return null;
                    return (
                      <TimelineBlockout
                        key={`blk-${block.id}`}
                        blockout={block}
                        style={{ top: pos.top, height: pos.height }}
                        onDelete={onBlockoutDelete}
                        compact
                      />
                    );
                  })}
                  <AnimatePresence mode="popLayout">
                    {dayEvents.map((event) => {
                      const pos = calcPos(event.time, event.duration ?? 60);
                      if (!pos.visible) return null;
                      return (
                        <TimelineEvent
                          key={event.id}
                          event={event}
                          view="week"
                          style={{ top: pos.top, height: pos.height }}
                          renderContent={renderEvent ? (e) => renderEvent(e, "week") : undefined}
                          onClick={onEventClick}
                          compact
                        />
                      );
                    })}
                  </AnimatePresence>
                </div>
              );
            })}
          </div>
        </div>
      </div>
      <ScrollBar orientation="horizontal" />
    </ScrollArea>
  );
}
