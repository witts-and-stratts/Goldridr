import { cn } from "@/lib/utils";
import type { BreakdownItem } from "@/lib/report-data";

export const REPORT_CHART_COLORS = [
  "bg-foreground/45",
  "bg-foreground/35",
  "bg-foreground/25",
  "bg-foreground/20",
  "bg-foreground/15",
];

export function BreakdownList({
  items,
  loading = false,
  empty = "Nothing recorded in this period.",
  formatValue = (item) => String(item.count),
  formatDetail,
  colorFor,
  showBars = true,
}: {
  items: BreakdownItem[];
  loading?: boolean;
  empty?: string;
  formatValue?: (item: BreakdownItem) => string;
  formatDetail?: (item: BreakdownItem) => string;
  colorFor?: (item: BreakdownItem, index: number) => string;
  showBars?: boolean;
}) {
  if (loading) {
    return (
      <ul className="space-y-5" aria-hidden="true">
        {Array.from({ length: 4 }, (_, index) => (
          <li key={index} className="space-y-2.5">
            <div className="flex items-center justify-between gap-4">
              <span className="h-3.5 w-24 animate-pulse rounded bg-secondary" />
              <span className="h-3.5 w-16 animate-pulse rounded bg-secondary" />
            </div>
            <span className="block h-1.5 animate-pulse rounded-full bg-secondary/70" />
          </li>
        ))}
      </ul>
    );
  }

  if (!items.length) {
    return <p className="flex min-h-44 items-center justify-center px-2 text-center text-sm text-muted-foreground">{empty}</p>;
  }

  return (
    <ul className="divide-y">
      {items.map((item, index) => {
        const color = colorFor?.(item, index) ?? REPORT_CHART_COLORS[index % REPORT_CHART_COLORS.length];
        const width = item.value > 0 ? Math.max(2, Math.min(100, item.share * 100)) : 0;
        return (
          <li key={item.key} className="py-4 first:pt-0 last:pb-0">
            <div className="flex items-start justify-between gap-3">
              <span className="flex min-w-0 items-center gap-2 text-sm">
                <span className={cn("size-2 shrink-0 rounded-full", color)} aria-hidden="true" />
                <span className="break-words">{item.label}</span>
              </span>
              <span className="shrink-0 text-right text-sm tabular-nums">
                {formatValue(item)}
                {formatDetail ? <span className="mt-0.5 block text-xs text-muted-foreground">{formatDetail(item)}</span> : null}
              </span>
            </div>
            {showBars ? <div className="mt-3 h-1 overflow-hidden bg-secondary" aria-hidden="true">
              <div className={cn("h-full", color)} style={{ width: `${width}%` }} />
            </div> : null}
          </li>
        );
      })}
    </ul>
  );
}
