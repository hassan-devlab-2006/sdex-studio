import { TEMPLATE_CATALOG } from "./catalog";

/** Product label with the "(web ...)" suffix removed. */
const productOf = (name: string): string => name.replace(/\s*\(.*\)\s*$/, "").trim();
/** The company that owns a product, where the product name is not the company name. */
const COMPANY: Record<string, string> = {
  ChatGPT: "OpenAI", Codex: "OpenAI", "OpenAI Platform": "OpenAI",
  Claude: "Anthropic", "Anthropic Console": "Anthropic",
  Gemini: "Google", "Google AI Studio": "Google", Jules: "Google",
  Grok: "xAI", "Meta AI": "Meta", "Microsoft Copilot": "Microsoft", "GitHub Copilot": "GitHub, a Microsoft company",
  Cursor: "Anysphere", Devin: "Cognition", "Windsurf / Devin Desktop": "Cognition", Windsurf: "Cognition",
  v0: "Vercel", Bolt: "StackBlitz", LangSmith: "LangChain", Hermes: "Nous Research",
  Mistral: "Mistral AI", Perplexity: "Perplexity AI", Qwen: "Alibaba Cloud", Zed: "Zed Industries", "Hugging Face": "Hugging Face",
};
/** Company name for a template: the owning company, never the product label. */
export const ownerOf = (name: string): string => COMPANY[productOf(name)] ?? COMPANY[name] ?? productOf(name);
/** Every catalog template is a real company's design. Maps template name to company name. */
export const OWNER_BY_NAME = new Map<string, string>(TEMPLATE_CATALOG.map((t) => [t.name, ownerOf(t.name)]));
