import { cva, type VariantProps } from "class-variance-authority";
import type { HTMLAttributes, ReactNode } from "react";
import { cn } from "@/lib/cn";

const badgeVariants = cva(
  "inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium leading-5 select-none",
  {
    variants: {
      variant: {
        accent: "bg-[var(--notme-accent-soft)] text-[var(--notme-accent-text)]",
        neutral: "bg-[var(--notme-border)]/50 text-[var(--notme-text-secondary)]",
        success: "bg-[var(--notme-success-bg)] text-[var(--notme-success-text)]",
        warning: "bg-[var(--notme-warning-bg)] text-[var(--notme-warning-text)]",
        danger: "bg-[var(--notme-danger-bg)] text-[var(--notme-danger-text)]",
        outline:
          "border border-[var(--notme-border)] bg-[var(--notme-bg-elevated)] text-[var(--notme-text-muted)]",
        mono: "bg-[var(--notme-border)]/55 text-[var(--notme-text-secondary)] font-mono text-[11px]",
      },
    },
    defaultVariants: {
      variant: "neutral",
    },
  }
);

export interface NotmeBadgeProps
  extends HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {
  icon?: ReactNode;
}

export function NotmeBadge({ className, variant, icon, children, ...props }: NotmeBadgeProps) {
  return (
    <span className={cn(badgeVariants({ variant }), className)} {...props}>
      {icon && <span className="inline-flex shrink-0">{icon}</span>}
      {children}
    </span>
  );
}
