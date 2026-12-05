import type { GeneratedFile } from "./react";

/** Key slots for the one step left after export: paste a real payment or API key. */
export const INTEGRATION_FILES: GeneratedFile[] = [
  { path: ".env.example", language: "md", content: "# Copy to .env.local and fill in. Nothing works against a provider until its key is set.\nPAYMENT_PROVIDER=stripe\nPAYMENT_SECRET_KEY=\nPAYMENT_WEBHOOK_SECRET=\nPAYMENT_SUCCESS_URL=http://localhost:3000/?paid=1\nPAYMENT_CANCEL_URL=http://localhost:3000/\nAI_API_KEY=\n" },
  { path: "lib/payments.ts", language: "ts", content: `// The single payment key slot. Set PAYMENT_SECRET_KEY in .env.local and call createCheckout from a pricing button.
// Stripe Checkout is wired below; swap the fetch for another provider in this one file.
export type CheckoutInput = { name: string; amountCents: number; currency?: string; quantity?: number };

// Prices live here, on the server. Never take the amount from the browser: a client that posts
// {"amountCents": 50} for a $19 plan pays 50 cents. Change prices in this map only.
export const PLANS = {
  starter: { name: "Starter", amountCents: 900 },
  pro: { name: "Pro", amountCents: 1900 },
  team: { name: "Team", amountCents: 4900 },
} as const;
export type PlanId = keyof typeof PLANS;

export function paymentsReady(): boolean {
  return Boolean(process.env.PAYMENT_SECRET_KEY);
}

export async function createCheckout(input: CheckoutInput): Promise<{ url: string }> {
  const key = process.env.PAYMENT_SECRET_KEY;
  if (!key) throw new Error("Set PAYMENT_SECRET_KEY in .env.local to take payments.");
  const body = new URLSearchParams({
    mode: "payment",
    success_url: process.env.PAYMENT_SUCCESS_URL || "http://localhost:3000/?paid=1",
    cancel_url: process.env.PAYMENT_CANCEL_URL || "http://localhost:3000/",
    "line_items[0][quantity]": String(input.quantity ?? 1),
    "line_items[0][price_data][currency]": input.currency ?? "usd",
    "line_items[0][price_data][unit_amount]": String(input.amountCents),
    "line_items[0][price_data][product_data][name]": input.name,
  });
  const res = await fetch("https://api.stripe.com/v1/checkout/sessions", { method: "POST", headers: { Authorization: "Bearer " + key, "Content-Type": "application/x-www-form-urlencoded" }, body });
  const data = (await res.json()) as { url?: string; error?: { message?: string } };
  if (!res.ok || !data.url) throw new Error(data.error?.message || "Payment provider refused the request");
  return { url: data.url };
}
` },
  { path: "app/api/checkout/route.ts", language: "ts", content: `import { NextResponse } from "next/server";
import { PLANS, createCheckout, paymentsReady, type PlanId } from "@/lib/payments";

// The plan id is the only thing the browser sends. The amount comes from PLANS on the server.
export async function POST(req: Request) {
  if (!paymentsReady()) return NextResponse.json({ error: "Payments are not connected yet. Add PAYMENT_SECRET_KEY to .env.local." }, { status: 503 });
  const b = (await req.json().catch(() => ({}))) as { plan?: string };
  const plan = typeof b.plan === "string" && Object.prototype.hasOwnProperty.call(PLANS, b.plan) ? PLANS[b.plan as PlanId] : null;
  if (!plan) return NextResponse.json({ error: "plan must be one of: " + Object.keys(PLANS).join(", ") }, { status: 400 });
  try { return NextResponse.json(await createCheckout({ name: plan.name, amountCents: plan.amountCents })); }
  catch (e) {
    // Provider messages can carry key fragments and internal ids: log the detail, answer generically.
    console.error("checkout failed:", (e as Error).message);
    return NextResponse.json({ error: "Could not start checkout. Try again." }, { status: 502 });
  }
}
` },
];
export const INTEGRATIONS_README = `
## Connect a real payment or API key (the only step left)

1. Copy .env.example to .env.local.
2. Paste your payment provider secret key into PAYMENT_SECRET_KEY (Stripe Checkout is built in; lib/payments.ts is the one file to change for another provider). Paste AI_API_KEY if your app calls a model.
3. Point a pricing button at POST /api/checkout with {"plan":"pro"}; it returns {"url"} to redirect to. Prices live in the PLANS map in lib/payments.ts and are never taken from the browser.

Keys stay in .env.local on your machine and are never read by the browser. Until PAYMENT_SECRET_KEY is set, /api/checkout answers 503 with a clear message.
`;
