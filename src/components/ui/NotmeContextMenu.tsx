import type { ReactNode } from "react";
import * as ContextMenuPrimitive from "@radix-ui/react-context-menu";
import { motion } from "framer-motion";
import { cn } from "@/lib/cn";
import { popoverVariants } from "@/lib/motion";

export interface NotmeContextMenuProps {
  children: ReactNode;
  menu: ReactNode;
  className?: string;
}

export function NotmeContextMenu({ children, menu, className }: NotmeContextMenuProps) {
  return (
    <ContextMenuPrimitive.Root>
      <ContextMenuPrimitive.Trigger asChild>{children}</ContextMenuPrimitive.Trigger>
      <ContextMenuPrimitive.Portal>
        <ContextMenuPrimitive.Content asChild>
          <motion.div
            variants={popoverVariants}
            initial="hidden"
            animate="visible"
            exit="exit"
            className={cn(
              "z-[80] min-w-[200px] rounded-[12px] border border-[var(--notme-border)] bg-[var(--notme-bg-elevated)] p-1.5 shadow-[var(--notme-shadow-md)] focus:outline-none",
              className
            )}
          >
            {menu}
          </motion.div>
        </ContextMenuPrimitive.Content>
      </ContextMenuPrimitive.Portal>
    </ContextMenuPrimitive.Root>
  );
}

export interface NotmeContextMenuItemProps {
  children: ReactNode;
  icon?: ReactNode;
  shortcut?: string;
  danger?: boolean;
  disabled?: boolean;
  onSelect?: () => void;
}

export function NotmeContextMenuItem({
  children,
  icon,
  shortcut,
  danger = false,
  disabled = false,
  onSelect,
}: NotmeContextMenuItemProps) {
  return (
    <ContextMenuPrimitive.Item
      disabled={disabled}
      onSelect={onSelect}
      className={cn(
        "flex cursor-pointer select-none items-center gap-2.5 rounded-[8px] px-2.5 py-1.5 text-[13px] outline-none transition-colors",
        danger
          ? "text-[var(--notme-danger-text)] data-[highlighted]:bg-[var(--notme-danger-bg)]"
          : "text-[var(--notme-text-primary)] data-[highlighted]:bg-[var(--notme-accent-soft)] data-[highlighted]:text-[var(--notme-accent-text)]",
        "data-[disabled]:pointer-events-none data-[disabled]:opacity-45"
      )}
    >
      {icon && <span className="inline-flex shrink-0">{icon}</span>}
      <span className="flex-1 truncate">{children}</span>
      {shortcut && (
        <kbd className="text-[11px] text-[var(--notme-text-muted)]">{shortcut}</kbd>
      )}
    </ContextMenuPrimitive.Item>
  );
}

export function NotmeContextMenuSeparator() {
  return <ContextMenuPrimitive.Separator className="my-1 h-px bg-[var(--notme-border)]" />;
}
