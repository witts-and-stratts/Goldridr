import {
  format, startOfMonth, endOfMonth, eachDayOfInterval,
  startOfWeek, addDays, addMonths, subMonths,
  isSameDay, isSameMonth,
} from "date-fns";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

interface MiniCalendarProps {
  month: Date;
  onMonthChange: (d: Date) => void;
  selectedDate?: Date;
  onSelectDate?: (d: Date) => void;
  /** Highlight dots on dates with data */
  markedDates?: string[];
}

export function MiniCalendar({
  month,
  onMonthChange,
  selectedDate,
  onSelectDate,
  markedDates = [],
}: MiniCalendarProps) {
  const mStart = startOfMonth(month);
  const mEnd = endOfMonth(month);
  const mDays = eachDayOfInterval({ start: mStart, end: mEnd });
  const wStart = startOfWeek(mStart, { weekStartsOn: 0 });
  const leading = Array.from({ length: mStart.getDay() }, (_, i) => addDays(wStart, i));
  const all = [...leading, ...mDays];
  const rem = all.length % 7;
  if (rem) for (let i = 0; i < 7 - rem; i++) all.push(addDays(all[all.length - 1], 1));
  const weeks: Date[][] = [];
  for (let i = 0; i < all.length; i += 7) weeks.push(all.slice(i, i + 7));

  return (
    <div className="select-none">
      {/* Month nav */}
      <div className="flex items-center justify-between pl-1.5 mb-3">
        <span className="text-sm font-medium text-foreground">
          {format(month, "MMMM yyyy")}
        </span>
        <div className="flex gap-0.5">
          <button
            aria-label="Previous month"
            onClick={() => onMonthChange(subMonths(month, 1))}
            className="size-8 inline-flex items-center justify-center rounded-md text-muted-foreground hover:text-foreground hover:bg-accent transition-colors"
          >
            <ChevronLeft className="size-4" />
          </button>
          <button
            aria-label="Next month"
            onClick={() => onMonthChange(addMonths(month, 1))}
            className="size-8 inline-flex items-center justify-center rounded-md text-muted-foreground hover:text-foreground hover:bg-accent transition-colors"
          >
            <ChevronRight className="size-4" />
          </button>
        </div>
      </div>

      {/* Day headers */}
      <div className="flex mb-1">
        {["S", "M", "T", "W", "T", "F", "S"].map((d, i) => (
          <div key={i} className="flex-1 text-center text-xs text-muted-foreground">
            {d}
          </div>
        ))}
      </div>

      {/* Weeks */}
      {weeks.map((week, wi) => (
        <div key={wi} className="flex">
          {week.map((day, di) => {
            const inMonth = isSameMonth(day, month);
            const isSelected = selectedDate ? isSameDay(day, selectedDate) : false;
            const isToday = isSameDay(day, new Date());
            const ds = format(day, "yyyy-MM-dd");
            const hasData = markedDates.includes(ds);
            return (
              <div key={di} className="flex-1 flex items-center justify-center py-0.5">
                {inMonth ? (
                  <button
                    onClick={() => onSelectDate?.(day)}
                    className={cn(
                      "size-8 rounded-full flex items-center justify-center text-xs tabular-nums transition-colors relative outline-none focus-visible:ring-2 focus-visible:ring-ring/45",
                      isSelected ? "bg-primary text-primary-foreground" :
                      isToday ? "text-brand font-medium" :
                      "text-foreground/80 hover:text-foreground hover:bg-accent",
                    )}
                  >
                    {format(day, "d")}
                    {hasData && !isSelected && (
                      <span className="absolute bottom-0.5 left-1/2 -translate-x-1/2 size-1 rounded-full bg-brand" />
                    )}
                  </button>
                ) : (
                  <span className="size-8" />
                )}
              </div>
            );
          })}
        </div>
      ))}
    </div>
  );
}
