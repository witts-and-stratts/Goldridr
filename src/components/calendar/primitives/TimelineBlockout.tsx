import { Lock } from "lucide-react";
import type { CalendarBlockout } from "../types";

interface TimelineBlockoutProps {
  blockout: CalendarBlockout;
  style: React.CSSProperties;
  onDelete?: (id: string | number) => void;
  compact?: boolean;
}

export function TimelineBlockout({ blockout, style, onDelete, compact = false }: TimelineBlockoutProps) {
  return (
    <div
      className="absolute rounded-md bg-destructive/10 select-none group overflow-clip"
      style={{
        ...style,
        backgroundImage:
          "repeating-linear-gradient(45deg,color-mix(in oklch,var(--destructive),transparent 94%) 0 5px,transparent 5px 10px)",
        ...(compact ? { insetInline: "4px", padding: "8px" } : { left: "8px", right: "8px", padding: "12px" }),
      }}
    >
      <div className={compact ? "sticky top-20" : "sticky top-3"}>
      <div className="flex items-center gap-1.5 text-xs text-destructive">
        <Lock className="size-3 shrink-0" />
        <span>{compact ? "Blocked" : "No availability"}</span>
        {compact && !blockout.isFullDay && <span className="ml-auto">{blockout.time}</span>}
      </div>
      <p className="mt-0.5 text-sm text-foreground truncate">
        {blockout.title}
      </p>
      {!compact && (
        <p className="text-xs text-muted-foreground">
          {blockout.time} · {blockout.duration}m{" "}
          {blockout.recurring && blockout.recurring !== "none" && `· ${blockout.recurring}`}
        </p>
      )}
      </div>
      {onDelete && (
        <button
          onClick={(e) => {
            e.stopPropagation();
            onDelete(blockout.id);
          }}
          aria-label={`Delete ${blockout.title}`}
          className="absolute top-1 right-1 size-7 rounded-md bg-popover opacity-0 group-hover:opacity-100 focus-visible:opacity-100 text-destructive transition-opacity text-xs"
        >
          ✕
        </button>
      )}
    </div>
  );
}
