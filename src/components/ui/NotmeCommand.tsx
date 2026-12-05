import type { ReactNode } from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { Command } from "cmdk";
import { AnimatePresence, motion } from "framer-motion";
import { Search } from "lucide-react";
import { cn } from "@/lib/cn";
import { fadeOverlayVariants, modalVariants } from "@/lib/motion";

export interface NotmeCommandDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  label?: string;
  children: ReactNode;
}

export function NotmeCommandDialog({
  open,
  onOpenChange,
  label = "Command Palette",
  children,
}: NotmeCommandDialogProps) {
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

            <DialogPrimitive.Content
              aria-label={label}
              asChild
            >
              <motion.div
                data-testid="command-palette"
                variants={modalVariants}
                initial="hidden"
                animate="visible"
                exit="exit"
                className="fixed left-1/2 top-[13%] z-[65] w-[min(600px,calc(100vw-32px))] -translate-x-1/2 overflow-hidden rounded-[16px] border border-[var(--notme-border)] bg-[var(--notme-bg-elevated)] p-2 shadow-[var(--notme-shadow-lg)] focus:outline-none"
              >
                <DialogPrimitive.Title className="sr-only">{label}</DialogPrimitive.Title>
                <Command
                  label={label}
                  shouldFilter={true}
                  className="flex flex-col text-sm text-[var(--notme-text-primary)]"
                >
                  {children}
                </Command>
              </motion.div>
            </DialogPrimitive.Content>
          </DialogPrimitive.Portal>
        )}
      </AnimatePresence>
    </DialogPrimitive.Root>
  );
}

export interface NotmeCommandInputProps {
  value: string;
  onValueChange: (val: string) => void;
  placeholder?: string;
}

export function NotmeCommandInput({
  value,
  onValueChange,
  placeholder = "Cari halaman atau jalankan aksi...",
}: NotmeCommandInputProps) {
  return (
    <div className="flex items-center gap-2.5 border-b border-[var(--notme-border)] px-3.5 py-3">
      <Search className="h-[18px] w-[18px] shrink-0 text-[var(--notme-text-muted)]" aria-hidden="true" />
      <Command.Input
        data-testid="command-palette-input"
        value={value}
        onValueChange={onValueChange}
        placeholder={placeholder}
        autoFocus
        className="w-full bg-transparent text-base text-[var(--notme-text-primary)] placeholder:text-[var(--notme-text-muted)] focus:outline-none"
      />
      <kbd className="rounded-[5px] border border-[var(--notme-border)] bg-[var(--notme-bg-app)] px-1.5 py-0.5 text-[11px] text-[var(--notme-text-muted)]">
        Esc
      </kbd>
    </div>
  );
}

export function NotmeCommandList({ children }: { children: ReactNode }) {
  return (
    <Command.List className="max-h-[360px] overflow-y-auto px-1 py-1.5">
      {children}
    </Command.List>
  );
}

export function NotmeCommandEmpty({ children }: { children: ReactNode }) {
  return (
    <Command.Empty className="py-8 text-center text-sm text-[var(--notme-text-muted)]">
      {children}
    </Command.Empty>
  );
}

export function NotmeCommandGroup({
  heading,
  children,
}: {
  heading: string;
  children: ReactNode;
}) {
  return (
    <Command.Group
      heading={heading}
      className="[&_[cmdk-group-heading]]:px-2.5 [&_[cmdk-group-heading]]:pb-1 [&_[cmdk-group-heading]]:pt-2.5 [&_[cmdk-group-heading]]:text-[11px] [&_[cmdk-group-heading]]:font-semibold [&_[cmdk-group-heading]]:tracking-[0.06em] [&_[cmdk-group-heading]]:text-[var(--notme-text-muted)]"
    >
      {children}
    </Command.Group>
  );
}

export interface NotmeCommandItemProps {
  value: string;
  children: ReactNode;
  icon?: ReactNode;
  shortcut?: string;
  onSelect: () => void;
  className?: string;
}

export function NotmeCommandItem({
  value,
  children,
  icon,
  shortcut,
  onSelect,
  className,
}: NotmeCommandItemProps) {
  return (
    <Command.Item
      value={value}
      onSelect={onSelect}
      data-testid="command-palette-item"
      className={cn(
        "flex cursor-pointer select-none items-center gap-2.5 rounded-[8px] px-3 py-2.5 text-[13px] text-[var(--notme-text-primary)] outline-none transition-colors",
        "data-[selected=true]:bg-[var(--notme-accent-soft)] data-[selected=true]:font-medium data-[selected=true]:text-[var(--notme-accent-text)]",
        className
      )}
    >
      {icon && <span className="inline-flex shrink-0">{icon}</span>}
      <span className="flex-1 truncate">{children}</span>
      {shortcut && (
        <kbd className="rounded-[5px] border border-[var(--notme-border)] bg-[var(--notme-bg-app)] px-1.5 py-0.5 text-[11px] font-normal text-[var(--notme-text-muted)]">
          {shortcut}
        </kbd>
      )}
    </Command.Item>
  );
}
