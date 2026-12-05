import type { ReactNode } from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { AnimatePresence, motion } from "framer-motion";
import { X } from "lucide-react";
import { cn } from "@/lib/cn";
import { fadeOverlayVariants, modalVariants } from "@/lib/motion";
import { NotmeButton } from "./NotmeButton";

export interface NotmeModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title?: ReactNode;
  description?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  maxWidthClassName?: string;
  contentClassName?: string;
  hideCloseButton?: boolean;
}

export function NotmeModal({
  open,
  onOpenChange,
  title,
  description,
  children,
  footer,
  maxWidthClassName = "max-w-[560px]",
  contentClassName,
  hideCloseButton = false,
}: NotmeModalProps) {
  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <AnimatePresence>
        {open && (
          <DialogPrimitive.Portal forceMount>
            <DialogPrimitive.Overlay asChild>
              <motion.div
                variants={fadeOverlayVariants}
                initial="hidden"
                animate="visible"
                exit="exit"
                className="fixed inset-0 z-[60] bg-[var(--notme-bg-backdrop)]"
              />
            </DialogPrimitive.Overlay>

            <DialogPrimitive.Content asChild>
              <motion.div
                variants={modalVariants}
                initial="hidden"
                animate="visible"
                exit="exit"
                className={cn(
                  "fixed left-1/2 top-1/2 z-[65] w-[calc(100vw-32px)] -translate-x-1/2 -translate-y-1/2",
                  "rounded-[16px] border border-[var(--notme-border)] bg-[var(--notme-bg-elevated)] p-6 shadow-[var(--notme-shadow-lg)] focus:outline-none",
                  maxWidthClassName,
                  contentClassName
                )}
              >
                {(title || !hideCloseButton) && (
                  <div className="mb-4 flex items-start justify-between gap-4">
                    <div className="min-w-0 flex-1">
                      {title && (
                        <DialogPrimitive.Title className="m-0 text-lg font-semibold tracking-tight text-[var(--notme-text-primary)]">
                          {title}
                        </DialogPrimitive.Title>
                      )}
                      {description && (
                        <DialogPrimitive.Description className="mt-1 text-sm text-[var(--notme-text-muted)]">
                          {description}
                        </DialogPrimitive.Description>
                      )}
                    </div>
                    {!hideCloseButton && (
                      <DialogPrimitive.Close asChild>
                        <NotmeButton variant="ghost" size="icon-sm" aria-label="Tutup">
                          <X className="h-4 w-4" aria-hidden="true" />
                        </NotmeButton>
                      </DialogPrimitive.Close>
                    )}
                  </div>
                )}

                <div>{children}</div>

                {footer && (
                  <div className="mt-6 flex items-center justify-end gap-2.5">{footer}</div>
                )}
              </motion.div>
            </DialogPrimitive.Content>
          </DialogPrimitive.Portal>
        )}
      </AnimatePresence>
    </DialogPrimitive.Root>
  );
}
