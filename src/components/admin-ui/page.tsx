import * as React from "react"
import { cn } from "@/lib/utils"
import { Skeleton } from "./skeleton"

type Div = React.HTMLAttributes<HTMLDivElement>

/** Page column: one width, one set of margins, for every admin screen. */
export function Page({ className, ...props }: Div) {
  return <div className={cn("ds-page", className)} {...props} />
}

export function PageHeader({
  title,
  description,
  actions,
  className,
}: {
  title: React.ReactNode
  description?: React.ReactNode
  actions?: React.ReactNode
  className?: string
}) {
  return (
    <header className={cn("ds-page-header", className)}>
      <div className="min-w-0">
        <h1 className="ds-page-title">{title}</h1>
        {description ? <p className="ds-page-description">{description}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2.5 max-sm:flex-row-reverse max-sm:justify-end">{actions}</div> : null}
    </header>
  )
}

export function Section({
  title,
  description,
  actions,
  className,
  children,
}: {
  title?: React.ReactNode
  description?: React.ReactNode
  actions?: React.ReactNode
  className?: string
  children?: React.ReactNode
}) {
  return (
    <section className={cn("ds-section", className)}>
      {title || actions ? (
        <div className="ds-section-header">
          <div className="min-w-0">
            {title ? <h2 className="ds-section-title">{title}</h2> : null}
            {description ? <p className="ds-section-description">{description}</p> : null}
          </div>
          {actions ? <div className="flex flex-wrap items-center gap-2.5">{actions}</div> : null}
        </div>
      ) : null}
      {children}
    </section>
  )
}

/** Search and filters above a list. Sits on the page, not in a box. */
export function Toolbar({ className, ...props }: Div) {
  return <div className={cn("ds-toolbar", className)} {...props} />
}

export interface StatItem {
  label: string
  value: React.ReactNode
  detail?: React.ReactNode
  pulse?: boolean
}

export function Stats({ items, loading, className }: { items: StatItem[]; loading?: boolean; className?: string }) {
  return (
    <dl className={cn("ds-stats", className)}>
      {items.map((item) => (
        <div key={item.label} className="min-w-0 rounded-lg bg-secondary px-4 py-3.5">
          <dt className="flex items-center gap-2 text-sm text-muted-foreground">
            {item.pulse && (
              <span className="relative flex size-2 shrink-0" aria-hidden="true">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-warning opacity-60 motion-reduce:animate-none" />
                <span className="relative inline-flex size-2 rounded-full bg-warning" />
              </span>
            )}
            {item.label}
          </dt>
          <dd className="ds-stat-value">{loading ? <Skeleton className="h-10 w-24" /> : item.value}</dd>
          {item.detail ? <dd className="text-xs text-muted-foreground">{item.detail}</dd> : null}
        </div>
      ))}
    </dl>
  )
}

export function EmptyState({
  icon,
  title,
  children,
  action,
  className,
}: {
  icon?: React.ReactNode
  title: React.ReactNode
  children?: React.ReactNode
  action?: React.ReactNode
  className?: string
}) {
  return (
    <div className={cn("ds-empty", className)}>
      {icon}
      <p className="ds-empty-title">{title}</p>
      {children ? <p className="max-w-sm">{children}</p> : null}
      {action ? <div className="mt-3">{action}</div> : null}
    </div>
  )
}
