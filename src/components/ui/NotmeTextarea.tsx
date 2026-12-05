import { forwardRef, useId, type TextareaHTMLAttributes } from "react";
import { cn } from "@/lib/cn";

export interface NotmeTextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  hint?: string;
  error?: string;
  monospace?: boolean;
  containerClassName?: string;
}

export const NotmeTextarea = forwardRef<HTMLTextAreaElement, NotmeTextareaProps>(
  (
    {
      id,
      label,
      hint,
      error,
      monospace = false,
      className,
      containerClassName,
      rows = 4,
      ...props
    },
    ref
  ) => {
    const generatedId = useId();
    const areaId = id ?? generatedId;
    const hintId = `${areaId}-hint`;
    const errorId = `${areaId}-error`;
    const describedBy = error ? errorId : hint ? hintId : undefined;

    return (
      <div className={cn("flex flex-col gap-1.5", containerClassName)}>
        {label && (
          <label
            htmlFor={areaId}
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
        <textarea
          ref={ref}
          id={areaId}
          rows={rows}
          aria-invalid={error ? "true" : undefined}
          aria-describedby={describedBy}
          className={cn(
            "w-full resize-y rounded-[10px] border bg-[var(--notme-bg-elevated)] px-3 py-2.5 text-sm leading-relaxed text-[var(--notme-text-primary)] placeholder:text-[var(--notme-text-muted)] transition-[border-color,box-shadow] duration-150 focus:outline-none disabled:cursor-not-allowed disabled:opacity-50",
            error
              ? "border-[var(--notme-danger-text)] focus:ring-2 focus:ring-[var(--notme-danger-text)]/20"
              : "border-[var(--notme-border)] focus:border-[var(--notme-accent)] focus:ring-2 focus:ring-[var(--notme-accent)]/15",
            monospace && "font-mono text-[13px] bg-[var(--notme-bg-code)] text-[var(--notme-text-code)]",
            className
          )}
          {...props}
        />
        {error && (
          <span id={errorId} className="text-xs text-[var(--notme-danger-text)]">
            {error}
          </span>
        )}
      </div>
    );
  }
);

NotmeTextarea.displayName = "NotmeTextarea";
