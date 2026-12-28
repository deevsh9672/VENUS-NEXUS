import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide border",
  {
    variants: {
      variant: {
        gold: "bg-venus-light/10 text-venus-light border-venus-light/30",
        emerald: "bg-emerald/10 text-emerald border-emerald/30",
        amber: "bg-amber-500/10 text-amber-400 border-amber-500/30",
        danger: "bg-danger/10 text-danger border-danger/30",
        muted: "bg-white/[0.05] text-muted border-white/10",
      },
    },
    defaultVariants: {
      variant: "muted",
    },
  }
);

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement>, VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}

export function KycBadge({ status }: { status?: string | null }) {
  const s = (status || "PENDING").toUpperCase();
  if (s === "VERIFIED") return <Badge variant="emerald">KYC Verified</Badge>;
  if (s === "SUBMITTED") return <Badge variant="amber">KYC Review</Badge>;
  if (s === "REJECTED") return <Badge variant="danger">KYC Rejected</Badge>;
  return <Badge variant="muted">KYC Pending</Badge>;
}

export function PackageBadge({ status }: { status?: string | null }) {
  const s = (status || "NONE").toUpperCase();
  if (s === "ACTIVE") return <Badge variant="emerald">Active</Badge>;
  if (s === "EXPIRED") return <Badge variant="danger">Expired</Badge>;
  return <Badge variant="muted">No Package</Badge>;
}

export function StatusBadge({ status }: { status?: string | null }) {
  const s = (status || "").toUpperCase();
  if (["COMPLETED", "APPROVED", "PAID", "VERIFIED", "ACTIVE"].includes(s)) {
    return <Badge variant="emerald">{s.replace(/_/g, " ")}</Badge>;
  }
  if (["REJECTED", "FAILED", "EXPIRED"].includes(s)) {
    return <Badge variant="danger">{s.replace(/_/g, " ")}</Badge>;
  }
  if (["PENDING", "ADMIN_REVIEW", "PROCESSING", "SUBMITTED", "KYC_HOLD", "REQUESTED"].includes(s)) {
    return <Badge variant="amber">{s.replace(/_/g, " ")}</Badge>;
  }
  return <Badge variant="muted">{s.replace(/_/g, " ") || "—"}</Badge>;
}
