import { forwardRef, type ReactNode } from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { motion, type HTMLMotionProps } from "framer-motion";
import { Loader2 } from "lucide-react";
import { cn } from "@/lib/cn";
import { NOTME_TRANSITIONS } from "@/lib/motion";

const buttonVariants = cva(
  [
    "inline-flex items-center justify-center gap-2 whitespace-nowrap select-none",
    "font-medium transition-colors cursor-pointer",
    "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--notme-accent-ring)]",
    "disabled:pointer-events-none disabled:opacity-50",
  ].join(" "),
  {
    variants: {
      variant: {
        primary:
          "bg-[var(--notme-accent)] text-[var(--notme-accent-foreground)] hover:bg-[var(--notme-accent-hover)] shadow-[var(--notme-shadow-sm)]",
        secondary:
          "bg-[var(--notme-bg-elevated)] text-[var(--notme-text-primary)] border border-[var(--notme-border)] hover:bg-[var(--notme-bg-subtle)]",
        subtle:
          "bg-[var(--notme-accent-soft)] text-[var(--notme-accent-text)] hover:brightness-95",
        ghost:
          "bg-transparent text-[var(--notme-text-secondary)] hover:bg-[var(--notme-border)]/45 hover:text-[var(--notme-text-primary)]",
        danger:
          "bg-[var(--notme-danger-bg)] text-[var(--notme-danger-text)] border border-[var(--notme-danger-text)]/20 hover:brightness-95",
      },
      size: {
        sm: "h-7 px-2.5 text-xs rounded-[7px]",
        md: "h-8 px-3.5 text-[13px] rounded-[8px]",
        lg: "h-10 px-4 text-sm rounded-[10px]",
        icon: "h-8 w-8 p-0 rounded-[8px]",
        "icon-sm": "h-7 w-7 p-0 rounded-[7px]",
      },
    },
    defaultVariants: {
      variant: "secondary",
      size: "md",
    },
  }
);

export interface NotmeButtonProps
  extends Omit<HTMLMotionProps<"button">, "children">,
    VariantProps<typeof buttonVariants> {
  children?: ReactNode;
  loading?: boolean;
  leftIcon?: ReactNode;
  rightIcon?: ReactNode;
  shortcut?: string;
}

export const NotmeButton = forwardRef<HTMLButtonElement, NotmeButtonProps>(
  (
    {
      className,
      variant,
      size,
      loading = false,
      disabled,
      leftIcon,
      rightIcon,
      shortcut,
      children,
      type = "button",
      ...props
    },
    ref
  ) => {
    const isDisabled = Boolean(disabled || loading);

    return (
      <motion.button
        ref={ref}
        type={type}
        disabled={isDisabled}
        transition={NOTME_TRANSITIONS.fast}
        className={cn(buttonVariants({ variant, size }), className)}
        {...props}
      >
        {loading ? (
          <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" aria-hidden="true" />
        ) : (
          leftIcon && <span className="inline-flex shrink-0">{leftIcon}</span>
        )}
        {children}
        {rightIcon && <span className="inline-flex shrink-0">{rightIcon}</span>}
        {shortcut && (
          <kbd className="ml-auto inline-flex items-center rounded-[5px] border border-[var(--notme-border)] bg-[var(--notme-bg-app)] px-1.5 py-0.5 text-[10px] leading-none font-normal text-[var(--notme-text-muted)]">
            {shortcut}
          </kbd>
        )}
      </motion.button>
    );
  }
);

NotmeButton.displayName = "NotmeButton";
