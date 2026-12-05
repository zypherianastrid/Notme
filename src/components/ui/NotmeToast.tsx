import { AlertTriangle, CheckCircle2, Info, XCircle } from "lucide-react";
import { Toaster, toast } from "sonner";
import { NotmeButton } from "./NotmeButton";

export type NotmeToastTone = "success" | "info" | "warning" | "error";

export interface NotmeToastOptions {
  title: string;
  description?: string;
  actionLabel?: string;
  onAction?: () => void;
  duration?: number;
}

const toneStyles: Record<
  NotmeToastTone,
  { bg: string; color: string; Icon: typeof CheckCircle2 }
> = {
  success: {
    bg: "var(--notme-success-bg)",
    color: "var(--notme-success-text)",
    Icon: CheckCircle2,
  },
  info: {
    bg: "var(--notme-accent-soft)",
    color: "var(--notme-accent-text)",
    Icon: Info,
  },
  warning: {
    bg: "var(--notme-warning-bg)",
    color: "var(--notme-warning-text)",
    Icon: AlertTriangle,
  },
  error: {
    bg: "var(--notme-danger-bg)",
    color: "var(--notme-danger-text)",
    Icon: XCircle,
  },
};

function renderCustomToast(tone: NotmeToastTone, opts: NotmeToastOptions) {
  const { bg, color, Icon } = toneStyles[tone];
  return toast.custom(
    (toastId) => (
      <div
        role="status"
        className="flex w-[360px] items-center gap-3 rounded-[12px] border border-[var(--notme-border)] bg-[var(--notme-bg-elevated)] px-3.5 py-3 shadow-[var(--notme-shadow-md)]"
      >
        <span
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px]"
          style={{ backgroundColor: bg, color }}
        >
          <Icon className="h-4 w-4" aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="truncate text-sm font-medium text-[var(--notme-text-primary)]">
            {opts.title}
          </div>
          {opts.description && (
            <div className="truncate text-xs text-[var(--notme-text-muted)]">
              {opts.description}
            </div>
          )}
        </div>
        {opts.actionLabel && (
          <NotmeButton
            variant="ghost"
            size="sm"
            className="text-[var(--notme-accent-text)]"
            onClick={() => {
              opts.onAction?.();
              toast.dismiss(toastId);
            }}
          >
            {opts.actionLabel}
          </NotmeButton>
        )}
      </div>
    ),
    { duration: opts.duration ?? 3500 }
  );
}

export const notmeToast = {
  success: (opts: NotmeToastOptions) => renderCustomToast("success", opts),
  info: (opts: NotmeToastOptions) => renderCustomToast("info", opts),
  warning: (opts: NotmeToastOptions) => renderCustomToast("warning", opts),
  error: (opts: NotmeToastOptions) => renderCustomToast("error", opts),
};

export function NotmeToaster() {
  return <Toaster position="bottom-right" visibleToasts={2} gap={8} style={{ zIndex: 75 }} />;
}
