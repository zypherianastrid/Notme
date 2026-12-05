import { useId } from "react";
import * as SwitchPrimitive from "@radix-ui/react-switch";
import { cn } from "@/lib/cn";

export interface NotmeSwitchProps {
  id?: string;
  checked?: boolean;
  defaultChecked?: boolean;
  onCheckedChange?: (checked: boolean) => void;
  label?: string;
  description?: string;
  disabled?: boolean;
  className?: string;
  "data-testid"?: string;
}

export function NotmeSwitch({
  id,
  checked,
  defaultChecked,
  onCheckedChange,
  label,
  description,
  disabled = false,
  className,
  "data-testid": testId,
}: NotmeSwitchProps) {
  const generatedId = useId();
  const switchId = id ?? generatedId;

  return (
    <div className={cn("flex items-center justify-between gap-4", className)}>
      {(label || description) && (
        <div className="flex flex-col">
          {label && (
            <label
              htmlFor={switchId}
              className="cursor-pointer select-none text-sm text-[var(--notme-text-primary)]"
            >
              {label}
            </label>
          )}
          {description && (
            <span className="text-xs text-[var(--notme-text-muted)]">{description}</span>
          )}
        </div>
      )}
      <SwitchPrimitive.Root
        id={switchId}
        checked={checked}
        defaultChecked={defaultChecked}
        onCheckedChange={onCheckedChange}
        disabled={disabled}
        data-testid={testId}
        className={cn(
          "relative inline-flex h-[22px] w-[40px] shrink-0 cursor-pointer items-center rounded-full p-[3px] transition-colors duration-150",
          "bg-[var(--notme-border)] data-[state=checked]:bg-[var(--notme-accent)]",
          "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--notme-accent-ring)]",
          "disabled:cursor-not-allowed disabled:opacity-50"
        )}
      >
        <SwitchPrimitive.Thumb
          className="block h-4 w-4 rounded-full bg-white shadow-xs transition-transform duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] data-[state=checked]:translate-x-[18px]"
        />
      </SwitchPrimitive.Root>
    </div>
  );
}
