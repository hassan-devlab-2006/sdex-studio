import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { AGENT_DOCS } from "@/lib/agentDocs";
export const metadata = { title: "SDEX Studio API and MCP docs" };
export default function Docs() {
  return (
    <main className="min-h-screen bg-[#0a0a0d] px-5 py-10 text-[#e8e8ee]">
      <article className="mx-auto max-w-[820px] text-[15px] leading-[1.7] text-[#c9c9d2] [overflow-wrap:anywhere]">
        <a href="/" className="mb-6 inline-block text-[12px] text-[#8e8e9a] underline">Back to SDEX Studio</a>
        <Markdown
          remarkPlugins={[remarkGfm]}
          components={{
            h1: (p) => <h1 className="mb-4 text-[28px] font-semibold tracking-[-0.01em] text-white" {...p} />,
            h2: (p) => <h2 className="mb-3 mt-9 border-b border-[#2b2b30] pb-2 text-[20px] font-semibold text-white" {...p} />,
            h3: (p) => <h3 className="mb-2 mt-6 text-[16px] font-semibold text-white" {...p} />,
            p: (p) => <p className="my-3" {...p} />,
            ul: (p) => <ul className="my-3 list-disc space-y-1.5 pl-6" {...p} />,
            ol: (p) => <ol className="my-3 list-decimal space-y-1.5 pl-6" {...p} />,
            a: (p) => <a className="text-[#9fc2ff] underline" {...p} />,
            code: (p) => <code className="rounded bg-[#1a1a1f] px-1.5 py-0.5 font-mono text-[13px] text-[#e6e6ee]" {...p} />,
            pre: (p) => <pre className="my-4 overflow-x-auto rounded-[10px] border border-[#2b2b30] bg-[#111114] p-4 text-[13px] [&>code]:bg-transparent [&>code]:p-0" {...p} />,
            table: (p) => <div className="my-4 overflow-x-auto"><table className="w-full border-collapse text-[13px]" {...p} /></div>,
            th: (p) => <th className="border border-[#2b2b30] bg-[#15151a] px-3 py-2 text-left font-semibold text-white" {...p} />,
            td: (p) => <td className="border border-[#2b2b30] px-3 py-2" {...p} />,
          }}
        >{AGENT_DOCS}</Markdown>
      </article>
    </main>
  );
}
