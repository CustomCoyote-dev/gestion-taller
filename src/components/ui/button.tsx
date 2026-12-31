import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "cn"
import { Slot } from "radix-ui"

const buttonVariants = cva(
  "inline-flex shrink-0 items-center justify-center gap-2 rounded-md text-sm font-medium whitespace-nowrap transition-all outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      // Tres niveles. En cada bloque o paso, un solo principal: lo que avanza o guarda.
      variant: {
        // Principal: relleno sólido.
        default: "bg-primary font-semibold text-primary-foreground shadow-sm hover:bg-primary/90",
        // Peligro: borde grueso y fondo rojo claro. Solo lo que destruye.
        destructive:
          "border-2 border-destructive bg-red-50 font-semibold text-destructive hover:bg-red-100 focus-visible:border-destructive focus-visible:ring-destructive/30",
        // Aviso: pedir ayuda o detener algo. No destruye nada.
        aviso:
          "border-2 border-amber-500 bg-amber-50 font-semibold text-amber-950 hover:bg-amber-100 focus-visible:border-amber-600 focus-visible:ring-amber-500/40",
        // Secundario: contorno. Lo elegido (`aria-pressed`) se marca sin parecer principal.
        outline:
          "border border-foreground/25 bg-card shadow-xs hover:bg-accent hover:text-accent-foreground aria-pressed:border-primary aria-pressed:bg-primary/10 aria-pressed:font-semibold aria-pressed:text-primary aria-pressed:inset-ring-1 aria-pressed:inset-ring-primary",
        // Secundario sin contorno: solo íconos y pestañas.
        ghost:
          "hover:bg-accent hover:text-accent-foreground aria-pressed:bg-primary/10 aria-pressed:font-semibold aria-pressed:text-primary aria-pressed:inset-ring-1 aria-pressed:inset-ring-primary",
      },
      size: {
        default: "h-9 px-4 py-2 has-[>svg]:px-3",
        xs: "h-6 gap-1 rounded-md px-2 text-xs has-[>svg]:px-1.5 [&_svg:not([class*='size-'])]:size-3",
        sm: "h-8 gap-1.5 rounded-md px-3 has-[>svg]:px-2.5",
        lg: "h-10 rounded-md px-6 has-[>svg]:px-4",
        icon: "size-9",
        "icon-xs": "size-6 rounded-md [&_svg:not([class*='size-'])]:size-3",
        "icon-sm": "size-8",
        "icon-lg": "size-10",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

function Button({
  className,
  variant = "default",
  size = "default",
  asChild = false,
  ...props
}: React.ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean
  }) {
  const Comp = asChild ? Slot.Root : "button"

  return (
    <Comp
      data-slot="button"
      data-variant={variant}
      data-size={size}
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  )
}

export { Button, buttonVariants }
