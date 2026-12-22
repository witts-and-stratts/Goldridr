import { ArrowLeftRight } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Marks a ride that belongs to a round trip booking. Pass the leg to show
 * which half of the trip the row is; without it the badge just flags the booking.
 */
export function RoundTripBadge( { leg, compact = false, className }: { leg?: "outbound" | "return" | null; compact?: boolean; className?: string } ) {
  const label = leg ? `Round trip · ${ leg === "return" ? "return" : "outbound" } leg` : "Round trip";
  return (
    <span
      title={ label }
      aria-label={ label }
      className={ cn(
        "inline-flex shrink-0 items-center gap-1 text-xs text-brand",
        compact && "size-5 justify-center",
        className,
      ) }
    >
      <ArrowLeftRight className="size-3" aria-hidden="true" />
      { compact ? null : leg ? ( leg === "return" ? "Return" : "Outbound" ) : "Round trip" }
    </span>
  );
}
