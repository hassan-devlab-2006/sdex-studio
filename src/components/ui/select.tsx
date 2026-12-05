"use client";

import * as React from "react";
import { Select as SelectPrimitive } from "radix-ui";
import { Check, ChevronDown } from "lucide-react";

/** shadcn/ui Select over Radix, restyled to the editor's tokens (see docs/design-system.md). */
export const Select = SelectPrimitive.Root;
export const SelectGroup = SelectPrimitive.Group;
export const SelectValue = SelectPrimitive.Value;

export function SelectTrigger({ className = "", children, ...props }: React.ComponentProps<typeof SelectPrimitive.Trigger>) {
  return (
    <SelectPrimitive.Trigger
      className={`group flex h-[28px] w-full items-center justify-between gap-1.5 rounded-[6px] bg-[var(--bg-raised)] px-2 text-[length:var(--text-sm)] text-[color:var(--fg-1)] outline-none transition-colors duration-[var(--motion-dropdown)] hover:border-[color:var(--line-3)] focus-visible:border-[color:var(--accent)] focus-visible:ring-1 focus-visible:ring-[color:var(--accent)]/40 data-[state=open]:border-[color:var(--accent)] ${className}`}
      {...props}
    >
      {children}
      <SelectPrimitive.Icon asChild>
        <ChevronDown className="h-3 w-3 flex-none text-[color:var(--fg-3)] transition-transform duration-[var(--motion-dropdown)] group-data-[state=open]:rotate-180" />
      </SelectPrimitive.Icon>
    </SelectPrimitive.Trigger>
  );
}

export function SelectContent({ className = "", children, ...props }: React.ComponentProps<typeof SelectPrimitive.Content>) {
  return (
    <SelectPrimitive.Portal>
      <SelectPrimitive.Content
        position="popper"
        sideOffset={4}
        className={`z-[120] max-h-[260px] min-w-[var(--radix-select-trigger-width)] overflow-hidden rounded-[8px] border border-[var(--bg-raised)] bg-[var(--bg-panel)] p-1 shadow-[0_12px_32px_rgba(0,0,0,0.5)] data-[state=open]:animate-in ${className}`}
        {...props}
      >
        <SelectPrimitive.Viewport className="max-h-[240px] overflow-y-auto">{children}</SelectPrimitive.Viewport>
      </SelectPrimitive.Content>
    </SelectPrimitive.Portal>
  );
}

export function SelectItem({ className = "", children, ...props }: React.ComponentProps<typeof SelectPrimitive.Item>) {
  return (
    <SelectPrimitive.Item
      className={`relative flex h-[26px] cursor-default select-none items-center rounded-[4px] pl-2 pr-6 text-[length:var(--text-sm)] text-[color:var(--fg-2)] outline-none data-[highlighted]:bg-[#26262C] data-[highlighted]:text-[color:var(--fg-1)] data-[state=checked]:text-[color:var(--fg-1)] ${className}`}
      {...props}
    >
      <SelectPrimitive.ItemText>{children}</SelectPrimitive.ItemText>
      <SelectPrimitive.ItemIndicator className="absolute right-1.5 flex items-center">
        <Check className="h-3 w-3 text-[color:var(--accent)]" />
      </SelectPrimitive.ItemIndicator>
    </SelectPrimitive.Item>
  );
}
