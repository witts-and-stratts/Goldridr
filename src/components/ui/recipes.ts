import { cva } from "class-variance-authority"

/*
 * One set of recipes for both component sets: `ui` (Base UI) and `admin-ui`
 * (Radix). Sizes, fonts and colours come from the theme tokens in
 * src/styles/system, so the public site and the admin differ by theme only.
 */

export const focusRing =
  "outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/45"

const invalid =
  "aria-invalid:border-destructive aria-invalid:ring-2 aria-invalid:ring-destructive/25"

export const buttonVariants = cva(
  `ds-button-text group/button inline-flex shrink-0 cursor-pointer items-center justify-center rounded-md border border-transparent bg-clip-padding text-sm whitespace-nowrap transition-[color,background-color,border-color,box-shadow,opacity,scale] duration-200 select-none active:not-aria-[haspopup]:scale-[0.98] disabled:pointer-events-none disabled:opacity-50 aria-disabled:pointer-events-none aria-disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4 ${focusRing} ${invalid}`,
  {
    variants: {
      variant: {
        default: "bg-action text-action-foreground hover:bg-action/85",
        outline:
          "border-(--outline-line) bg-(--outline-surface) text-(--outline-foreground) hover:bg-(--outline-hover) hover:text-(--outline-hover-foreground) aria-expanded:bg-(--outline-hover) aria-expanded:text-(--outline-hover-foreground)",
        secondary:
          "bg-secondary text-secondary-foreground hover:bg-[color-mix(in_oklch,var(--secondary),var(--foreground)_8%)]",
        ghost:
          "hover:bg-accent hover:text-accent-foreground aria-expanded:bg-accent aria-expanded:text-accent-foreground",
        destructive:
          "bg-destructive/15 text-destructive hover:bg-destructive/25 focus-visible:border-destructive/40 focus-visible:ring-destructive/30",
        link: "text-foreground underline-offset-4 hover:underline active:scale-100",
      },
      size: {
        default: "h-(--control-h) gap-2 px-(--button-px)",
        xs: "h-(--control-h-xs) gap-1 px-(--button-px-sm) text-xs [&_svg:not([class*='size-'])]:size-3",
        sm: "h-(--control-h-sm) gap-1.5 px-(--button-px-sm)",
        lg: "h-(--control-h-lg) gap-2 px-(--button-px)",
        icon: "size-(--control-h)",
        "icon-xs":
          "size-(--control-h-xs) [&_svg:not([class*='size-'])]:size-3",
        "icon-sm": "size-(--control-h-sm)",
        "icon-lg": "size-(--control-h-lg)",
      },
    },
    defaultVariants: { variant: "default", size: "default" },
  }
)

export const badgeVariants = cva(
  "group/badge inline-flex w-fit shrink-0 items-center justify-center gap-1.5 overflow-hidden rounded-full border border-transparent px-2.5 py-0.5 text-xs font-medium whitespace-nowrap transition-colors focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/45 [&>svg]:pointer-events-none [&>svg]:size-3!",
  {
    variants: {
      variant: {
        default: "bg-primary text-primary-foreground",
        secondary: "bg-secondary text-secondary-foreground",
        destructive: "bg-destructive/15 text-destructive",
        success: "bg-success/15 text-success",
        warning: "bg-warning/15 text-warning",
        info: "bg-info/15 text-info",
        outline: "border-border text-muted-foreground",
        ghost: "px-0 text-muted-foreground",
        link: "px-0 text-foreground underline-offset-4 hover:underline",
      },
    },
    defaultVariants: { variant: "default" },
  }
)

/** Text inputs, select triggers and anything else that reads as a field. */
export const fieldSurface = `w-full min-w-0 rounded-md border border-input bg-transparent text-sm transition-[color,border-color,box-shadow] placeholder:text-muted-foreground hover:border-foreground/30 dark:bg-input/30 disabled:cursor-not-allowed disabled:opacity-50 ${focusRing} ${invalid}`

export const fieldSize = "h-(--control-h) px-(--control-px)"

