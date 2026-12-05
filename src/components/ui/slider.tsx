"use client";

import * as React from "react";
import { Slider as SliderPrimitive } from "radix-ui";

/** shadcn/ui Slider over Radix, restyled to the editor's tokens. */
export function Slider({ className = "", ...props }: React.ComponentProps<typeof SliderPrimitive.Root>) {
  return (
    <SliderPrimitive.Root className={`relative flex h-[28px] w-full touch-none select-none items-center ${className}`} {...props}>
      <SliderPrimitive.Track className="relative h-[3px] w-full grow overflow-hidden rounded-full bg-[var(--bg-raised)]">
        <SliderPrimitive.Range className="absolute h-full bg-[color:var(--text-primary)]" />
      </SliderPrimitive.Track>
      <SliderPrimitive.Thumb className="block h-[11px] w-[11px] rounded-full border border-[var(--bg-canvas)] bg-white outline-none transition-transform duration-[var(--motion-dropdown)] hover:scale-110 focus-visible:ring-2 focus-visible:ring-[color:var(--accent)]/50" />
    </SliderPrimitive.Root>
  );
}
