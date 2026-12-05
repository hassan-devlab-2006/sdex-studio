p = 'src/lib/agent/provider.ts'
s = open(p, encoding='utf-8').read()

old = """export type ChatRequest = {
  messages: { role: ChatRole; text: string }[];"""
new = """/** What goes on the wire: the visible turns plus the tool calls and their results. */
export type WireMessage =
  | { role: "user" | "assistant"; text: string; toolCalls?: { id: string; name: string; arguments: string }[] }
  | { role: "tool"; text: string; toolCallId: string };

export type ChatRequest = {
  messages: WireMessage[];
  /** The tools the model may call this turn. */
  tools?: { name: string; description: string; parameters: unknown }[];"""
assert old in s
s = s.replace(old, new, 1)
open(p, 'w', encoding='utf-8').write(s)

p = 'src/lib/agent/remote.ts'
s = open(p, encoding='utf-8').read()
old = """        body: JSON.stringify({ session: sessionId(), messages: request.messages, context: request.context }),"""
new = """        body: JSON.stringify({ session: sessionId(), messages: request.messages, context: request.context, tools: request.tools }),"""
assert old in s
s = s.replace(old, new, 1)
open(p, 'w', encoding='utf-8').write(s)

p = 'src/components/editor/AgentChat.tsx'
s = open(p, encoding='utf-8').read()

old = """import { providerRegistry, type ChatTurn, type StreamEvent, type ToolCall } from "@/lib/agent/provider";"""
new = """import { providerRegistry, type ChatTurn, type StreamEvent, type ToolCall, type WireMessage } from "@/lib/agent/provider";
import { READ_TOOLS, runRead, type ToolContext } from "@/lib/agent/tools";"""
assert old in s
s = s.replace(old, new, 1)
open(p, 'w', encoding='utf-8').write(s)
print("ok")
