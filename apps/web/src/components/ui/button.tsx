import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-btn text-sm font-semibold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-venus-light/60 disabled:pointer-events-none disabled:opacity-50",
  {
    variants: {
      variant: {
        gold: "gold-btn text-obsidian shadow-gold",
        emerald: "bg-emerald text-obsidian hover:bg-emerald-glow shadow-emerald",
        outline:
          "border border-white/10 bg-white/[0.04] text-slate-100 hover:bg-white/[0.08] hover:border-venus-light/40",
        ghost: "text-slate-300 hover:bg-white/[0.06] hover:text-white",
        destructive: "bg-danger/15 text-danger border border-danger/30 hover:bg-danger/25",
      },
      size: {
        default: "h-10 px-4 py-2",
        sm: "h-8 px-3 text-xs",
        lg: "h-12 px-6 text-base",
        icon: "h-9 w-9",
      },
    },
    defaultVariants: {
      variant: "gold",
      size: "default",
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, ...props }, ref) => (
    <button ref={ref} className={cn(buttonVariants({ variant, size }), className)} {...props} />
  )
);
Button.displayName = "Button";
