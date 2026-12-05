import type { ReactNode } from "react";
import * as AccordionPrimitive from "@radix-ui/react-accordion";
import { ChevronRight } from "lucide-react";
import { cn } from "@/lib/cn";

export interface NotmeAccordionItem {
  value: string;
  trigger: ReactNode;
  content: ReactNode;
}

export interface NotmeAccordionProps {
  items: NotmeAccordionItem[];
  defaultValue?: string[];
  className?: string;
}

export function NotmeAccordion({ items, defaultValue, className }: NotmeAccordionProps) {
  return (
    <AccordionPrimitive.Root
      type="multiple"
      defaultValue={defaultValue}
      className={cn("flex flex-col divide-y divide-[var(--notme-border)]", className)}
    >
      {items.map((item) => (
        <AccordionPrimitive.Item key={item.value} value={item.value} className="py-1">
          <AccordionPrimitive.Header className="m-0">
            <AccordionPrimitive.Trigger
              className={cn(
                "group flex w-full cursor-pointer items-center gap-2 rounded-[8px] px-2 py-1.5 text-left text-sm font-medium text-[var(--notme-text-primary)] transition-colors hover:bg-[var(--notme-bg-subtle)]",
                "focus-visible:outline-2 focus-visible:outline-[var(--notme-accent-ring)]"
              )}
            >
              <ChevronRight
                className="h-4 w-4 shrink-0 text-[var(--notme-text-muted)] transition-transform duration-150 group-data-[state=open]:rotate-90"
                aria-hidden="true"
              />
              <span className="flex-1">{item.trigger}</span>
            </AccordionPrimitive.Trigger>
          </AccordionPrimitive.Header>
          <AccordionPrimitive.Content className="overflow-hidden pl-8 pr-2 pt-1 pb-2 text-sm text-[var(--notme-text-secondary)]">
            {item.content}
          </AccordionPrimitive.Content>
        </AccordionPrimitive.Item>
      ))}
    </AccordionPrimitive.Root>
  );
}
