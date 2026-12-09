"use client";

import * as DialogPrimitive from "@radix-ui/react-dialog";
import * as DropdownPrimitive from "@radix-ui/react-dropdown-menu";
import * as TooltipPrimitive from "@radix-ui/react-tooltip";
import * as ToastPrimitive from "@radix-ui/react-toast";

/**
 * One primitives layer for the whole editor: menus, dialogs, toasts and focus
 * rings come from Radix so escape, focus trapping, arrow keys and screen
 * reader labels stop being hand-made per component.
 */

export const Dialog = DialogPrimitive.Root;
export const DialogTrigger = DialogPrimitive.Trigger;
export const DialogClose = DialogPrimitive.Close;

export function DialogContent({
  children,
  label,
  description,
  className = "",
  overlayClassName = "",
  testId,
  onCloseAutoFocus,
  width = "1040px",
}: {
  children: React.ReactNode;
  label: string;
  description?: string;
  className?: string;
  overlayClassName?: string;
  testId?: string;
  onCloseAutoFocus?: (event: Event) => void;
  width?: string;
}) {
  return (
    <DialogPrimitive.Portal>
      <DialogPrimitive.Overlay className={`fixed inset-0 z-50 bg-black/70 backdrop-blur-sm data-[state=open]:animate-in ${overlayClassName}`} />
      <DialogPrimitive.Content
        data-testid={testId}
        onCloseAutoFocus={onCloseAutoFocus}
        className={`fixed left-1/2 top-1/2 z-50 flex max-h-[calc(100vh-64px)] -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden rounded-xl border border-[color:var(--bg-3)] bg-[var(--bg-2)] shadow-[0_40px_120px_rgba(0,0,0,0.7)] focus:outline-none ${className}`}
        style={{ width: `min(${width}, calc(100vw - 64px))` }}
      >
        <DialogPrimitive.Title className="sr-only">{label}</DialogPrimitive.Title>
        <DialogPrimitive.Description className="sr-only">{description ?? label}</DialogPrimitive.Description>
        {children}
      </DialogPrimitive.Content>
    </DialogPrimitive.Portal>
  );
}

export const Menu = DropdownPrimitive.Root;
export const MenuTrigger = DropdownPrimitive.Trigger;

export function MenuContent({ children, align = "end" }: { children: React.ReactNode; align?: "start" | "center" | "end" }) {
  return (
    <DropdownPrimitive.Portal>
      <DropdownPrimitive.Content
        align={align}
        sideOffset={6}
        className="z-[60] min-w-[190px] rounded-[var(--radius-md)] bg-[var(--bg-raised)] p-1 shadow-[0_24px_60px_rgba(0,0,0,0.6)]"
      >
        {children}
      </DropdownPrimitive.Content>
    </DropdownPrimitive.Portal>
  );
}

export function MenuItem({
  children,
  onSelect,
  danger = false,
}: {
  children: React.ReactNode;
  onSelect?: () => void;
  danger?: boolean;
}) {
  return (
    <DropdownPrimitive.Item
      onSelect={onSelect}
      className={`flex h-[30px] cursor-pointer items-center gap-2 rounded-[var(--radius-sm)] px-2 text-[length:var(--text-sm)] outline-none data-[highlighted]:bg-[var(--bg-4)] ${
        danger ? "text-[var(--danger)] data-[highlighted]:text-[#ffb4b4]" : "text-[color:var(--fg-2)] data-[highlighted]:text-[color:var(--fg-1)]"
      }`}
    >
      {children}
    </DropdownPrimitive.Item>
  );
}

export const MenuSeparator = () => <DropdownPrimitive.Separator className="my-1 h-px bg-[var(--bg-4)]" />;

export function TooltipProvider({ children }: { children: React.ReactNode }) {
  return <TooltipPrimitive.Provider delayDuration={400}>{children}</TooltipPrimitive.Provider>;
}

export function Tooltip({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <TooltipPrimitive.Root>
      <TooltipPrimitive.Trigger asChild>{children}</TooltipPrimitive.Trigger>
      <TooltipPrimitive.Portal>
        <TooltipPrimitive.Content
          sideOffset={6}
          className="z-[70] rounded-[var(--radius-sm)] border border-[color:var(--line-1)] bg-[var(--bg-3)] px-2 py-1 text-[length:var(--text-sm)] text-[color:var(--fg-2)] shadow-[0_10px_30px_rgba(0,0,0,0.5)]"
        >
          {label}
        </TooltipPrimitive.Content>
      </TooltipPrimitive.Portal>
    </TooltipPrimitive.Root>
  );
}

export function Toaster({ message, actionLabel, onAction, onClose }: { message: string | null; actionLabel?: string; onAction?: () => void; onClose: () => void }) {
  return (
    <ToastPrimitive.Provider swipeDirection="down">
      <ToastPrimitive.Root
        open={Boolean(message)}
        onOpenChange={(open) => { if (!open) onClose(); }}
        duration={actionLabel ? 6000 : 2600}
        className="pointer-events-auto flex items-center gap-3 rounded-[var(--radius-md)] border border-[color:var(--line-2)] bg-[var(--bg-3)] px-3.5 py-2 text-[length:var(--text-sm)] text-[color:var(--fg-1)] shadow-[0_18px_50px_rgba(0,0,0,0.6)]"
      >
        <ToastPrimitive.Description>{message}</ToastPrimitive.Description>
        {actionLabel && onAction && (
          <ToastPrimitive.Action asChild altText={actionLabel}>
            <button type="button" onClick={onAction} className="flex-none rounded-[var(--radius-sm)] border border-[color:var(--line-2)] px-2.5 py-1 text-[length:var(--text-xs)] font-medium text-[color:var(--accent)] hover:border-[color:var(--accent)] hover:text-[color:var(--fg-1)]">
              {actionLabel}
            </button>
          </ToastPrimitive.Action>
        )}
      </ToastPrimitive.Root>
      <ToastPrimitive.Viewport className="pointer-events-none fixed bottom-20 left-1/2 z-[70] flex w-max max-w-[92vw] -translate-x-1/2 flex-col gap-2" />
    </ToastPrimitive.Provider>
  );
}
