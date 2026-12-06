import type { ForgeNode } from "../types";
import {
  C,
  avatar,
  avatarStack,
  badge,
  bar,
  btn,
  caption,
  chip,
  composer,
  dot,
  divider,
  frame,
  ghostBtn,
  grid,
  h,
  icon,
  iconBtn,
  input,
  kbd,
  n,
  panel,
  progress,
  row,
  stack,
  t,
  variants,
} from "./primitives";

/**
 * Chat: the shells a conversation lives in.
 *
 * Every one is empty of real data and full of real structure — header, message area, composer —
 * so a person drops it in, clicks a bubble and types. The variants differ in shape, not in colour:
 * a floating widget, a split inbox, a thread rail, a call bar, a phone-width conversation.
 */

const bubble = (text: string, mine = false, meta?: string, tail: ForgeNode[] = []) =>
  n("Stack", mine ? "Sent message" : "Received message", { gap: "3px", alignItems: mine ? "flex-end" : "flex-start", width: "100%" }, [
    n(
      "Box",
      "Bubble",
      {
        display: "block",
        maxWidth: "80%",
        paddingX: "10px",
        paddingY: "7px",
        borderRadius: mine ? "10px 10px 3px 10px" : "10px 10px 10px 3px",
        background: mine ? C.accent : C.raised,
      },
      [t(text, { fontSize: "10.5px", color: mine ? C.onAccent : C.text, lineHeight: "1.45" })],
    ),
    ...tail,
    ...(meta ? [t(meta, { fontSize: "8px", color: C.dim })] : []),
  ]);

const attachment = (name: string, meta: string, mine = false) =>
  n(
    "Row",
    "Attachment",
    {
      gap: "8px",
      alignItems: "center",
      padding: "8px",
      borderRadius: "8px",
      background: mine ? C.surface : C.canvas,
      borderWidth: "1px",
      borderColor: C.border,
      width: "200px",
    },
    [
      n(
        "Box",
        "File icon",
        { display: "flex", alignItems: "center", justifyContent: "center", width: "26px", height: "26px", flex: "none", borderRadius: "6px", background: C.raised },
        [icon("file", { width: "12px", height: "12px", color: C.muted })],
      ),
      stack("File meta", [
        t(name, { fontSize: "10px", color: C.text, fontWeight: "500" }),
        t(meta, { fontSize: "8.5px", color: C.dim }),
      ], { gap: "1px" }),
    ],
  );

const waveform = (width = "120px") =>
  n(
    "Row",
    "Waveform",
    { gap: "2px", alignItems: "center", width },
    ["6px", "11px", "16px", "9px", "19px", "13px", "7px", "15px", "10px", "18px", "8px", "12px"].map((height, index) =>
      n("Box", `Wave ${index + 1}`, { flex: "1", height, borderRadius: "999px", background: index < 5 ? C.text : C.border }),
    ),
  );

const chatHeader = (name: string, sub: string, initials: string, trailing: ForgeNode[] = []) =>
  row(
    "Chat header",
    [
      row("Who", [
        avatar(initials, "26px"),
        stack("Name and status", [
          t(name, { fontSize: "11px", fontWeight: "600", color: C.text }),
          row("Status", [dot(C.green, "5px"), t(sub, { fontSize: "8.5px", color: C.dim })], { gap: "4px", justifyContent: "flex-start", width: "fit-content" }),
        ], { gap: "1px" }),
      ], { gap: "8px", justifyContent: "flex-start", width: "fit-content" }),
      row("Header actions", trailing.length ? trailing : [iconBtn("search", { background: "transparent", borderWidth: "0px", width: "20px", height: "20px" }), iconBtn("more-horizontal", { background: "transparent", borderWidth: "0px", width: "20px", height: "20px" })], { gap: "2px", width: "fit-content" }),
    ],
    { gap: "8px" },
  );

const messages = (children: ForgeNode[], style = {}) =>
  stack("Messages", children, { gap: "9px", padding: "12px", minHeight: "190px", ...style });

