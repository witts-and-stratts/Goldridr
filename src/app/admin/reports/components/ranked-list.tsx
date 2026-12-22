export interface RankedListItem {
  key: string;
  title: string;
  subtitle?: string;
  value: string;
  meta?: string;
  titleText?: string;
}

export function RankedList({ items, loading = false, empty = "Nothing recorded in this period.", routes = false }: { items: RankedListItem[]; loading?: boolean; empty?: string; routes?: boolean }) {
  if (loading) {
    return (
      <ul className="space-y-5" aria-hidden="true">
        {Array.from({ length: 4 }, (_, index) => (
          <li key={index} className="flex items-start justify-between gap-4">
            <div className="flex flex-1 items-start gap-3">
              <span className="mt-0.5 h-3 w-4 animate-pulse rounded bg-secondary" />
              <div className="flex-1 space-y-2">
                <span className="block h-3.5 w-2/3 animate-pulse rounded bg-secondary" />
                <span className="block h-3 w-1/2 animate-pulse rounded bg-secondary/70" />
              </div>
            </div>
            <span className="h-3.5 w-16 animate-pulse rounded bg-secondary" />
          </li>
        ))}
      </ul>
    );
  }

  if (!items.length) {
    return <p className="flex min-h-44 items-center justify-center px-2 text-center text-sm text-muted-foreground">{empty}</p>;
  }

  return (
    <ol className={routes ? "grid gap-x-10 md:grid-cols-2" : "divide-y"}>
      {items.map((item, index) => (
        <li key={item.key} className={`flex items-start justify-between gap-4 py-4 ${routes ? "border-b" : "first:pt-0 last:pb-0"}`}>
          <div className="flex min-w-0 items-start gap-3">
            <span className="mt-0.5 w-4 shrink-0 text-xs tabular-nums text-muted-foreground">{String(index + 1).padStart(2, "0")}</span>
            <div className="min-w-0">
              {routes && item.title.includes(" → ") ? (
                <div className="space-y-1 text-sm" title={item.titleText ?? item.title}>
                  <p className="font-medium">{item.title.split(" → ")[0]}</p>
                  <p className="text-muted-foreground">To {item.title.split(" → ").slice(1).join(" → ")}</p>
                </div>
              ) : <p className="text-sm font-medium" title={item.titleText ?? item.title}>{item.title}</p>}
              {item.subtitle ? <p className="mt-0.5 truncate text-xs text-muted-foreground" title={item.subtitle}>{item.subtitle}</p> : null}
            </div>
          </div>
          <div className="shrink-0 text-right">
            <p className="text-sm font-medium tabular-nums">{item.value}</p>
            {item.meta ? <p className="mt-0.5 text-xs text-muted-foreground">{item.meta}</p> : null}
          </div>
        </li>
      ))}
    </ol>
  );
}
