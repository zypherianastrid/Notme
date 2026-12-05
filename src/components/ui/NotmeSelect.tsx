import { useId } from "react";
import * as SelectPrimitive from "@radix-ui/react-select";
import { motion } from "framer-motion";
import { Check, ChevronDown } from "lucide-react";
import { cn } from "@/lib/cn";
import { popoverVariants } from "@/lib/motion";

export interface NotmeSelectOption {
  value: string;
  label: string;
  disabled?: boolean;
}

export interface NotmeSelectProps {
  id?: string;
  label?: string;
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  placeholder?: string;
  options: NotmeSelectOption[];
  disabled?: boolean;
  className?: string;
  triggerTestId?: string;
}

export function NotmeSelect({
  id,
  label,
  value,
  defaultValue,
  onValueChange,
  placeholder = "Pilih...",
  options,
  disabled = false,
  className,
  triggerTestId,
}: NotmeSelectProps) {
  const generatedId = useId();
  const selectId = id ?? generatedId;

  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      {label && (
        <label
          htmlFor={selectId}
          className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--notme-text-muted)]"
        >
          {label}
        </label>
      )}
      <SelectPrimitive.Root
        value={value}
        defaultValue={defaultValue}
        onValueChange={onValueChange}
        disabled={disabled}
      >
        <SelectPrimitive.Trigger
          id={selectId}
          data-testid={triggerTestId}
          className={cn(
            "inline-flex h-10 w-full cursor-pointer items-center justify-between gap-2 rounded-[10px] border border-[var(--notme-border)] bg-[var(--notme-bg-elevated)] px-3 text-sm text-[var(--notme-text-primary)] transition-colors duration-150",
            "hover:border-[var(--notme-border-strong)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--notme-accent-ring)]",
            "data-[placeholder]:text-[var(--notme-text-muted)] disabled:cursor-not-allowed disabled:opacity-50"
          )}
        >
          <SelectPrimitive.Value placeholder={placeholder} />
          <SelectPrimitive.Icon className="text-[var(--notme-text-muted)]">
            <ChevronDown className="h-4 w-4" aria-hidden="true" />
          </SelectPrimitive.Icon>
        </SelectPrimitive.Trigger>

        <SelectPrimitive.Portal>
          <SelectPrimitive.Content position="popper" sideOffset={6} asChild>
            <motion.div
              variants={popoverVariants}
              initial="hidden"
              animate="visible"
              exit="exit"
              className="z-[80] min-w-[var(--radix-select-trigger-width)] overflow-hidden rounded-[12px] border border-[var(--notme-border)] bg-[var(--notme-bg-elevated)] p-1.5 shadow-[var(--notme-shadow-md)]"
            >
              <SelectPrimitive.Viewport>
                {options.map((opt) => (
                  <SelectPrimitive.Item
                    key={opt.value}
                    value={opt.value}
                    disabled={opt.disabled}
                    className={cn(
                      "relative flex cursor-pointer select-none items-center justify-between rounded-[8px] px-2.5 py-2 text-[13px] text-[var(--notme-text-primary)] outline-none transition-colors",
                      "data-[highlighted]:bg-[var(--notme-accent-soft)] data-[highlighted]:text-[var(--notme-accent-text)]",
                      "data-[disabled]:pointer-events-none data-[disabled]:opacity-45"
                    )}
                  >
                    <SelectPrimitive.ItemText>{opt.label}</SelectPrimitive.ItemText>
                    <SelectPrimitive.ItemIndicator className="ml-2 text-[var(--notme-accent)]">
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                    </SelectPrimitive.ItemIndicator>
                  </SelectPrimitive.Item>
                ))}
              </SelectPrimitive.Viewport>
            </motion.div>
          </SelectPrimitive.Content>
        </SelectPrimitive.Portal>
      </SelectPrimitive.Root>
    </div>
  );
}
