"use client";

import * as React from "react";
import { Slider as SliderPrimitive } from "radix-ui";

/** shadcn/ui Slider over Radix, restyled to the editor's tokens. */
export function Slider({ className = "", ...props }: React.ComponentProps<typeof SliderPrimitive.Root>) {
  return (
    <SliderPrimitive.Root className={`relative flex h-[28px] w-full touch-none select-none items-center ${className}`} {...props}>
      <SliderPrimitive.Track className="relative h-[3px] w-full grow overflow-hidden rounded-full bg-[#2C2C33]">
        <SliderPrimitive.Range className="absolute h-full bg-[color:var(--accent)]" />
      </SliderPrimitive.Track>
      <SliderPrimitive.Thumb className="block h-[11px] w-[11px] rounded-full border border-[#0B0B0D] bg-white outline-none transition-transform duration-[120ms] hover:scale-110 focus-visible:ring-2 focus-visible:ring-[color:var(--accent)]/50" />
    </SliderPrimitive.Root>
  );
}
