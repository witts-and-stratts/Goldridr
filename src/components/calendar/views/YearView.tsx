import { format, eachDayOfInterval, startOfYear, endOfYear } from "date-fns";
import { useCalendar } from "../context";
import { Calendar } from "@/components/ui/calendar";
import type { DayButton } from "react-day-picker";

export function YearView() {
  const { currentDate, setCurrentDate, setView, filteredEvents, getBlockoutsForDate } = useCalendar();

  const year = currentDate.getFullYear();
  const months = Array.from({ length: 12 }, (_, i) => new Date(year, i, 1));

  const eventDateSet = new Set(filteredEvents.map((e) => e.date));

  // Expand recurring blockouts: check every day of the year via getBlockoutsForDate
  const blockoutDateSet = new Set<string>();
  eachDayOfInterval({ start: startOfYear(new Date(year, 0, 1)), end: endOfYear(new Date(year, 0, 1)) })
    .forEach((day) => {
      const ds = format(day, "yyyy-MM-dd");
      if (getBlockoutsForDate(ds).length > 0) blockoutDateSet.add(ds);
    });

  const handleDayClick = (day: Date | undefined) => {
    if (!day) return;
    setCurrentDate(day);
    setView("day");
  };

  // Custom DayButton renders real <span> dots — no pseudo-element / Tailwind-scan issues
  const DayButtonWithDots = ({ day, children, ...props }: React.ComponentProps<typeof DayButton>) => {
    const ds = format(day.date, "yyyy-MM-dd");
    const hasEvent   = eventDateSet.has(ds);
    const hasBlockout = blockoutDateSet.has(ds);

    return (
      <button
        {...props}
        onClick={() => handleDayClick(day.date)}
        className="relative flex size-full items-center justify-center rounded-md transition-colors hover:bg-accent outline-none focus-visible:ring-2 focus-visible:ring-ring/45"
      >
        {children}
        {(hasEvent || hasBlockout) && (
          <span className="absolute bottom-0.5 left-1/2 -translate-x-1/2 flex items-center gap-px">
            {hasBlockout && <span className="size-1 rounded-full bg-destructive block" />}
            {hasEvent    && <span className="size-1 rounded-full bg-brand block" />}
          </span>
        )}
      </button>
    );
  };

  const sharedProps = {
    mode: "single" as const,
    selected: currentDate,
    onSelect: handleDayClick,
    disableNavigation: true,
    showOutsideDays: false,
    components: { DayButton: DayButtonWithDots },
  };

  return (
    <div className="flex-1 min-h-0 overflow-y-auto py-8">
      <div className="grid gap-x-12 gap-y-10 px-1 sm:grid-cols-2 xl:grid-cols-3">
        {months.map((month, i) => (
          <Calendar
            key={i}
            {...sharedProps}
            month={month}
            className="w-full p-0 [--cell-size:--spacing(9)]"
            classNames={{
              nav: "hidden",
              months: "w-full",
              month: "w-full flex flex-col gap-3",
              month_caption: "flex items-center pl-3",
              caption_label: "font-display text-base font-normal",
              weekdays: "flex",
              weekday: "text-xs text-muted-foreground font-normal flex-1 text-center",
              week: "flex w-full",
              day: "relative flex-1 h-9 p-0 text-center text-sm tabular-nums",
              today: "text-brand font-medium",
            }}
          />
        ))}
      </div>
    </div>
  );
}
