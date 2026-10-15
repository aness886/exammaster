import * as React from "react"
import { Slot } from "@radix-ui/react-slot"
import { cva, type VariantProps } from "class-variance-authority"

import { cn } from "@/lib/utils"

/**
 * TactileButton — a physical key, not a flat label. Shaped face (top light
 * catch plus a firm inset bottom edge) over a solid depth block that
 * compresses flat when pressed. Ports the dqnamo Kitchen tactile-button
 * study onto our own tokens: cobalt face, ink depth, no new dependencies.
 */
const tactileButtonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md text-sm font-semibold select-none transition-[transform,box-shadow,filter,background-color] duration-150 ease-out disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg:not([class*='size-'])]:size-4 shrink-0 [&_svg]:shrink-0 outline-none focus-visible:ring-ring/50 focus-visible:ring-[3px] focus-visible:ring-offset-2 focus-visible:ring-offset-background aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:border-destructive",
  {
    variants: {
      variant: {
        /* Cobalt face over an ink depth block. Press travels exactly the depth. */
        default:
          "bg-primary text-primary-foreground shadow-[0_4px_0_0_var(--color-foreground),inset_0_2px_0_0_rgba(255,255,255,0.35),inset_0_-3px_0_0_rgba(0,0,0,0.28)] hover:brightness-[1.06] motion-safe:active:translate-y-1 motion-safe:active:shadow-[0_0_0_0_var(--color-foreground),inset_0_2px_0_0_rgba(255,255,255,0.35),inset_0_-3px_0_0_rgba(0,0,0,0.28)] active:brightness-[0.96]",
        /* Paper face over a cobalt depth block — for use on dark ink panels. */
        paper:
          "bg-background text-foreground shadow-[0_4px_0_0_var(--color-primary),inset_0_2px_0_0_rgba(255,255,255,0.5),inset_0_-3px_0_0_rgba(0,0,0,0.18)] hover:brightness-[1.03] motion-safe:active:translate-y-1 motion-safe:active:shadow-[0_0_0_0_var(--color-primary),inset_0_2px_0_0_rgba(255,255,255,0.5),inset_0_-3px_0_0_rgba(0,0,0,0.18)] active:brightness-[0.96]",
      },
      size: {
        sm: "h-9 px-4 has-[>svg]:px-3",
        md: "h-10 px-5 has-[>svg]:px-4",
        lg: "h-12 px-7 text-[15px] has-[>svg]:px-5",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "md",
    },
  }
)

function TactileButton({
  className,
  variant = "default",
  size = "md",
  asChild = false,
  ...props
}: React.ComponentProps<"button"> &
  VariantProps<typeof tactileButtonVariants> & {
    asChild?: boolean
  }) {
  const Comp = asChild ? Slot : "button"

  return (
    <Comp
      data-slot="tactile-button"
      data-variant={variant}
      data-size={size}
      className={cn(tactileButtonVariants({ variant, size, className }))}
      {...props}
    />
  )
}

export { TactileButton, tactileButtonVariants }