const threadRow = (name: string, initials: string, preview: string, opts: { active?: boolean; time?: string; unread?: string } = {}) =>
  n(
    "Row",
    name,
    {
      gap: "8px",
      alignItems: "center",
      paddingX: "8px",
      paddingY: "7px",
      borderRadius: "8px",
      background: opts.active ? C.raised : "transparent",
      width: "100%",
    },
    [
      avatar(initials, "22px"),
      stack("Preview", [
        row("Name and time", [
          t(name, { fontSize: "10px", fontWeight: opts.active ? "600" : "500", color: opts.active ? C.text : C.muted }),
          ...(opts.time ? [t(opts.time, { fontSize: "8px", color: C.dim })] : []),
        ], { gap: "6px" }),
        t(preview, { fontSize: "8.5px", color: C.dim }),
      ], { gap: "1px" }),
      ...(opts.unread ? [badge(opts.unread, { background: C.accent, color: C.onAccent, borderColor: C.accent, fontSize: "8px", paddingX: "5px" })] : []),
    ],
  );

const chat = [
  {
    name: "Chat panel",
    build: () =>
      frame("Chat panel", [chatHeader("Design team", "3 online", "DT")], stack("Conversation", [
        messages([
          bubble("Morning — pushed the new sidebar spacing, can you look?", false, "9:12"),
          bubble("Looks right. The rail feels wider than the frame now.", true, "9:14"),
          bubble("I will pull it back to 56 and re-check the icons.", false, "9:15"),
        ]),
        composer("Message the team"),
      ], { gap: "0px" })),
  },
  {
    name: "Chat, compact",
    build: () =>
      frame("Compact chat", [
        row("Header", [
          t("Support", { fontSize: "11px", fontWeight: "600", color: C.text }),
          badge("2 new", { fontSize: "8.5px" }),
        ], { gap: "6px" }),
      ], stack("Conversation", [
        messages([
          bubble("Order 4821 is still marked pending.", false),
          bubble("Checking with the warehouse now.", true),
          bubble("Any update?", false),
          bubble("Ships tonight, tracking after 6.", true),
        ], { gap: "6px", padding: "9px", minHeight: "150px" }),
        composer("Reply", { paddingY: "7px" }),
      ], { gap: "0px" }), { width: "280px" }),
  },
  {
    name: "Chat, floating widget",
    build: () =>
      panel("Floating chat", [
        row("Widget header", [
          row("Brand", [
            n("Box", "Brand mark", { display: "flex", alignItems: "center", justifyContent: "center", width: "24px", height: "24px", borderRadius: "8px", background: C.accent }, [icon("message", { width: "12px", height: "12px", color: C.onAccent })]),
            stack("Title", [
              t("Ask us anything", { fontSize: "10.5px", fontWeight: "600", color: C.text }),
              t("Replies in a few minutes", { fontSize: "8.5px", color: C.dim }),
            ], { gap: "1px" }),
          ], { gap: "7px", justifyContent: "flex-start", width: "fit-content" }),
          icon("minimize", { width: "12px", height: "12px", color: C.dim }),
        ]),
        divider(),
        stack("Widget messages", [
          bubble("Hi! I need help with the pricing page.", false),
          bubble("Of course — which plan are you on?", true),
        ], { gap: "8px" }),
        row("Suggestions", [chip("Billing"), chip("Templates"), chip("Export")], { gap: "5px", justifyContent: "flex-start", flexWrap: "wrap" }),
        composer("Write a message", { paddingX: "0px", borderTopWidth: "0px" }),
      ], { width: "290px", gap: "9px", boxShadow: "0 24px 60px rgba(0,0,0,0.55)" }),
  },
  {
    name: "Chat, two-column",
    build: () =>
      frame("Two column chat", [
        t("Inbox", { fontSize: "11px", fontWeight: "600", color: C.text }),
        row("Header actions", [iconBtn("pen", { width: "20px", height: "20px", background: "transparent", borderWidth: "0px" })], { width: "fit-content" }),
      ], n("Row", "Split", { display: "flex", alignItems: "stretch", gap: "0px", width: "100%", minHeight: "230px" }, [
        stack("Threads", [
          input("Search", { paddingY: "5px", fontSize: "9.5px" }),
          threadRow("Mariam Adel", "MA", "Sent the final files", { active: true, time: "9:20" }),
          threadRow("Youssef", "YH", "Can you check the grid?", { time: "8:40", unread: "1" }),
          threadRow("Nour", "NS", "Thanks!", { time: "Mon" }),
        ], { width: "130px", flex: "none", gap: "4px", padding: "8px", borderRightWidth: "1px", borderColor: C.line }),
        stack("Conversation", [
          messages([
            bubble("Final files are in the shared folder.", false),
            bubble("Got them, thank you.", true),
          ], { padding: "10px", minHeight: "150px", gap: "7px" }),
          composer("Reply", { paddingX: "8px", paddingY: "7px" }),
        ], { gap: "0px", flex: "1" }),
      ]), { width: "360px" }),
  },
  {
    name: "Chat, with thread",
    build: () =>
      frame("Chat with thread", [chatHeader("Weekly review", "5 members", "WR")], n("Row", "Body", { display: "flex", alignItems: "stretch", width: "100%", gap: "0px", minHeight: "240px" }, [
        stack("Conversation", [
          messages([
            bubble("Agenda is up — three items.", false),
            bubble("Adding one: template download.", true),
          ], { padding: "10px", minHeight: "160px" }),
          composer("Message", { paddingX: "8px", paddingY: "7px" }),
        ], { gap: "0px", flex: "1" }),
        stack("Thread rail", [
          row("Thread title", [
            t("Thread", { fontSize: "10px", fontWeight: "600", color: C.text }),
            icon("close", { width: "10px", height: "10px", color: C.dim }),
          ]),
          divider(),
          bubble("Adding one: template download.", false, "Youssef"),
          bubble("Good — put it after billing.", true),
          t("Reply in thread", { fontSize: "9px", color: C.dim }),
        ], { width: "120px", flex: "none", padding: "9px", gap: "7px", background: C.canvas, borderLeftWidth: "1px", borderColor: C.line }),
      ]), { width: "380px" }),
  },
  {
    name: "Chat, support handoff",
    build: () =>
      frame("Support handoff", [chatHeader("Nour, Support", "Usually replies in 2 min", "NS", [badge("Open", { fontSize: "8.5px" })])], stack("Conversation", [
        messages([
          n("Row", "System note", { justifyContent: "center", width: "100%" }, [t("Nour joined the conversation", { fontSize: "8.5px", color: C.dim })]),
          bubble("I cannot find the export button on the templates tab.", false),
          bubble("It is under the download icon, top left. Sending a screenshot.", true),
          attachment("templates-export.png", "PNG · 240 KB"),
        ]),
        composer("Type a reply"),
      ], { gap: "0px" })),
  },
  {
    name: "Chat, composer focused",
    build: () =>
      frame("Composer focused", [chatHeader("Ahmed", "typing…", "AH")], stack("Conversation", [
        stack("Faded messages", [
          bubble("One more thing about the pricing grid.", false),
          bubble("Go ahead.", true),
        ], { gap: "8px", padding: "12px", opacity: "0.45", minHeight: "120px" }),
        n("Card", "Composer card", { display: "flex", flexDirection: "column", gap: "8px", margin: "10px", padding: "10px", background: C.surface, borderWidth: "1px", borderColor: C.border, borderRadius: "10px" }, [
          input("Write a message…", { borderWidth: "0px", background: "transparent", padding: "2px", fontSize: "11px" }),
          row("Composer tools", [
            row("Tools", [icon("plus", { width: "13px", height: "13px" }), icon("image", { width: "13px", height: "13px" }), icon("smile", { width: "13px", height: "13px" })], { gap: "8px", justifyContent: "flex-start", width: "fit-content" }),
            row("Send", [t("Enter to send", { fontSize: "8.5px", color: C.dim }), iconBtn("send", { width: "22px", height: "22px", background: C.accent, borderColor: C.accent })], { gap: "6px", width: "fit-content" }),
          ]),
        ]),
      ], { gap: "0px" })),
  },
  {
    name: "Chat, group",
    build: () =>
      frame("Group chat", [
        row("Group", [
          avatarStack(["MA", "YH", "NS"], "22px"),
          stack("Group name", [
            t("Launch room", { fontSize: "11px", fontWeight: "600", color: C.text }),
            t("6 members", { fontSize: "8.5px", color: C.dim }),
          ], { gap: "1px" }),
        ], { gap: "8px", justifyContent: "flex-start", width: "fit-content" }),
        iconBtn("more-horizontal", { width: "20px", height: "20px", background: "transparent", borderWidth: "0px" }),
      ], stack("Conversation", [
        messages([
          bubble("Deploy is green.", false, "Mariam · 9:02"),
          bubble("Rolling the pricing page now.", false, "Youssef · 9:04"),
          bubble("Ping me when it is live.", true, "9:05"),
        ]),
        composer("Message the group"),
      ], { gap: "0px" })),
  },
  {
    name: "Chat, AI assistant",
    build: () =>
      frame("AI assistant chat", [
        row("Assistant", [
          n("Box", "Assistant mark", { display: "flex", alignItems: "center", justifyContent: "center", width: "24px", height: "24px", borderRadius: "8px", background: C.raised }, [icon("sparkles", { width: "12px", height: "12px", color: C.text })]),
          stack("Title", [
            t("Studio assistant", { fontSize: "11px", fontWeight: "600", color: C.text }),
            t("Knows this project", { fontSize: "8.5px", color: C.dim }),
          ], { gap: "1px" }),
        ], { gap: "8px", justifyContent: "flex-start", width: "fit-content" }),
        badge("Beta", { fontSize: "8.5px" }),
      ], stack("Conversation", [
        messages([
          bubble("Make the pricing cards match the hero.", true),
          n("Stack", "Assistant answer", { gap: "6px", width: "100%" }, [
            n("Box", "Answer bubble", { display: "block", maxWidth: "88%", padding: "10px", borderRadius: "10px 10px 10px 3px", background: C.raised }, [
              stack("Answer", [
                t("I will do three things:", { fontSize: "10.5px", color: C.text }),
                row("Step 1", [dot(C.muted, "4px"), t("Set card radius to 14", { fontSize: "10px", color: C.muted })], { gap: "6px", justifyContent: "flex-start" }),
                row("Step 2", [dot(C.muted, "4px"), t("Swap the accent to the hero ink", { fontSize: "10px", color: C.muted })], { gap: "6px", justifyContent: "flex-start" }),
                row("Step 3", [dot(C.muted, "4px"), t("Re-check contrast on the price", { fontSize: "10px", color: C.muted })], { gap: "6px", justifyContent: "flex-start" }),
              ], { gap: "4px" }),
            ]),
          ]),
        ], { gap: "8px", minHeight: "150px" }),
        row("Suggestions", [chip("Undo that"), chip("Show the diff"), chip("Try another look")], { gap: "5px", justifyContent: "flex-start", flexWrap: "wrap", paddingX: "12px" }),
        row("Prompt bar", [
          input("Ask for a change…", { flex: "1", fontSize: "10px" }),
          iconBtn("send", { width: "24px", height: "24px", background: C.accent, borderColor: C.accent }),
        ], { gap: "6px", padding: "10px", borderTopWidth: "1px", borderColor: C.line }),
      ], { gap: "8px" })),
  },
  {
    name: "Chat, voice notes",
    build: () =>
      frame("Voice notes", [chatHeader("Sara", "last seen 2m ago", "SA")], stack("Conversation", [
        messages([
          n("Stack", "Received voice", { gap: "3px", alignItems: "flex-start", width: "100%" }, [
            n("Row", "Voice bubble", { gap: "8px", alignItems: "center", padding: "9px", borderRadius: "10px 10px 10px 3px", background: C.raised, width: "200px" }, [
              n("Box", "Play", { display: "flex", alignItems: "center", justifyContent: "center", width: "20px", height: "20px", flex: "none", borderRadius: "999px", background: C.text }, [icon("play", { width: "9px", height: "9px", color: C.onAccent })]),
              waveform("120px"),
              t("0:12", { fontSize: "8px", color: C.dim }),
            ]),
            t("0:12", { fontSize: "8px", color: C.dim }),
          ]),
          n("Stack", "Sent voice", { gap: "3px", alignItems: "flex-end", width: "100%" }, [
            n("Row", "Voice bubble", { gap: "8px", alignItems: "center", padding: "9px", borderRadius: "10px 10px 3px 10px", background: C.accent, width: "190px" }, [
              n("Box", "Play", { display: "flex", alignItems: "center", justifyContent: "center", width: "20px", height: "20px", flex: "none", borderRadius: "999px", background: C.onAccent }, [icon("play", { width: "9px", height: "9px", color: C.accent })]),
              waveform("110px"),
              t("0:08", { fontSize: "8px", color: C.onAccent }),
            ]),
            t("0:08", { fontSize: "8px", color: C.dim }),
          ]),
        ]),
        composer("Message"),
      ], { gap: "0px" })),
  },
  {
    name: "Chat, empty",
    build: () =>
      frame("Empty chat", [chatHeader("Mariam Adel", "online", "MA")], stack("Empty conversation", [
        stack("Empty state", [
          n("Box", "Empty icon", { display: "flex", alignItems: "center", justifyContent: "center", width: "34px", height: "34px", borderRadius: "999px", background: C.raised }, [icon("message-circle", { width: "16px", height: "16px", color: C.muted })]),
          t("No messages yet", { fontSize: "11px", fontWeight: "600", color: C.text }),
          t("Say hello, or start with one of these.", { fontSize: "9.5px", color: C.dim, textAlign: "center" }),
          row("Starters", [chip("Share the project"), chip("Ask for a review")], { gap: "5px", justifyContent: "center", flexWrap: "wrap" }),
        ], { gap: "7px", alignItems: "center", padding: "26px 14px", minHeight: "190px", justifyContent: "center" }),
        composer("Message Mariam"),
      ], { gap: "0px" })),
  },
  {
    name: "Chat, split inbox",
    build: () =>
      frame("Split inbox", [t("Inbox", { fontSize: "11px", fontWeight: "600", color: C.text }), badge("12", { fontSize: "8.5px" })], n("Row", "Body", { display: "flex", alignItems: "stretch", gap: "0px", width: "100%", minHeight: "240px" }, [
        stack("Folders", [
          n("Box", "Folder active", { display: "flex", alignItems: "center", justifyContent: "center", width: "26px", height: "26px", borderRadius: "7px", background: C.raised }, [icon("message", { width: "12px", height: "12px", color: C.text })]),
          icon("at-sign", { width: "12px", height: "12px", color: C.dim }),
          icon("bookmark", { width: "12px", height: "12px", color: C.dim }),
          icon("package", { width: "12px", height: "12px", color: C.dim }),
        ], { width: "38px", flex: "none", gap: "12px", padding: "10px 0px", alignItems: "center", borderRightWidth: "1px", borderColor: C.line }),
        stack("Threads", [
          threadRow("Mariam", "MA", "Final files", { active: true, time: "9:20" }),
          threadRow("Youssef", "YH", "Grid check", { time: "8:40", unread: "1" }),
          threadRow("Nour", "NS", "Thanks!", { time: "Mon" }),
          threadRow("Sara", "SA", "Voice note", { time: "Mon" }),
        ], { width: "140px", flex: "none", gap: "3px", padding: "8px", borderRightWidth: "1px", borderColor: C.line }),
        stack("Thread", [
          row("Thread header", [t("Mariam", { fontSize: "10px", fontWeight: "600", color: C.text }), t("9:20", { fontSize: "8px", color: C.dim })]),
          bubble("Final files are in the folder.", false),
          bubble("Got them.", true),
          t("Reply", { fontSize: "9px", color: C.dim }),
        ], { flex: "1", gap: "6px", padding: "9px" }),
      ]), { width: "380px" }),
  },
  {
    name: "Chat, ticket thread",
    build: () =>
      frame("Ticket thread", [
        stack("Ticket title", [
          row("Ticket and status", [
            t("#4821 · Export button missing", { fontSize: "10.5px", fontWeight: "600", color: C.text }),
            badge("Waiting", { fontSize: "8.5px" }),
          ]),
          t("Opened 2h ago by Sara", { fontSize: "8.5px", color: C.dim }),
        ], { gap: "2px" }),
        iconBtn("more-vertical", { width: "20px", height: "20px", background: "transparent", borderWidth: "0px" }),
      ], stack("Ticket body", [
        messages([
          bubble("I cannot find the export button on the templates tab.", false),
          n("Box", "Internal note", { display: "block", width: "100%", padding: "8px", borderRadius: "8px", borderWidth: "1px", borderColor: C.border, borderStyle: "dashed" }, [
            stack("Note", [
              row("Note label", [icon("lock", { width: "10px", height: "10px", color: C.dim }), t("Internal note", { fontSize: "8.5px", color: C.dim })]),
              t("Checked the tab — button renders only after a template is opened.", { fontSize: "9.5px", color: C.muted }),
            ], { gap: "3px" }),
          ]),
          bubble("It is under the download icon, top left.", true),
        ], { gap: "8px" }),
        row("Ticket actions", [
          row("Reply tools", [icon("link", { width: "12px", height: "12px", color: C.dim }), icon("smile", { width: "12px", height: "12px", color: C.dim })], { gap: "8px", justifyContent: "flex-start", width: "fit-content" }),
          ghostBtn("Resolve", { fontSize: "10px", paddingX: "9px", paddingY: "5px" }),
        ], { gap: "8px", padding: "10px", borderTopWidth: "1px", borderColor: C.line }),
      ], { gap: "0px" })),
  },
  {
    name: "Chat, file sharing",
    build: () =>
      frame("File sharing", [chatHeader("Project files", "4 people", "PF")], stack("Conversation", [
        messages([
          bubble("Here is the export and the source.", false),
          attachment("studio-export.zip", "ZIP · 4.2 MB"),
          attachment("tokens.json", "JSON · 12 KB"),
          bubble("Downloading now.", true),
        ], { gap: "8px" }),
        composer("Message"),
      ], { gap: "0px" })),
  },
  {
    name: "Chat, typing",
    build: () =>
      frame("Typing indicator", [chatHeader("Youssef", "online", "YH")], stack("Conversation", [
        messages([
          bubble("Sending the updated grid now.", false, "9:41"),
          bubble("Perfect.", true, "9:41"),
          n("Row", "Typing", { gap: "4px", alignItems: "center", padding: "8px 10px", borderRadius: "10px 10px 10px 3px", background: C.raised, width: "fit-content" }, [
            dot(C.muted, "5px"),
            dot(C.dim, "5px"),
            dot(C.border, "5px"),
            t("Youssef is typing", { fontSize: "8.5px", color: C.dim }),
          ]),
        ]),
        composer("Message"),
      ], { gap: "0px" })),
  },
  {
    name: "Chat, pinned message",
    build: () =>
      frame("Pinned chat", [chatHeader("Launch room", "6 members", "LR")], stack("Conversation", [
        n("Row", "Pinned bar", { gap: "8px", alignItems: "center", padding: "8px 12px", background: C.raised, borderBottomWidth: "1px", borderColor: C.line, width: "100%" }, [
          icon("bookmark", { width: "11px", height: "11px", color: C.muted }),
          t("Freeze starts Friday 18:00 — no design changes after.", { fontSize: "9px", color: C.muted }),
          icon("close", { width: "10px", height: "10px", color: C.dim }),
        ]),
        messages([
          bubble("Understood.", false, "Mariam"),
          bubble("I will land the last cards tonight.", true, "9:32"),
        ], { minHeight: "150px" }),
        composer("Message the group"),
      ], { gap: "0px" })),
  },
  {
    name: "Chat, reactions",
    build: () =>
      frame("Chat with reactions", [chatHeader("Design team", "3 online", "DT")], stack("Conversation", [
        messages([
          bubble("New spacing is in.", false, "9:12", [
            row("Reactions", [
              n("Box", "Reaction", { display: "inline-flex", alignItems: "center", gap: "3px", paddingX: "6px", paddingY: "2px", borderRadius: "999px", borderWidth: "1px", borderColor: C.border }, [t("Nice 3", { fontSize: "8.5px", color: C.muted })]),
              n("Box", "Reaction add", { display: "inline-flex", alignItems: "center", justifyContent: "center", width: "18px", height: "16px", borderRadius: "999px", borderWidth: "1px", borderColor: C.border }, [icon("plus", { width: "8px", height: "8px", color: C.dim })]),
            ], { gap: "4px", justifyContent: "flex-start", width: "fit-content" }),
          ]),
          bubble("Checking it on the canvas.", true, "9:14"),
        ]),
        composer("Message"),
      ], { gap: "0px" })),
  },
  {
    name: "Chat, call bar",
    build: () =>
      frame("Chat with call", [chatHeader("Weekly review", "in a call", "WR")], stack("Conversation", [
        messages([
          bubble("Joining in a second.", false),
          bubble("Audio is fine on my side.", true),
        ], { minHeight: "150px" }),
        row("Call controls", [
          row("Mic and camera", [
            iconBtn("mic", { width: "26px", height: "26px", borderRadius: "999px" }),
            iconBtn("video", { width: "26px", height: "26px", borderRadius: "999px" }),
            iconBtn("share", { width: "26px", height: "26px", borderRadius: "999px" }),
          ], { gap: "6px", justifyContent: "flex-start", width: "fit-content" }),
          row("Call info", [t("12:04", { fontSize: "9px", color: C.dim }), btn("Leave", { background: C.red, color: C.text, fontSize: "10px", paddingX: "10px", paddingY: "5px" })], { gap: "8px", width: "fit-content" }),
        ], { gap: "8px", padding: "10px", borderTopWidth: "1px", borderColor: C.line }),
      ], { gap: "0px" })),
  },
  {
    name: "Chat, mobile",
    build: () =>
      frame("Mobile chat", [
        row("Mobile header", [
          icon("chevron-left", { width: "13px", height: "13px", color: C.muted }),
          stack("Contact", [
            t("Mariam", { fontSize: "10.5px", fontWeight: "600", color: C.text }),
            t("online", { fontSize: "8px", color: C.dim }),
          ], { gap: "0px", alignItems: "center" }),
          icon("phone", { width: "13px", height: "13px", color: C.muted }),
        ], { gap: "8px" }),
      ], stack("Conversation", [
        messages([
          bubble("Are we still on for 4?", true),
          bubble("Yes — sending the link now.", false),
          bubble("Got it.", true),
        ], { gap: "7px", padding: "10px", minHeight: "180px" }),
        composer("Message", { paddingX: "8px" }),
      ], { gap: "0px" }), { width: "260px", borderRadius: "22px", padding: "4px" }),
  },
  {
    name: "Chat, minimal",
    build: () =>
      stack("Minimal chat", [
        bubble("Sent the revised copy.", false),
        bubble("Reading now.", true),
        row("Reply line", [
          input("Reply…", { borderWidth: "0px", background: "transparent", padding: "2px", fontSize: "10.5px" }),
          icon("send", { width: "12px", height: "12px", color: C.muted }),
        ], { gap: "8px", borderTopWidth: "1px", borderColor: C.line, paddingTop: "9px" }),
      ], { width: "280px", gap: "9px", padding: "12px", background: C.surface, borderWidth: "1px", borderColor: C.border, borderRadius: "12px", minHeight: "180px" }),
  },
];

export const chatKind = { id: "chat", name: "Chat", blurb: "Conversation shells: panels, widgets, inboxes, threads and calls.", variants: variants("chat", chat) };
