import * as React from "react";
import { cn } from "@/lib/utils";

export const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(
  ({ className, ...props }, ref) => (
    <input
      ref={ref}
      className={cn(
        "flex h-11 w-full rounded-btn border border-white/10 bg-[#0E1016] px-3.5 py-2 text-sm text-white placeholder:text-slate-500 transition-colors focus:border-venus-light/60 focus:outline-none focus:ring-2 focus:ring-venus-light/20 disabled:cursor-not-allowed disabled:opacity-50",
        className
      )}
      {...props}
    />
  )
);
Input.displayName = "Input";

export function Label({ className, ...props }: React.LabelHTMLAttributes<HTMLLabelElement>) {
  return <label className={cn("text-xs font-semibold uppercase tracking-wider text-muted", className)} {...props} />;
}

export { Skeleton, Progress } from "./skeleton";
