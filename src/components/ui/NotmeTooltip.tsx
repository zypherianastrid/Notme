import type { ReactNode } from "react";
import * as TooltipPrimitive from "@radix-ui/react-tooltip";
import { motion } from "framer-motion";
import { popoverVariants } from "@/lib/motion";

export function NotmeTooltipProvider({ children }: { children: ReactNode }) {
  return <TooltipPrimitive.Provider delayDuration={250}>{children}</TooltipPrimitive.Provider>;
}

export interface NotmeTooltipProps {
  content: ReactNode;
  shortcut?: string;
  children: ReactNode;
  side?: "top" | "right" | "bottom" | "left";
}

export function NotmeTooltip({
  content,
  shortcut,
  children,
  side = "bottom",
}: NotmeTooltipProps) {
  return (
    <TooltipPrimitive.Root>
      <TooltipPrimitive.Trigger asChild>{children}</TooltipPrimitive.Trigger>
      <TooltipPrimitive.Portal>
        <TooltipPrimitive.Content side={side} sideOffset={6} asChild>
          <motion.div
            variants={popoverVariants}
            initial="hidden"
            animate="visible"
            className="z-[90] inline-flex items-center gap-2 rounded-[8px] border border-[var(--notme-border)] bg-[var(--notme-bg-code)] px-2.5 py-1.5 text-xs font-medium text-[var(--notme-text-code)] shadow-[var(--notme-shadow-sm)]"
          >
            <span>{content}</span>
            {shortcut && (
              <kbd className="rounded bg-white/10 px-1 py-0.5 text-[10px] text-[var(--notme-text-code-muted)]">
                {shortcut}
              </kbd>
            )}
          </motion.div>
        </TooltipPrimitive.Content>
      </TooltipPrimitive.Portal>
    </TooltipPrimitive.Root>
  );
}
