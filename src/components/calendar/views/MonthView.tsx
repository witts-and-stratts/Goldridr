import {
  format, startOfMonth, endOfMonth, eachDayOfInterval,
  startOfWeek, addDays, isSameDay, isSameMonth,
} from "date-fns";
import { cn } from "@/lib/utils";
import { useCalendar } from "../context";
import { getEventStyles } from "../utils";

export function MonthView() {
  const { currentDate, setCurrentDate, setView, filteredEvents, getBlockoutsForDate } = useCalendar();

  const monthStart = startOfMonth(currentDate);
  const monthDays = eachDayOfInterval({ start: monthStart, end: endOfMonth(currentDate) });
  const wsDate = startOfWeek(monthStart, { weekStartsOn: 0 });
  const leading = Array.from({ length: monthStart.getDay() }, (_, i) => addDays(wsDate, i));
  const all = [...leading, ...monthDays];
  const rem = all.length % 7;
  if (rem) for (let i = 0; i < 7 - rem; i++) all.push(addDays(all[all.length - 1], 1));
  const weeks: Date[][] = [];
  for (let i = 0; i < all.length; i += 7) weeks.push(all.slice(i, i + 7));

  return (
    <div className="flex flex-col flex-1 min-h-0 overflow-hidden">
      {/* Column headers */}
      <div className="flex border-b border-border shrink-0">
        {["Sun","Mon","Tue","Wed","Thu","Fri","Sat"].map((d, i) => (
          <div key={i} className={cn(
            "flex-1 h-11 flex items-center px-3 text-sm",
            "text-muted-foreground"
          )}>{d}</div>
        ))}
      </div>

      {/* Grid */}
      <div className="flex-1 flex flex-col min-h-0 overflow-y-auto">
        {weeks.map((week, wi) => (
          <div key={wi} className="flex flex-1 min-h-28 border-b border-border last:border-b-0">
            {week.map((day, di) => {
              const ds = format(day, "yyyy-MM-dd");
              const inMonth = isSameMonth(day, currentDate);
              const isToday = isSameDay(day, new Date());
              const dayEvents = filteredEvents.filter((e) => e.date === ds);
              const dayBlocks = getBlockoutsForDate(ds);

              return (
                <div
                  key={di}
                  onClick={() => { if (inMonth) { setCurrentDate(day); setView("day"); } }}
                  className={cn(
                    "flex-1 min-w-0 border-r border-border/60 last:border-r-0 px-2 py-2.5 overflow-hidden transition-colors",
                    !inMonth && "opacity-25 pointer-events-none",
                    inMonth && "hover:bg-accent/40 cursor-pointer",
                  )}
                >
                  <div className="flex items-center justify-between mb-1.5">
                    <span className={cn(
                      "text-sm tabular-nums size-7 flex items-center justify-center rounded-full select-none",
                      isToday ? "bg-primary text-primary-foreground" : "text-foreground"
                    )}>{format(day, "d")}</span>
                  </div>
                  <div className="space-y-1">
                    {dayBlocks.slice(0, 1).map((b) => (
                      <div key={`mb-${b.id}`} className="flex items-center gap-2 px-1 text-xs text-destructive truncate">
                        <span className="size-1.5 rounded-full bg-destructive shrink-0" />
                        <span className="truncate">{b.title}</span>
                      </div>
                    ))}
                    {dayEvents.slice(0, 3 - Math.min(1, dayBlocks.length)).map((e) => {
                      const s = getEventStyles(e.color);
                      return (
                        <div
                          key={e.id}
                          onClick={(ev) => { ev.stopPropagation(); /* onEventClick handled by parent */ }}
                          className="flex items-center gap-2 px-1 text-xs text-foreground/80 truncate hover:text-foreground cursor-pointer"
                        >
                          <span className={cn("size-1.5 rounded-full shrink-0", s.dot)} />
                          <span className="truncate">{e.title}</span>
                        </div>
                      );
                    })}
                    {(dayEvents.length + dayBlocks.length) > 3 && (
                      <div className="px-1 text-xs text-muted-foreground">
                        +{(dayEvents.length + dayBlocks.length) - 3} more
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}
