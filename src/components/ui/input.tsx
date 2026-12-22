import * as React from "react"
import { Input as InputPrimitive } from "@base-ui/react/input"

import { cn } from "@/lib/utils"
import { fieldSize, fieldSurface } from "@/components/ui/recipes"

function Input({ className, type, ...props }: React.ComponentProps<"input">) {
  return (
    <InputPrimitive
      type={type}
      data-slot="input"
      className={cn(
        fieldSurface,
        fieldSize,
        "py-1 file:mr-3 file:inline-flex file:h-full file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-foreground max-md:text-base disabled:pointer-events-none",
        className
      )}
      {...props}
    />
  )
}

export { Input }
