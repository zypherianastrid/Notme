import { useId } from "react";
import * as CheckboxPrimitive from "@radix-ui/react-checkbox";
import { motion } from "framer-motion";
import { Check } from "lucide-react";
import { cn } from "@/lib/cn";
import { NOTME_TRANSITIONS } from "@/lib/motion";

export interface NotmeCheckboxProps {
  id?: string;
  checked?: boolean | "indeterminate";
  defaultChecked?: boolean;
  onCheckedChange?: (checked: boolean | "indeterminate") => void;
  label?: string;
  disabled?: boolean;
  className?: string;
  "data-testid"?: string;
}

export function NotmeCheckbox({
  id,
  checked,
  defaultChecked,
  onCheckedChange,
  label,
  disabled = false,
  className,
  "data-testid": testId,
}: NotmeCheckboxProps) {
  const generatedId = useId();
  const checkboxId = id ?? generatedId;

  return (
    <div className={cn("inline-flex items-center gap-2.5", className)}>
      <CheckboxPrimitive.Root
        id={checkboxId}
        checked={checked}
        defaultChecked={defaultChecked}
        onCheckedChange={onCheckedChange}
        disabled={disabled}
        data-testid={testId}
        className={cn(
          "peer flex h-[18px] w-[18px] shrink-0 cursor-pointer items-center justify-center rounded-[6px] border-[1.5px] transition-colors duration-150",
          "border-[var(--notme-border-strong)] bg-[var(--notme-bg-elevated)]",
          "data-[state=checked]:border-[var(--notme-accent)] data-[state=checked]:bg-[var(--notme-accent)] data-[state=checked]:text-[var(--notme-accent-foreground)]",
          "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--notme-accent-ring)]",
          "disabled:cursor-not-allowed disabled:opacity-50"
        )}
      >
        <CheckboxPrimitive.Indicator asChild>
          <motion.span
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={NOTME_TRANSITIONS.fast}
            className="flex items-center justify-center"
          >
            <Check className="h-3 w-3 stroke-[3]" aria-hidden="true" />
          </motion.span>
        </CheckboxPrimitive.Indicator>
      </CheckboxPrimitive.Root>
      {label && (
        <label
          htmlFor={checkboxId}
          className="cursor-pointer select-none text-sm text-[var(--notme-text-primary)] peer-disabled:cursor-not-allowed peer-disabled:opacity-50"
        >
          {label}
        </label>
      )}
    </div>
  );
}
