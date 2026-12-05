import type { ReactNode } from "react";
import * as PopoverPrimitive from "@radix-ui/react-popover";
import { motion } from "framer-motion";
import { cn } from "@/lib/cn";
import { popoverVariants } from "@/lib/motion";

export interface NotmePopoverProps {
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  trigger: ReactNode;
  children: ReactNode;
  align?: "start" | "center" | "end";
  side?: "top" | "right" | "bottom" | "left";
  sideOffset?: number;
  className?: string;
  contentTestId?: string;
}

export function NotmePopover({
  open,
  onOpenChange,
  trigger,
  children,
  align = "start",
  side = "bottom",
  sideOffset = 6,
  className,
  contentTestId,
}: NotmePopoverProps) {
  return (
    <PopoverPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <PopoverPrimitive.Trigger asChild>{trigger}</PopoverPrimitive.Trigger>
      <PopoverPrimitive.Portal>
        <PopoverPrimitive.Content
          align={align}
          side={side}
          sideOffset={sideOffset}
          data-testid={contentTestId}
          asChild
        >
          <motion.div
            variants={popoverVariants}
            initial="hidden"
            animate="visible"
            exit="exit"
            className={cn(
              "z-[80] w-72 rounded-[12px] border border-[var(--notme-border)] bg-[var(--notme-bg-elevated)] p-3 text-sm text-[var(--notme-text-primary)] shadow-[var(--notme-shadow-md)] focus:outline-none",
              className
            )}
          >
            {children}
          </motion.div>
        </PopoverPrimitive.Content>
      </PopoverPrimitive.Portal>
    </PopoverPrimitive.Root>
  );
}
