// shadcn/ui New York Button, adapted to the desk's prefixed utilities.
// https://ui.shadcn.com/r/styles/new-york-v4/button.json
import type { ComponentProps } from "react"
import { Slot } from "@radix-ui/react-slot"
import { cva, type VariantProps } from "class-variance-authority"
import { clsx } from "clsx"
import { twMerge } from "tailwind-merge"

const buttonVariants = cva(
  "tw:inline-flex tw:items-center tw:justify-center tw:gap-[8px] tw:rounded-lg tw:font-medium tw:disabled:pointer-events-none tw:disabled:opacity-50 tw:[&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default: "tw:bg-[#175bd1] tw:text-white",
        outline: "tw:bg-white tw:text-slate-800",
        ghost: "tw:bg-transparent tw:text-[#164dae]",
      },
      size: {
        default: "tw:min-h-[40px] tw:px-[16px] tw:py-[8px]",
        sm: "tw:min-h-[32px] tw:px-[12px] tw:py-[4px]",
      },
    },
    defaultVariants: { variant: "default", size: "default" },
  }
)

export function Button({className, variant = "default", size = "default", asChild = false, ...props}:
  ComponentProps<"button"> & VariantProps<typeof buttonVariants> & {asChild?: boolean}) {
  const Comp = asChild ? Slot : "button"
  return <Comp data-slot="button" data-variant={variant} data-size={size}
    className={twMerge(clsx(buttonVariants({ variant, size }), className))} {...props}/>
}
