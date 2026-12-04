/** Single source of truth for what is real and what is simulated. Shown in the UI and served to agents over REST and MCP. */
export type Capability = { id: string; status: "real" | "simulated" | "display-only" | "not-connected"; summary: string };

export const CAPABILITIES: Capability[] = [
  { id: "visual-editor", status: "real", summary: "Drag, swap, copy, move and edit elements. Every change updates the JSON tree and the live preview." },
  { id: "code-export", status: "real", summary: "Export produces real React, TypeScript and Tailwind files, including multi-route Next.js apps that build and run." },
  { id: "api-mcp", status: "real", summary: "REST and MCP write to the same project tree the editor shows. Keys are per project, hashed, and shown once." },
  { id: "templates", status: "real", summary: "Templates are built from the real companies' own designs, logos, photos and wording." },
  { id: "3d-characters", status: "real", summary: "3D characters render in the browser and can be rotated, edited and animated." },
  { id: "payments", status: "simulated", summary: "No payment is ever taken here. Checkout and upgrade buttons only navigate to another screen. The exported app has a ready key slot (PAYMENT_SECRET_KEY) for real payments." },
  { id: "pricing", status: "display-only", summary: "Prices in templates are not live and may differ from the company's current prices. They are not a quote or an offer." },
  { id: "ai-models", status: "not-connected", summary: "No AI model is connected. Chat inputs in templates accept typing and sending, and show no reply by design, until you connect your own agent key." },
  { id: "accounts", status: "simulated", summary: "Sign-in screens are visual. Projects live in this browser session; the API store lives on this server." },
  { id: "hosting", status: "not-connected", summary: "There is no hosting or deploy. Download the export and run it yourself." },
];

export const NOTICE_VERSION = "v2";
export const capabilitiesDoc = () => ({
  product: "SDEX Studio",
  version: "1.0.0",
  note: "Read this before you build. 'real' means working today. 'simulated', 'display-only' and 'not-connected' parts show how something looks and flows but do not do the real thing.",
  capabilities: CAPABILITIES,
  agentGuidance: [
    "Everything you write through REST or MCP appears in the user's editor within about a second and is marked with a Live Agent badge on the element you touch.",
    "Do not tell the user a payment, a login or an AI reply happened. Those surfaces are simulated.",
    "Fastest route: create_project, build_platform, render_preview, tweak with update_node or the editor commands, export_code. Every editor action has a command (read_docs section 5).",
    "The export includes a checkout route and .env.example: a person only pastes a real payment or API key into .env.local to take payments.",
  ],
});