export const checkboxSurface = `peer relative flex size-4.5 shrink-0 items-center justify-center rounded-[5px] border border-input transition-[background-color,border-color,box-shadow] after:absolute after:-inset-2.5 disabled:cursor-not-allowed disabled:opacity-50 ${focusRing} ${invalid}`

/** Menus, selects and popovers. */
export const popupSurface =
  "rounded-lg bg-popover text-popover-foreground shadow-[0_16px_40px_-12px_rgb(0_0_0/0.45)] ring-1 ring-foreground/10 outline-none"

export const popupMotion =
  "duration-150 data-[side=bottom]:slide-in-from-top-1 data-[side=left]:slide-in-from-right-1 data-[side=right]:slide-in-from-left-1 data-[side=top]:slide-in-from-bottom-1 data-open:animate-in data-open:fade-in-0 data-open:zoom-in-98 data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-98 data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-98 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-98"

export const menuItem =
  "relative flex cursor-default items-center gap-2.5 rounded-md px-(--item-px) py-(--item-py) text-sm outline-hidden select-none focus:bg-accent focus:text-accent-foreground data-disabled:pointer-events-none data-disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4"

export const menuLabel =
  "px-(--item-px) py-(--item-py) text-xs text-muted-foreground"

export const menuSeparator = "mx-(--item-px) my-1 h-px bg-border"

export const overlayBackdrop =
  "fixed inset-0 z-50 bg-black/50 duration-200 data-open:animate-in data-open:fade-in-0 data-closed:animate-out data-closed:fade-out-0 data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=closed]:animate-out data-[state=closed]:fade-out-0"

export const dialogMotion =
  "duration-200 data-open:animate-in data-open:fade-in-0 data-open:zoom-in-98 data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-98 data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-98 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-98"

export const tableRecipe = {
  /* The gutter lets a row highlight extend past the text without moving the columns. */
  container: "relative -mx-3 overflow-x-auto px-3",
  table: "w-full caption-bottom text-sm",
  header: "[&_tr]:border-b [&_tr]:hover:before:bg-transparent",
  body: "[&_tr:last-child]:border-0",
  footer: "border-t font-medium [&>tr]:last:border-b-0",
  row: "relative isolate border-b before:pointer-events-none before:absolute before:inset-y-0 before:-inset-x-3 before:-z-1 before:rounded-lg before:transition-colors hover:before:bg-foreground/[0.04] focus-visible:outline-none focus-visible:before:bg-foreground/[0.05] focus-visible:before:ring-2 focus-visible:before:ring-ring focus-visible:before:ring-inset has-aria-expanded:before:bg-foreground/[0.04] data-[state=selected]:before:bg-accent",
  head: "h-11 px-(--cell-px) first:pl-0 last:pr-0 text-left align-middle text-xs font-normal whitespace-nowrap text-muted-foreground [&:has([role=checkbox])]:pr-0",
  cell: "h-(--cell-h) px-(--cell-px) first:pl-0 last:pr-0 py-2 align-middle whitespace-nowrap [&:has([role=checkbox])]:pr-0",
  caption: "mt-4 text-sm text-muted-foreground",
}

export const tabsRecipe = {
  list: "inline-flex w-fit items-center gap-1 text-muted-foreground",
  trigger: `inline-flex h-(--control-h-sm) items-center justify-center gap-1.5 rounded-full border border-transparent px-3.5 text-sm whitespace-nowrap text-muted-foreground transition-colors hover:text-foreground disabled:pointer-events-none disabled:opacity-50 data-active:bg-accent data-active:text-foreground data-[state=active]:bg-accent data-[state=active]:text-foreground [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4 ${focusRing}`,
}

/** The corner close button on dialogs and sheets. */
export const dismissButton = `absolute top-5 right-5 grid size-9 cursor-pointer place-items-center rounded-full border border-transparent text-muted-foreground transition-colors hover:bg-accent hover:text-foreground disabled:pointer-events-none ${focusRing}`
