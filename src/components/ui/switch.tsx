"use client";

import * as React from "react";
import { Switch as SwitchPrimitive } from "radix-ui";

/** shadcn/ui Switch over Radix, restyled to the editor's tokens. */
export function Switch({ className = "", ...props }: React.ComponentProps<typeof SwitchPrimitive.Root>) {
  return (
    <SwitchPrimitive.Root
      className={`peer inline-flex h-[16px] w-[28px] flex-none cursor-pointer items-center rounded-full border border-transparent transition-colors duration-[var(--motion-dropdown)] outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--accent)]/50 data-[state=checked]:bg-[color:var(--text-primary)] data-[state=unchecked]:bg-[#33333B] ${className}`}
      {...props}
    >
      <SwitchPrimitive.Thumb className="pointer-events-none block h-[12px] w-[12px] rounded-full bg-white shadow transition-transform duration-[var(--motion-dropdown)] data-[state=checked]:translate-x-[13px] data-[state=unchecked]:translate-x-[2px]" />
    </SwitchPrimitive.Root>
  );
}
