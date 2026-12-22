import { format } from "date-fns";
import { Search, Check } from "lucide-react";
import { cn } from "@/lib/utils";
import { useCalendar } from "./context";
import { MiniCalendar } from "./MiniCalendar";

interface CalendarSidebarProps {
  /** Extra content appended below the filter checkboxes (e.g. chauffeur list) */
  extraContent?: React.ReactNode;
}

export function CalendarSidebar({ extraContent }: CalendarSidebarProps) {
  const {
    sidebarDate, setSidebarDate,
    currentDate, setCurrentDate, setView,
    filterGroups, activeFilters, toggleFilter,
    searchQuery, setSearchQuery,
    filteredEvents,
  } = useCalendar();

  const markedDates = [...new Set(filteredEvents.map((e) => e.date))];

  return (
    <div className="absolute inset-y-0 left-0 z-40 w-72 shrink-0 bg-background flex flex-col gap-7 overflow-y-auto border-r border-border py-6 pr-6 lg:static lg:border-r-0">
      {/* Mini calendar */}
      <div>
        <MiniCalendar
          month={sidebarDate}
          onMonthChange={setSidebarDate}
          selectedDate={currentDate}
          markedDates={markedDates}
          onSelectDate={(d) => {
            setCurrentDate(d);
            setSidebarDate(d);
            setView("day");
          }}
        />
      </div>

      {/* Search */}
      <div className="px-0.5">
        <div className="relative">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
          <input
            type="text"
            placeholder="Filter events"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-10 pr-3 h-(--control-h) text-sm bg-input/30 border border-input rounded-md text-foreground placeholder:text-muted-foreground outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/45"
          />
        </div>
      </div>

      {/* Category filters */}
      <div className="space-y-0.5">
        {filterGroups.map((cat) => {
          const active = activeFilters.includes(cat.key);
          return (
            <button
              key={cat.key}
              aria-pressed={active}
              onClick={() => toggleFilter(cat.key)}
              className="flex items-center gap-3 w-full text-left h-9 px-1.5 rounded-md hover:bg-accent transition-colors"
            >
              <div className={cn(
                "size-4 rounded flex items-center justify-center border shrink-0 transition-colors",
                active ? `${cat.color} border-transparent` : "border-border bg-transparent",
              )}>
                {active && <Check className="size-3 text-background" />}
              </div>
              <span className={cn("text-sm", active ? "text-foreground" : "text-muted-foreground")}>
                {cat.label}
              </span>
            </button>
          );
        })}
      </div>

      {/* Extra content slot */}
      {extraContent && (
        <div>
          {extraContent}
        </div>
      )}
    </div>
  );
}
