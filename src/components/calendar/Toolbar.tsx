import { format, startOfWeek, addDays } from "date-fns";
import { ChevronLeft, ChevronRight, Menu } from "lucide-react";
import { cn } from "@/lib/utils";
import { useCalendar } from "./context";
import type { CalendarView } from "./types";
import { addMonths, subMonths, addWeeks, subWeeks } from "date-fns";

const VIEWS: CalendarView[] = ["day", "week", "month", "year", "agenda"];

function navTitle(view: CalendarView, date: Date): string {
  if (view === "year") return format(date, "yyyy");
  if (view === "month") return format(date, "MMMM yyyy");
  if (view === "week") {
    const ws = startOfWeek(date, { weekStartsOn: 0 });
    return `${format(ws, "MMM d")} – ${format(addDays(ws, 6), "MMM d, yyyy")}`;
  }
  return format(date, "EEEE, MMMM d, yyyy");
}

export function CalendarToolbar() {
  const { view, setView, currentDate, setCurrentDate, setSidebarDate, setSidebarOpen } = useCalendar();

  const handlePrev = () => {
    if (view === "year")  setCurrentDate(subMonths(currentDate, 12));
    else if (view === "month") setCurrentDate(subMonths(currentDate, 1));
    else if (view === "week")  setCurrentDate(subWeeks(currentDate, 1));
    else setCurrentDate(new Date(currentDate.getTime() - 86_400_000));
  };

  const handleNext = () => {
    if (view === "year")  setCurrentDate(addMonths(currentDate, 12));
    else if (view === "month") setCurrentDate(addMonths(currentDate, 1));
    else if (view === "week")  setCurrentDate(addWeeks(currentDate, 1));
    else setCurrentDate(new Date(currentDate.getTime() + 86_400_000));
  };

  const handleToday = () => {
    const today = new Date();
    setCurrentDate(today);
    setSidebarDate(today);
  };

  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-2 pb-5 shrink-0">
      {/* Sidebar toggle */}
      <button
        onClick={() => setSidebarOpen((p) => !p)}
        aria-label="Toggle calendar sidebar"
        className="size-9 inline-flex items-center justify-center rounded-md text-muted-foreground hover:text-foreground hover:bg-accent transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring/45 shrink-0"
      >
        <Menu className="size-4" />
      </button>

      {/* Today */}
      <button
        onClick={handleToday}
        className="ds-button-text h-9 px-4 rounded-md border border-(--outline-line) text-sm text-foreground hover:bg-accent transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring/45 shrink-0"
      >
        Today
      </button>

      {/* Prev / Next */}
      <div className="flex items-center">
        <button onClick={handlePrev} aria-label="Previous" className="size-9 inline-flex items-center justify-center rounded-md text-muted-foreground hover:text-foreground hover:bg-accent transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring/45 shrink-0">
          <ChevronLeft className="size-4" />
        </button>
        <button onClick={handleNext} aria-label="Next" className="size-9 inline-flex items-center justify-center rounded-md text-muted-foreground hover:text-foreground hover:bg-accent transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring/45 shrink-0">
          <ChevronRight className="size-4" />
        </button>
      </div>

      {/* Title */}
      <h2 className="font-display text-lg leading-7 font-normal text-foreground truncate min-w-0">
        {navTitle(view, currentDate)}
      </h2>

      {/* View switcher */}
      <div className="lg:ml-auto flex w-full items-center rounded-lg bg-muted p-1 sm:w-auto">
        {VIEWS.map((v) => (
          <button
            key={v}
            aria-pressed={view === v}
            onClick={() => setView(v)}
            className={cn(
              "flex-1 px-3.5 h-8 text-sm capitalize rounded-md transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring/45",
              view === v
                ? "bg-accent text-foreground"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            {v}
          </button>
        ))}
      </div>
    </div>
  );
}
