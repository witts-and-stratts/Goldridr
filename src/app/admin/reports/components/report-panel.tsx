import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

export function ReportPanel({
  icon: Icon,
  title,
  description,
  actions,
  className,
  bodyClassName,
  children,
}: {
  icon: LucideIcon;
  title: string;
  description?: string;
  actions?: React.ReactNode;
  className?: string;
  bodyClassName?: string;
  children: React.ReactNode;
}) {
  return (
    <section className={cn("min-w-0", className)}>
      <header className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-md bg-secondary/60 px-4 py-4">
        <div className="flex min-w-0 items-center gap-3">
          <span className="flex size-5 shrink-0 items-center justify-center text-muted-foreground" aria-hidden="true">
            <Icon className="size-4" />
          </span>
          <div className="min-w-0">
            <h3 className="font-display text-lg font-medium leading-6">{title}</h3>
            {description ? <p className="mt-0.5 text-xs leading-5 text-muted-foreground">{description}</p> : null}
          </div>
        </div>
        {actions ? <div className="flex items-center gap-2">{actions}</div> : null}
      </header>
      <div className={cn("min-w-0 pb-2", bodyClassName)}>{children}</div>
    </section>
  );
}
