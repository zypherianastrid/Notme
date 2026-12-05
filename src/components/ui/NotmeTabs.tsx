import { useId, type ReactNode } from "react";
import * as TabsPrimitive from "@radix-ui/react-tabs";
import { motion } from "framer-motion";
import { cn } from "@/lib/cn";
import { NOTME_TRANSITIONS } from "@/lib/motion";

export interface NotmeTabItem {
  value: string;
  label: ReactNode;
  icon?: ReactNode;
  content: ReactNode;
  disabled?: boolean;
}

export interface NotmeTabsProps {
  items: NotmeTabItem[];
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  className?: string;
  listClassName?: string;
}

export function NotmeTabs({
  items,
  value,
  defaultValue,
  onValueChange,
  className,
  listClassName,
}: NotmeTabsProps) {
  const layoutGroupId = useId();
  const activeVal = value ?? defaultValue ?? items[0]?.value;

  return (
    <TabsPrimitive.Root
      value={value}
      defaultValue={defaultValue ?? items[0]?.value}
      onValueChange={onValueChange}
      className={cn("flex flex-col gap-3", className)}
    >
      <TabsPrimitive.List
        className={cn(
          "inline-flex w-fit items-center gap-1 rounded-[10px] border border-[var(--notme-border)] bg-[var(--notme-bg-sidebar)] p-1",
          listClassName
        )}
      >
        {items.map((item) => {
          const isActive = item.value === activeVal;
          return (
            <TabsPrimitive.Trigger
              key={item.value}
              value={item.value}
              disabled={item.disabled}
              className={cn(
                "relative inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-[7px] px-3 text-[13px] font-medium transition-colors select-none",
                "focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--notme-accent-ring)]",
                "disabled:pointer-events-none disabled:opacity-45",
                isActive
                  ? "text-[var(--notme-accent-text)]"
                  : "text-[var(--notme-text-muted)] hover:text-[var(--notme-text-primary)]"
              )}
            >
              {isActive && (
                <motion.span
                  layoutId={`notme-tab-pill-${layoutGroupId}`}
                  transition={NOTME_TRANSITIONS.fast}
                  className="absolute inset-0 rounded-[7px] bg-[var(--notme-accent-soft)]"
                />
              )}
              <span className="relative z-10 inline-flex items-center gap-1.5">
                {item.icon}
                {item.label}
              </span>
            </TabsPrimitive.Trigger>
          );
        })}
      </TabsPrimitive.List>

      {items.map((item) => (
        <TabsPrimitive.Content
          key={item.value}
          value={item.value}
          className="focus:outline-none"
        >
          {item.content}
        </TabsPrimitive.Content>
      ))}
    </TabsPrimitive.Root>
  );
}
