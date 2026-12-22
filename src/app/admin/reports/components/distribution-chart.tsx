import { BreakdownList, REPORT_CHART_COLORS } from "./breakdown-list";

type DistributionChartProps = Parameters<typeof BreakdownList>[0] & {
  totalValue: string;
  totalLabel: string;
};

const SEGMENT_COLORS: Record<string, string> = {
  "bg-brand": "text-brand",
  "bg-info": "text-info",
  "bg-[var(--chart-3)]": "text-[var(--chart-3)]",
  "bg-warning": "text-warning",
  "bg-destructive": "text-destructive",
  "bg-muted-foreground/50": "text-muted-foreground/50",
  "bg-foreground/45": "text-foreground/45",
  "bg-foreground/35": "text-foreground/35",
  "bg-foreground/25": "text-foreground/25",
  "bg-foreground/20": "text-foreground/20",
  "bg-foreground/15": "text-foreground/15",
};

export function DistributionChart({ totalValue, totalLabel, ...props }: DistributionChartProps) {
  const total = props.items.reduce((sum, item) => sum + Math.max(0, item.value), 0);
  if (props.loading || total === 0) return <BreakdownList {...props} />;

  const segments = props.items.map((item, index) => {
    const share = Math.max(0, item.value) / total;
    const start = props.items.slice(0, index).reduce((sum, previous) => sum + Math.max(0, previous.value), 0) / total * 100;
    const color = props.colorFor?.(item, index) ?? REPORT_CHART_COLORS[index % REPORT_CHART_COLORS.length];
    return { ...item, share, start, color };
  });

  return (
    <div className="grid items-center gap-6 xl:grid-cols-[14rem_minmax(0,1fr)]">
      <div className="relative mx-auto size-56">
        <svg viewBox="0 0 120 120" className="size-full -rotate-90" role="img" aria-label={`${totalLabel}: ${totalValue}. ${segments.map((item) => `${item.label} ${Math.round(item.share * 100)}%`).join(", ")}`}>
          <circle cx="60" cy="60" r="48" fill="none" stroke="currentColor" strokeWidth="12" className="text-secondary" />
          {segments.filter((item) => item.share > 0).map((item) => (
            <circle key={item.key} cx="60" cy="60" r="48" fill="none" stroke="currentColor" strokeWidth="12" pathLength="100" strokeDasharray={`${Math.max(0, item.share * 100 - Math.min(1.2, item.share * 25))} 100`} strokeDashoffset={-item.start} className={SEGMENT_COLORS[item.color] ?? "text-muted-foreground"} />
          ))}
        </svg>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center" aria-hidden="true">
          <p className={`font-display tabular-nums ${totalValue.length > 8 ? "text-2xl" : "text-4xl"}`}>{totalValue}</p>
          <p className="mt-1 text-xs text-muted-foreground">{totalLabel}</p>
        </div>
      </div>
      <BreakdownList {...props} showBars={false} />
    </div>
  );
}
