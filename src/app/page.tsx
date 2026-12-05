import Editor from "@/components/editor/Editor";
import { EntryGate } from "@/components/EntryGate";

export default function Home() {
  return (
    <EntryGate>
      <Editor />
    </EntryGate>
  );
}
