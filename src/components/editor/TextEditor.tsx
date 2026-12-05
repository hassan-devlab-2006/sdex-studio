"use client";

/**
 * The in-canvas text editor.
 *
 * One editor, for one block, only while that block is in edit mode. The page is never a single
 * document: every block keeps its own plain text in the tree, and this is a writing surface that
 * borrows that text, gives it a caret, and hands it back.
 *
 * Two things keep it cheap:
 *  - the editor is created once per session and never rebuilt on a render (deps are empty, and the
 *    component is keyed by the block, so a new block is a new session);
 *  - `shouldRerenderOnTransaction` is off, so typing does not re-render React at all. The one piece
 *    of state React needs (is the block empty) comes from `useEditorState`, which only re-renders
 *    when that answer changes.
 *
 * What the user types stays inside the editor until the session closes. The document is written
 * once, on exit, so one undo returns the whole writing session instead of one keystroke.
 */

import { useEffect, useRef } from "react";
import { EditorContent, useEditor, useEditorState } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Placeholder from "@tiptap/extension-placeholder";

const escapeHtml = (value: string) =>
  value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** A block's text as editor content: one paragraph per line, blank lines kept. */
function toDoc(text: string) {
  return (text ?? "")
    .split("\n")
    .map((line) => `<p>${line ? escapeHtml(line) : "<br>"}</p>`)
    .join("");
}

export function TextEditor({
  text,
  placeholder,
  onText,
  onExit,
}: {
  text: string;
  placeholder: string;
  onText: (value: string) => void;
  onExit: () => void;
}) {
  // The callbacks are read through refs so the editor options can stay fixed for the session.
  const exitRef = useRef(onExit);
  exitRef.current = onExit;
  const textRef = useRef(onText);
  textRef.current = onText;

  const editor = useEditor(
    {
      immediatelyRender: false,
      shouldRerenderOnTransaction: false,
      extensions: [
        // Plain writing only: the block's type is set in the panel, so marks and structure that the
        // document cannot hold are switched off rather than offered and then dropped.
        StarterKit.configure({
          blockquote: false,
          bulletList: false,
          codeBlock: false,
          heading: false,
          horizontalRule: false,
          listItem: false,
          listKeymap: false,
          orderedList: false,
          bold: false,
          italic: false,
          strike: false,
          code: false,
          link: false,
          underline: false,
          trailingNode: false,
          dropcursor: false,
          gapcursor: false,
        }),
        Placeholder.configure({ placeholder }),
      ],
      content: toDoc(text),
      editorProps: {
        attributes: {
          class: "forge-text-session",
          role: "textbox",
          "aria-multiline": "true",
          "aria-label": "Edit this block's text",
        },
      },
      onUpdate: ({ editor: instance }) => {
        textRef.current(instance.getText({ blockSeparator: "\n" }));
      },
    },
    [],
  );

  // The only React state the session needs: whether the block is empty, so the empty block keeps
  // its height and the placeholder shows. It changes twice in a session, not once per key.
  const empty = useEditorState({
    editor,
    selector: ({ editor: instance }) => (instance ? instance.isEmpty : true),
  });

  useEffect(() => {
    if (!editor) return;
    const dom = editor.view.dom;
    editor.commands.focus("end");
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        // Escape closes the session and leaves the block selected; the canvas keeps the selection.
        event.preventDefault();
        event.stopPropagation();
        exitRef.current();
      }
    };
    dom.addEventListener("keydown", onKeyDown);
    return () => dom.removeEventListener("keydown", onKeyDown);
  }, [editor]);

  return (
    <div className="forge-text-session-host" data-empty={empty ? "true" : "false"}>
      <EditorContent editor={editor} />
    </div>
  );
}
