# Editor interface: design decisions

Written before any component work, so the panel, the rail, the layer tree and the motion end up
one thing instead of four passes. Build to this; change it here first if it is wrong.

## What it should feel like

A quiet, precise instrument. The canvas is the brightest thing on screen and everything else steps
back: dark, tight, fast. No decoration, no cards inside cards, no settings-page sprawl.

## Type scale

| Step | Size | Weight | Use |
| --- | --- | --- | --- |
| micro | 10.5px | 500 | numeric badges, node counts |
| label | 11px | 600, 0.08em tracking, uppercase | panel section headers |
| ui | 12px | 400/500 | every control, row label, tab |
| body | 13px | 400 | dialog body, descriptions |
| title | 15px | 600 | panel title, dialog title |
| display | 20px | 600 | empty states only |

One family for the interface (the system UI stack). Mono only for code, hex values and ids.

## Spacing rhythm

4px base. Only 4, 8, 12, 16, 24 are allowed. Panel padding 12, row gap 8, control height 28,
row height 28, section gap 16, group separator 1px line with 12 above and below.

## Accent

One accent: the teal the editor already uses for selection, `#5EEAD4` (token `--accent`). It means "this is selected, focused, or active" and nothing
else. Buttons are neutral: `#F4F4F7` fill with `#0B0B0D` text for the primary action, a 1px line
for everything secondary. Content colours in the canvas are the user's; the tool never competes.

## Surfaces and elevation

Three steps, no more:

1. canvas `#0B0B0D` (darkest, so the work sits in front)
2. panel `#141416`, separated by 1px `#232329`
3. floating (popover, menu, dialog, toast) `#1B1B1F`, 1px `#2C2C33`, shadow `0 12px 32px rgba(0,0,0,0.5)`

## Radius

6px controls, 8px panels and popovers, 10px dialogs. Nothing pill-shaped except status chips.

## Density

Inspector, not settings page: label column 84px, control fills the rest, rows 28px tall, sections
collapsed by default only when they are not about the current selection. The panel scrolls, the
header does not.

## Motion

Motion for state change, never for decoration. 120ms for hover and focus, 180ms for panels and
popovers, 220ms for selection outlines moving between blocks and for children settling into a
group. Easing `cubic-bezier(0.2, 0, 0, 1)`. No bounce, no stagger, no animation on page load.
Respect `prefers-reduced-motion`: everything becomes an instant state change.

## Components

shadcn/ui structure over the `radix-ui` package already installed, restyled to the tokens above
rather than used at defaults: Select, Slider, Switch, Tooltip, Popover, Dialog, Toast, ScrollArea.
Behaviour (focus trap, typeahead, keyboard, aria) comes from Radix; the skin is ours.
