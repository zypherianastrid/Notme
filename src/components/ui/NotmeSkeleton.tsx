import { cn } from "@/lib/cn";

export interface NotmeSkeletonProps {
  className?: string;
  variant?: "line" | "card" | "circle";
}

export function NotmeSkeleton({ className, variant = "line" }: NotmeSkeletonProps) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        "animate-pulse bg-[var(--notme-border)]/70",
        variant === "line" && "h-4 w-full rounded-[6px]",
        variant === "card" && "h-24 w-full rounded-[12px] border border-[var(--notme-border)]",
        variant === "circle" && "h-8 w-8 rounded-full",
        className
      )}
    />
  );
}
