import { forwardRef, useId, type InputHTMLAttributes, type ReactNode } from "react";
import { cn } from "@/lib/cn";

export interface NotmeInputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "size"> {
  label?: string;
  hint?: string;
  error?: string;
  leftIcon?: ReactNode;
  rightSlot?: ReactNode;
  inputSize?: "sm" | "md" | "lg";
  containerClassName?: string;
}

const sizeClasses = {
  sm: "h-8 text-xs px-2.5 rounded-[8px]",
  md: "h-10 text-sm px-3 rounded-[10px]",
  lg: "h-11 text-sm px-3.5 rounded-[10px]",
} as const;

export const NotmeInput = forwardRef<HTMLInputElement, NotmeInputProps>(
  (
    {
      id,
      label,
      hint,
      error,
      leftIcon,
      rightSlot,
      inputSize = "md",
      className,
      containerClassName,
      ...props
    },
    ref
  ) => {
    const generatedId = useId();
    const inputId = id ?? generatedId;
    const hintId = `${inputId}-hint`;
    const errorId = `${inputId}-error`;
    const describedBy = error ? errorId : hint ? hintId : undefined;

    return (
      <div className={cn("flex flex-col gap-1.5", containerClassName)}>
        {label && (
          <label
            htmlFor={inputId}
            className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--notme-text-muted)]"
          >
            {label}
          </label>
        )}
        {hint && !error && (
          <span id={hintId} className="text-xs text-[var(--notme-text-muted)]">
            {hint}
          </span>
        )}
        <div
          className={cn(
            "flex items-center gap-2 border bg-[var(--notme-bg-elevated)] transition-[border-color,box-shadow] duration-150",
            error
              ? "border-[var(--notme-danger-text)] focus-within:ring-2 focus-within:ring-[var(--notme-danger-text)]/20"
              : "border-[var(--notme-border)] focus-within:border-[var(--notme-accent)] focus-within:ring-2 focus-within:ring-[var(--notme-accent)]/15",
            sizeClasses[inputSize],
            className
          )}
        >
          {leftIcon && (
            <span className="inline-flex shrink-0 text-[var(--notme-text-muted)]" aria-hidden="true">
              {leftIcon}
            </span>
          )}
          <input
            ref={ref}
            id={inputId}
            aria-invalid={error ? "true" : undefined}
            aria-describedby={describedBy}
            className="h-full w-full min-w-0 bg-transparent text-[var(--notme-text-primary)] placeholder:text-[var(--notme-text-muted)] focus:outline-none disabled:cursor-not-allowed disabled:opacity-50"
            {...props}
          />
          {rightSlot && <span className="inline-flex shrink-0 items-center">{rightSlot}</span>}
        </div>
        {error && (
          <span id={errorId} className="text-xs text-[var(--notme-danger-text)]">
            {error}
          </span>
        )}
      </div>
    );
  }
);

NotmeInput.displayName = "NotmeInput";
