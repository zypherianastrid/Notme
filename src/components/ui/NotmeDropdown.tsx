import type { ReactNode } from "react";
import * as DropdownPrimitive from "@radix-ui/react-dropdown-menu";
import { motion } from "framer-motion";
import { cn } from "@/lib/cn";
import { popoverVariants } from "@/lib/motion";

export interface NotmeDropdownProps {
  trigger: ReactNode;
  children: ReactNode;
  align?: "start" | "center" | "end";
  sideOffset?: number;
  className?: string;
}

export function NotmeDropdown({
  trigger,
  children,
  align = "start",
  sideOffset = 6,
  className,
}: NotmeDropdownProps) {
  return (
    <DropdownPrimitive.Root>
      <DropdownPrimitive.Trigger asChild>{trigger}</DropdownPrimitive.Trigger>
      <DropdownPrimitive.Portal>
        <DropdownPrimitive.Content align={align} sideOffset={sideOffset} asChild>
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
            {children}
          </motion.div>
        </DropdownPrimitive.Content>
      </DropdownPrimitive.Portal>
    </DropdownPrimitive.Root>
  );
}

export interface NotmeDropdownItemProps {
  children: ReactNode;
  icon?: ReactNode;
  shortcut?: string;
  danger?: boolean;
  disabled?: boolean;
  onSelect?: () => void;
  className?: string;
}

export function NotmeDropdownItem({
  children,
  icon,
  shortcut,
  danger = false,
  disabled = false,
  onSelect,
  className,
}: NotmeDropdownItemProps) {
  return (
    <DropdownPrimitive.Item
      disabled={disabled}
      onSelect={onSelect}
      className={cn(
        "flex cursor-pointer select-none items-center gap-2.5 rounded-[8px] px-2.5 py-1.5 text-[13px] outline-none transition-colors",
        danger
          ? "text-[var(--notme-danger-text)] data-[highlighted]:bg-[var(--notme-danger-bg)]"
          : "text-[var(--notme-text-primary)] data-[highlighted]:bg-[var(--notme-accent-soft)] data-[highlighted]:text-[var(--notme-accent-text)]",
        "data-[disabled]:pointer-events-none data-[disabled]:opacity-45",
        className
      )}
    >
      {icon && <span className="inline-flex shrink-0">{icon}</span>}
      <span className="flex-1 truncate">{children}</span>
      {shortcut && (
        <kbd className="text-[11px] text-[var(--notme-text-muted)]">{shortcut}</kbd>
      )}
    </DropdownPrimitive.Item>
  );
}

export function NotmeDropdownLabel({ children }: { children: ReactNode }) {
  return (
    <DropdownPrimitive.Label className="px-2.5 py-1 text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--notme-text-muted)]">
      {children}
    </DropdownPrimitive.Label>
  );
}

export function NotmeDropdownSeparator() {
  return <DropdownPrimitive.Separator className="my-1 h-px bg-[var(--notme-border)]" />;
}
