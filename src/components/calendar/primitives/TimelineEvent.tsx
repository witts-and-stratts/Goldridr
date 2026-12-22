import { motion } from "motion/react";
import { cn } from "@/lib/utils";
import type { CalendarEvent, CalendarView } from "../types";
import { getEventStyles } from "../utils";

interface TimelineEventProps {
  event: CalendarEvent;
  view: CalendarView;
  style: React.CSSProperties;
  /** Override: render custom content inside the card */
  renderContent?: (event: CalendarEvent, view: CalendarView) => React.ReactNode;
  onClick?: (event: CalendarEvent) => void;
  compact?: boolean;
}

/** Default event card rendered inside day/week timeline. */
export function TimelineEvent({
  event,
  view,
  style,
  renderContent,
  onClick,
  compact = false,
}: TimelineEventProps) {
  const s = getEventStyles(event.color);

  return (
    <motion.div
      initial={{ opacity: 0, y: 2 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0 }}
      onClick={() => onClick?.(event)}
      className={cn(
        "absolute rounded-md cursor-pointer group overflow-hidden hover:brightness-125 transition-[filter]",
        compact ? "inset-x-1 px-2.5 py-2" : "left-2 right-2 px-3.5 py-2.5",
        s.bg,
      )}
      style={style}
    >
      {renderContent ? (
        renderContent(event, view)
      ) : (
        <>
          <div className={"flex gap-2 items-center text-xs"}>
            <span className={cn("shrink-0", s.badge)}>
              {String(event.id).slice(0, 8)}
            </span>
            <span className="text-muted-foreground shrink-0">{event.time}</span>
          </div>
          <p className={"text-sm font-medium text-foreground truncate"}>
            {event.title}
          </p>
          {event.subtitle && (
            <p className="text-xs text-muted-foreground truncate">{event.subtitle}</p>
          )}
        </>
      )}
    </motion.div>
  );
}
