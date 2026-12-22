import { formatCompactMoney } from "@/lib/report-data";
import { BreakdownList, REPORT_CHART_COLORS } from "./breakdown-list";

type ValueChartProps = Parameters<typeof BreakdownList>[0] & { label: string };

export function ValueChart({ label, ...props }: ValueChartProps) {
  const peak = Math.max(0, ...props.items.map((item) => item.value));
  if (props.loading || peak === 0) return <BreakdownList {...props} />;

  const step = 10 ** Math.floor(Math.log10(peak));
  const max = Math.ceil(peak / step) * step;

  return (
    <figure aria-label={label}>
      <div className="mb-5 flex justify-between text-xs tabular-nums text-muted-foreground" aria-hidden="true">
        <span>$0</span><span>{formatCompactMoney(max / 2)}</span><span>{formatCompactMoney(max)}</span>
      </div>
      <div className="relative">
        <div className="pointer-events-none absolute inset-0 flex justify-between" aria-hidden="true">
          <span className="border-l border-border" /><span className="border-l border-dashed border-border" /><span className="border-l border-dashed border-border" />
        </div>
        <ul className="relative space-y-5">
          {props.items.map((item, index) => {
            const color = props.colorFor?.(item, index) ?? REPORT_CHART_COLORS[index % REPORT_CHART_COLORS.length];
            return (
              <li key={item.key}>
                <div className="mb-2 flex items-baseline justify-between gap-4 bg-background py-1 text-sm">
                  <span className="min-w-0"><span className="font-medium">{item.label}</span>{props.formatDetail ? <span className="ml-2 inline-block text-xs text-muted-foreground">{props.formatDetail(item)}</span> : null}</span>
                  <span className="shrink-0 font-medium tabular-nums">{props.formatValue?.(item) ?? item.value}</span>
                </div>
                <div className="h-6" aria-hidden="true"><div className={`h-full rounded-r-sm ${color}`} style={{ width: `${Math.max(0, item.value) / max * 100}%` }} /></div>
              </li>
            );
          })}
        </ul>
      </div>
      <figcaption className="mt-5 text-xs text-muted-foreground">{label} · amounts share the same scale.</figcaption>
    </figure>
  );
}
