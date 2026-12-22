import * as React from "react"

import { cn } from "@/lib/utils"
import { fieldSurface } from "@/components/ui/recipes"

function Textarea({ className, ...props }: React.ComponentProps<"textarea">) {
  return (
    <textarea
      data-slot="textarea"
      className={cn(
        fieldSurface,
        "flex field-sizing-content min-h-20 px-(--control-px) py-2.5 max-md:text-base",
        className
      )}
      {...props}
    />
  )
}

export { Textarea }
