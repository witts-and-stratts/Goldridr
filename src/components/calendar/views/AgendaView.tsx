import { format, addDays, isSameDay, parseISO } from "date-fns";
import { CalendarIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useCalendar } from "../context";
import { getEventStyles } from "../utils";

const AHEAD_DAYS = 60;

export function AgendaView() {
  const {
    currentDate, setCurrentDate, setView,
    filteredEvents, getBlockoutsForDate,
    onEventClick,
  } = useCalendar();

  // Build list of upcoming days that have events or blockouts
  const days = Array.from({ length: AHEAD_DAYS }, (_, i) => addDays(currentDate, i));

  type AgendaDay = {
    date: Date;
    ds: string;
    events: typeof filteredEvents;
    blocks: ReturnType<typeof getBlockoutsForDate>;
  };

  const agenda: AgendaDay[] = days
    .map((date) => {
      const ds = format(date, "yyyy-MM-dd");
      return {
        date,
        ds,
        events: filteredEvents.filter((e) => e.date === ds),
        blocks: getBlockoutsForDate(ds),
      };
    })
    .filter((d) => d.events.length > 0 || d.blocks.length > 0);

  if (agenda.length === 0) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center text-muted-foreground select-none">
        <CalendarIcon className="size-7 mb-3 opacity-60" />
        <p className="text-sm">No upcoming events</p>
      </div>
    );
  }

  return (
    <ScrollArea className="flex-1 min-h-0">
      <div className="divide-y divide-border">
        {agenda.map(({ date, ds, events, blocks }) => {
          const isToday = isSameDay(date, new Date());
          return (
            <div key={ds} className="flex gap-0 group">
              {/* Date column */}
              <button
                onClick={() => { setCurrentDate(date); setView("day"); }}
                className={cn(
                  "w-24 shrink-0 flex flex-col items-start justify-start py-6 pl-1 gap-1 text-left transition-colors cursor-pointer hover:text-brand sm:w-32",
                )}
              >
                <span className={cn(
                  "text-sm",
                  isToday ? "text-brand" : "text-muted-foreground"
                )}>
                  {isToday ? "Today" : format(date, "EEE")}
                </span>
                <span className={cn(
                  "font-display text-2xl leading-8",
                  isToday ? "text-brand" : "text-foreground"
                )}>
                  {format(date, "d")}
                </span>
                <span className="text-xs text-muted-foreground">
                  {format(date, "MMM")}
                </span>
              </button>

              {/* Events column */}
              <div className="flex-1 py-4 space-y-1 min-w-0">
                {blocks.map((block) => (
                  <div
                    key={`blk-${block.id}`}
                    className="flex items-start gap-3.5 px-3 py-3"
                  >
                    <div className="size-2 rounded-full bg-destructive shrink-0 mt-1.5" />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm text-destructive truncate">{block.title}</p>
                      {block.isFullDay ? (
                        <p className="text-sm text-muted-foreground">All day</p>
                      ) : block.time ? (
                        <p className="text-sm text-muted-foreground">{block.time}</p>
                      ) : null}
                    </div>
                  </div>
                ))}
                {events.map((event) => {
                  const s = getEventStyles(event.color);
                  return (
                    <button
                      key={event.id}
                      onClick={() => onEventClick?.(event)}
                      className={cn(
                        "w-full flex items-start gap-3.5 px-3 py-3 rounded-lg text-left transition-colors hover:bg-accent outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring/45",
                      )}
                    >
                      <div className={cn("size-2 rounded-full shrink-0 mt-1.5", s.dot)} />
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium text-foreground truncate">{event.title}</p>
                        <div className="flex items-center mt-0.5 gap-3 flex-wrap">
                          {event.time && (
                            <span className="text-sm text-muted-foreground">{event.time}</span>
                          )}
                          {event.duration && (
                            <span className="text-sm text-muted-foreground">
                              {event.duration >= 60
                                ? `${Math.floor(event.duration / 60)}h${event.duration % 60 ? ` ${event.duration % 60}m` : ""}`
                                : `${event.duration}m`}
                            </span>
                          )}
                          {event.subtitle && (
                            <span className="text-sm text-muted-foreground truncate">{event.subtitle}</span>
                          )}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </ScrollArea>
  );
}
