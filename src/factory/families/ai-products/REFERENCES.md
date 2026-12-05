# AI brands already in the shared library

The shared composer (`src/lib/ast/templates/composer.ts`) already carries these AI
companies as ref builders. The AI family lists them here so the whole AI catalog is
visible in one place. They are references only: never build a brand JSON for any of
them in this family (one company appears once in the library).

| ref id | company | product |
| --- | --- | --- |
| ref_chatgpt_web | OpenAI | ChatGPT |
| ref_codex_web | OpenAI | Codex |
| ref_claude_web_home / ref_claude_web_chat | Anthropic | Claude |
| ref_gemini_web | Google | Gemini |
| ref_grok_web | xAI | Grok |
| ref_perplexity_web | Perplexity | Perplexity |
| ref_mistral_web | Mistral AI | Le Chat |
| ref_deepseek_web | DeepSeek | DeepSeek chat |
| ref_mscopilot_web / ref_copilot_web | Microsoft | Copilot |
| ref_metaai_web | Meta | Meta AI |
| ref_hf_web | Hugging Face | Hugging Face |
| ref_hermes_web | Nous Research | Hermes |
| ref_replit_web | Replit | Replit Agent |
| ref_v0_web | Vercel | v0 |
| ref_lovable_web | Lovable | Lovable |
| ref_bolt_web | StackBlitz | Bolt |
| ref_windsurf_web | Windsurf | Windsurf |
| ref_cursor_web | Anysphere | Cursor |
| ref_devin_web | Cognition | Devin |
| ref_manus_web | Manus | Manus |
| ref_jules_web | Google | Jules |
| ref_langsmith_web | LangChain | LangSmith |

Also present elsewhere in the library (never reuse): brands.ts companies (Slack,
Spotify, Netflix, Airbnb, Stripe, Notion, Shopify, Dropbox, Duolingo, Nike) and every
brand JSON under src/brands/ and src/factory/families/chat/samples/.
