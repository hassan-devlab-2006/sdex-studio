import type { ForgeNode } from "../types";
import {
  C,
  avatar,
  badge,
  btn,
  caption,
  chip,
  checkbox,
  divider,
  field,
  ghostBtn,
  grid,
  h,
  icon,
  iconBtn,
  input,
  n,
  panel,
  progress,
  radio,
  row,
  stack,
  t,
  toggle,
  variants,
} from "./primitives";

/**
 * Forms, filters and the screens that let a person in.
 *
 * A form is a stack of labelled fields and one action; a filter is the same stack made horizontal.
 * The auth screens are forms with a brand above them, so they share the same parts.
 */

const formShell = (name: string, children: ForgeNode[], style = {}) =>
  panel(name, children, { width: "300px", gap: "9px", ...style });

const inlineForm = (placeholder: string, label: string) =>
  row("Inline form", [input(placeholder, { flex: "1", paddingY: "7px", fontSize: "10px" }), btn(label, { fontSize: "10px", paddingX: "11px", paddingY: "7px" })], { gap: "6px" });

const forms = [
  {
    name: "Signup form",
    build: () =>
      formShell("Signup form", [
        stack("Heading", [h("Create an account", { fontSize: "15px" }), t("Start with a template, edit anything.", { fontSize: "9.5px", color: C.dim })], { gap: "2px" }),
        field("Name", "Hassan"),
        field("Email", "you@example.com"),
        field("Password", "At least 8 characters", "Use a mix of letters and numbers"),
        row("Terms", [checkbox(true), t("I agree to the terms", { fontSize: "9px", color: C.dim })], { gap: "7px", justifyContent: "flex-start" }),
        btn("Create account", { width: "100%", paddingY: "8px" }),
        row("Sign in link", [t("Already have an account?", { fontSize: "9px", color: C.dim }), t("Sign in", { fontSize: "9px", color: C.text, fontWeight: "600" })], { gap: "5px", justifyContent: "center" }),
      ]),
  },
  {
    name: "Contact form",
    build: () =>
      formShell("Contact form", [
        stack("Heading", [h("Talk to us", { fontSize: "14px" }), t("We reply within one working day.", { fontSize: "9px", color: C.dim })], { gap: "2px" }),
        row("Name row", [field("First name", "Hassan"), field("Last name", "Ali")], { gap: "7px", alignItems: "flex-start" }),
        field("Email", "you@example.com"),
        n("Stack", "Message field", { gap: "5px", width: "100%" }, [
          t("Message", { fontSize: "10px", color: C.muted, fontWeight: "500" }),
          n("Box", "Message box", { display: "block", width: "100%", minHeight: "54px", padding: "9px", borderRadius: "8px", borderWidth: "1px", borderColor: C.border, background: C.surface }, [t("How can we help?", { fontSize: "10px", color: C.dim })]),
        ]),
        btn("Send message", { width: "100%", paddingY: "8px" }),
      ]),
  },
  {
    name: "Address form",
    build: () =>
      formShell("Address form", [
        h("Shipping address", { fontSize: "13px" }),
        field("Street", "12 El Nasr Street"),
        row("City row", [field("City", "Cairo"), field("Postcode", "11511")], { gap: "7px", alignItems: "flex-start" }),
        row("Country row", [
          n("Stack", "Country field", { gap: "5px", flex: "1" }, [
            t("Country", { fontSize: "10px", color: C.muted }),
            n("Row", "Country select", { gap: "6px", alignItems: "center", paddingX: "10px", paddingY: "8px", borderRadius: "8px", borderWidth: "1px", borderColor: C.border, background: C.surface, width: "100%" }, [t("Egypt", { fontSize: "10px", color: C.text }), icon("chevron-down", { width: "9px", height: "9px", color: C.dim })]),
          ]),
          field("Phone", "+20 109 481 4046"),
        ], { gap: "7px", alignItems: "flex-start" }),
        row("Save address", [checkbox(false), t("Save for next time", { fontSize: "9px", color: C.dim })], { gap: "7px", justifyContent: "flex-start" }),
        btn("Continue to payment", { width: "100%", paddingY: "8px" }),
      ]),
  },
  {
    name: "Payment form",
    build: () =>
      formShell("Payment form", [
        row("Payment heading", [h("Payment", { fontSize: "13px" }), badge("Secure", { fontSize: "8px" })]),
        field("Card number", "4242 4242 4242 4242"),
        row("Expiry row", [field("Expiry", "12 / 28"), field("CVC", "123")], { gap: "7px", alignItems: "flex-start" }),
        field("Name on card", "HASSAN ALI"),
        divider(),
        row("Total", [t("Total due today", { fontSize: "9.5px", color: C.muted }), t("$12.00", { fontSize: "11px", fontWeight: "600", color: C.text })], { gap: "8px" }),
        btn("Pay $12.00", { width: "100%", paddingY: "8px" }),
      ]),
  },
  {
    name: "Survey form",
    build: () =>
      formShell("Survey form", [
        row("Progress row", [t("Question 2 of 4", { fontSize: "9px", color: C.dim }), t("50%", { fontSize: "9px", color: C.dim })]),
        progress("50%"),
        h("How often do you build new pages?", { fontSize: "12px", fontWeight: "600" }),
        stack("Answers", [n("Row", "Answer a", { gap: "7px", alignItems: "center", padding: "8px", borderRadius: "8px", borderWidth: "1px", borderColor: C.accent, width: "100%" }, [radio(true), t("Every day", { fontSize: "10px", color: C.text })]), n("Row", "Answer b", { gap: "7px", alignItems: "center", padding: "8px", borderRadius: "8px", borderWidth: "1px", borderColor: C.border, width: "100%" }, [radio(false), t("A few times a week", { fontSize: "10px", color: C.muted })]), n("Row", "Answer c", { gap: "7px", alignItems: "center", padding: "8px", borderRadius: "8px", borderWidth: "1px", borderColor: C.border, width: "100%" }, [radio(false), t("Rarely", { fontSize: "10px", color: C.muted })])], { gap: "6px" }),
        row("Survey actions", [ghostBtn("Back", { fontSize: "9.5px", paddingX: "9px", paddingY: "5px" }), btn("Next", { fontSize: "9.5px", paddingX: "11px", paddingY: "5px" })], { gap: "7px" }),
      ]),
  },
  {
    name: "Multi-step form",
    build: () =>
      formShell("Multi step form", [
        row("Steps", ["Account", "Workspace", "Done"].map((label, index) =>
          row(`Step ${label}`, [
            n("Box", `Step dot ${index + 1}`, { display: "flex", alignItems: "center", justifyContent: "center", width: "15px", height: "15px", borderRadius: "999px", background: index === 0 ? C.accent : C.raised }, [index === 0 ? icon("check", { width: "8px", height: "8px", color: C.onAccent }) : t(String(index + 1), { fontSize: "8px", color: C.dim })]),
            t(label, { fontSize: "8.5px", color: index === 0 ? C.text : C.dim }),
          ], { gap: "4px", justifyContent: "flex-start", width: "fit-content" }),
        ), { gap: "8px", justifyContent: "flex-start" }),
        divider(),
        field("Workspace name", "SDEX Studio"),
        field("Workspace address", "sdex.studio/hassan"),
        row("Navigation", [t("Step 2 of 3", { fontSize: "8.5px", color: C.dim }), row("Buttons", [ghostBtn("Back", { fontSize: "9.5px", paddingX: "8px", paddingY: "4px" }), btn("Continue", { fontSize: "9.5px", paddingX: "10px", paddingY: "4px" })], { gap: "6px", width: "fit-content" })], { gap: "8px" }),
      ]),
  },
  {
    name: "Inline form",
    build: () => n("Stack", "Inline form", { width: "300px", gap: "8px", padding: "12px", background: C.surface, borderWidth: "1px", borderColor: C.border, borderRadius: "10px" }, [inlineForm("name@company.com", "Invite"), t("They get an email with a join link.", { fontSize: "8.5px", color: C.dim })]),
  },
  {
    name: "Two-column form",
    build: () =>
      formShell("Two column form", [
        h("Project details", { fontSize: "13px" }),
        grid("Field grid", [
          field("Name", "SaaS Dashboard"),
          field("Slug", "saas-dashboard"),
          field("Owner", "Hassan"),
          field("Region", "Cairo"),
        ], "2", { gap: "8px" }),
        n("Stack", "Description field", { gap: "5px", width: "100%" }, [
          t("Description", { fontSize: "10px", color: C.muted }),
          n("Box", "Description box", { display: "block", width: "100%", minHeight: "44px", padding: "9px", borderRadius: "8px", borderWidth: "1px", borderColor: C.border, background: C.surface }, [t("What is this project for?", { fontSize: "10px", color: C.dim })]),
        ]),
        row("Form actions", [ghostBtn("Cancel", { fontSize: "9.5px", paddingX: "9px", paddingY: "5px" }), btn("Save project", { fontSize: "9.5px", paddingX: "11px", paddingY: "5px" })], { gap: "7px" }),
      ], { width: "320px" }),
  },
  {
    name: "Settings form",
    build: () =>
      formShell("Settings form", [
        h("Notifications", { fontSize: "13px" }),
        divider(),
        row("Email toggle", [stack("Email copy", [t("Email notifications", { fontSize: "10px", color: C.text }), t("Build results and mentions", { fontSize: "8.5px", color: C.dim })], { gap: "1px" }), toggle(true)], { gap: "10px" }),
        row("Push toggle", [stack("Push copy", [t("Push notifications", { fontSize: "10px", color: C.text }), t("Only on this device", { fontSize: "8.5px", color: C.dim })], { gap: "1px" }), toggle(false)], { gap: "10px" }),
        divider(),
        row("Save row", [t("Saved just now", { fontSize: "8.5px", color: C.dim }), btn("Save", { fontSize: "9.5px", paddingX: "10px", paddingY: "5px" })], { gap: "8px" }),
      ]),
  },
  {
    name: "Feedback form",
    build: () =>
      formShell("Feedback form", [
        h("How did we do?", { fontSize: "13px" }),
        row("Rating", ["1", "2", "3", "4", "5"].map((value, index) =>
          n("Box", `Rating ${value}`, { display: "flex", alignItems: "center", justifyContent: "center", width: "26px", height: "26px", borderRadius: "7px", background: index === 3 ? C.accent : C.canvas, borderWidth: index === 3 ? "0px" : "1px", borderColor: C.border }, [t(value, { fontSize: "10px", color: index === 3 ? C.onAccent : C.muted, fontWeight: "600" })]),
        ), { gap: "5px", justifyContent: "flex-start" }),
        n("Box", "Feedback box", { display: "block", width: "100%", minHeight: "44px", padding: "9px", borderRadius: "8px", borderWidth: "1px", borderColor: C.border, background: C.surface }, [t("What worked, what did not?", { fontSize: "10px", color: C.dim })]),
        row("Feedback actions", [t("Anonymous", { fontSize: "8.5px", color: C.dim }), btn("Send feedback", { fontSize: "9.5px", paddingX: "10px", paddingY: "5px" })], { gap: "8px" }),
      ]),
  },
  {
    name: "Booking form",
    build: () =>
      formShell("Booking form", [
        h("Book a call", { fontSize: "13px" }),
        row("Date and time", [field("Date", "12 Dec 2026"), field("Time", "14:30")], { gap: "7px", alignItems: "flex-start" }),
        field("Name", "Hassan"),
        field("Email", "you@example.com"),
        row("Duration", [t("30 minutes · Google Meet", { fontSize: "9px", color: C.dim }), icon("calendar", { width: "11px", height: "11px", color: C.dim })], { gap: "8px" }),
        btn("Confirm booking", { width: "100%", paddingY: "8px" }),
      ]),
  },
  {
    name: "Newsletter form",
    build: () =>
      n("Stack", "Newsletter form", { width: "300px", gap: "7px", padding: "14px", background: C.surface, borderWidth: "1px", borderColor: C.border, borderRadius: "12px" }, [
        row("Newsletter title", [icon("mail", { width: "13px", height: "13px", color: C.muted }), t("One email a month", { fontSize: "10.5px", fontWeight: "600", color: C.text })]),
        t("New templates, new pieces, nothing else.", { fontSize: "9px", color: C.dim }),
        inlineForm("you@example.com", "Subscribe"),
        t("Unsubscribe at any time.", { fontSize: "8px", color: C.dim }),
      ]),
  },
];

/* ----------------------------------------------------------------- filters */

const filterBarShell = (name: string, children: ForgeNode[]) =>
  n("Row", name, { gap: "6px", alignItems: "center", flexWrap: "wrap", width: "330px", padding: "8px", background: C.surface, borderWidth: "1px", borderColor: C.border, borderRadius: "10px" }, children);

const filters = [
  {
    name: "Filter bar",
    build: () => filterBarShell("Filter bar", [
      n("Row", "Search filter", { gap: "6px", alignItems: "center", paddingX: "8px", paddingY: "5px", borderRadius: "7px", borderWidth: "1px", borderColor: C.border, background: C.canvas, width: "fit-content" }, [icon("search", { width: "11px", height: "11px", color: C.dim }), t("Search", { fontSize: "9.5px", color: C.dim })]),
      n("Row", "Status filter", { gap: "6px", alignItems: "center", paddingX: "8px", paddingY: "5px", borderRadius: "7px", borderWidth: "1px", borderColor: C.border, background: C.canvas, width: "fit-content" }, [t("Status", { fontSize: "9.5px", color: C.muted }), icon("chevron-down", { width: "9px", height: "9px", color: C.dim })]),
      n("Row", "Date filter", { gap: "6px", alignItems: "center", paddingX: "8px", paddingY: "5px", borderRadius: "7px", borderWidth: "1px", borderColor: C.border, background: C.canvas, width: "fit-content" }, [icon("calendar", { width: "11px", height: "11px", color: C.dim }), t("Last 30 days", { fontSize: "9.5px", color: C.muted })]),
      row("Filter actions", [t("Reset", { fontSize: "9px", color: C.dim }), btn("Apply", { fontSize: "9.5px", paddingX: "9px", paddingY: "4px" })], { gap: "8px", width: "fit-content" }),
    ]),
  },
  {
    name: "Filter chips",
    build: () => n("Row", "Filter chips", { gap: "5px", alignItems: "center", flexWrap: "wrap", width: "330px" }, [chip("All", true), chip("Published"), chip("Drafts"), chip("Archived"), chip("Mine")]),
  },
  {
    name: "Filter dropdown panel",
    build: () =>
      panel("Filter dropdown", [
        row("Dropdown header", [t("Filter", { fontSize: "10.5px", fontWeight: "600", color: C.text }), icon("close", { width: "11px", height: "11px", color: C.dim })]),
        caption("Status"),
        stack("Status options", [row("Status published", [checkbox(true), t("Published", { fontSize: "9.5px", color: C.muted })], { gap: "7px", justifyContent: "flex-start" }), row("Status draft", [checkbox(true), t("Draft", { fontSize: "9.5px", color: C.muted })], { gap: "7px", justifyContent: "flex-start" }), row("Status archived", [checkbox(false), t("Archived", { fontSize: "9.5px", color: C.muted })], { gap: "7px", justifyContent: "flex-start" })], { gap: "6px" }),
        divider(),
        caption("Owner"),
        row("Owner options", [chip("Anyone", true), chip("Me"), chip("Team")], { gap: "5px", justifyContent: "flex-start" }),
        row("Dropdown actions", [t("Clear", { fontSize: "9px", color: C.dim }), btn("Show 42 results", { fontSize: "9.5px", paddingX: "9px", paddingY: "4px" })], { gap: "8px" }),
      ], { width: "230px", gap: "8px" }),
  },
  {
    name: "Filter sidebar",
    build: () =>
      n("Stack", "Filter sidebar", { width: "180px", gap: "10px", padding: "11px", background: C.surface, borderWidth: "1px", borderColor: C.border, borderRadius: "10px" }, [
        row("Sidebar header", [t("Filters", { fontSize: "10.5px", fontWeight: "600", color: C.text }), t("Clear", { fontSize: "9px", color: C.dim })]),
        divider(),
        stack("Category", [caption("Category"), ...[["Landing pages", true], ["Dashboards", true], ["Chat", false], ["Forms", false]].map(([label, on]) => row(`Category ${label}`, [checkbox(Boolean(on)), t(String(label), { fontSize: "9.5px", color: C.muted })], { gap: "7px", justifyContent: "flex-start" }))], { gap: "6px" }),
        divider(),
        stack("Price", [caption("Price"), row("Price row", [input("Min", { width: "60px", paddingY: "4px", fontSize: "9px" }), t("to", { fontSize: "9px", color: C.dim }), input("Max", { width: "60px", paddingY: "4px", fontSize: "9px" })], { gap: "5px", justifyContent: "flex-start" })], { gap: "6px" }),
        btn("Apply filters", { width: "100%", fontSize: "9.5px", paddingY: "5px" }),
      ]),
  },
  {
    name: "Price range filter",
    build: () =>
      panel("Price range", [
        row("Range header", [t("Price", { fontSize: "10px", fontWeight: "600", color: C.text }), t("$0 – $240", { fontSize: "9px", color: C.dim })]),
        n("Stack", "Range track", { gap: "6px", width: "100%" }, [
          n("Box", "Track", { width: "100%", height: "4px", borderRadius: "999px", background: C.raised }, [n("Box", "Selected range", { width: "58%", height: "100%", marginLeft: "18%", borderRadius: "999px", background: C.accent })]),
          row("Handles", [n("Box", "Handle min", { width: "10px", height: "10px", borderRadius: "999px", background: C.text }), n("Box", "Handle max", { width: "10px", height: "10px", borderRadius: "999px", background: C.text })], { gap: "0px" }),
        ]),
        row("Range inputs", [input("$0", { width: "80px", paddingY: "5px", fontSize: "9.5px" }), input("$240", { width: "80px", paddingY: "5px", fontSize: "9.5px" })], { gap: "6px", justifyContent: "flex-start" }),
      ], { width: "230px", gap: "9px" }),
  },
  {
    name: "Date range filter",
    build: () =>
      panel("Date range", [
        row("Range title", [t("Date range", { fontSize: "10px", fontWeight: "600", color: C.text }), icon("calendar", { width: "11px", height: "11px", color: C.dim })]),
        row("Presets", [chip("Today"), chip("7 days", true), chip("30 days"), chip("Custom")], { gap: "5px", justifyContent: "flex-start", flexWrap: "wrap" }),
        divider(),
        grid("Calendar", ["M", "T", "W", "T", "F", "S", "S"].map((day, index) => t(day, { fontSize: "8.5px", color: C.dim, textAlign: "center" })).concat(
          Array.from({ length: 14 }, (_, index) => n("Box", `Day ${index + 1}`, { display: "flex", alignItems: "center", justifyContent: "center", width: "20px", height: "18px", borderRadius: "5px", background: index >= 4 && index <= 8 ? C.raised : "transparent" }, [t(String(index + 3), { fontSize: "8.5px", color: index >= 4 && index <= 8 ? C.text : C.dim })])),
        ), "7", { gap: "3px" }),
      ], { width: "210px", gap: "8px" }),
  },
  {
    name: "Sort dropdown",
    build: () =>
      panel("Sort dropdown", [
        ...[["Newest first", true], ["Oldest first", false], ["Name A–Z", false], ["Most used", false]].map(([label, active]) =>
          row(`Sort ${label}`, [t(String(label), { fontSize: "9.5px", color: active ? C.text : C.muted, fontWeight: active ? "600" : "500" }), active ? icon("check", { width: "11px", height: "11px", color: C.text }) : n("Box", "Spacer", { width: "11px", height: "11px" })], { gap: "8px" }),
        ),
      ], { width: "190px", gap: "4px", padding: "8px" }),
  },
  {
    name: "Active filters summary",
    build: () =>
      n("Row", "Active filters", { gap: "6px", alignItems: "center", flexWrap: "wrap", width: "330px", paddingX: "9px", paddingY: "7px", background: C.surface, borderWidth: "1px", borderColor: C.border, borderRadius: "9px" }, [
        t("Filters:", { fontSize: "9px", color: C.dim }),
        n("Row", "Active chip", { gap: "5px", alignItems: "center", paddingX: "8px", paddingY: "3px", borderRadius: "999px", background: C.raised, width: "fit-content" }, [t("Published", { fontSize: "9px", color: C.text }), icon("close", { width: "8px", height: "8px", color: C.dim })]),
        n("Row", "Active chip two", { gap: "5px", alignItems: "center", paddingX: "8px", paddingY: "3px", borderRadius: "999px", background: C.raised, width: "fit-content" }, [t("Last 7 days", { fontSize: "9px", color: C.text }), icon("close", { width: "8px", height: "8px", color: C.dim })]),
        t("Clear all", { fontSize: "9px", color: C.muted }),
      ]),
  },
  {
    name: "Saved views",
    build: () =>
      panel("Saved views", [
        row("Views header", [t("Views", { fontSize: "10.5px", fontWeight: "600", color: C.text }), icon("plus", { width: "11px", height: "11px", color: C.dim })]),
        stack("View rows", [row("View all", [row("Label", [icon("list", { width: "11px", height: "11px", color: C.muted }), t("All projects", { fontSize: "9.5px", color: C.text })]), badge("142", { fontSize: "8px" })], { gap: "8px", paddingX: "7px", paddingY: "6px", borderRadius: "7px", background: C.raised }), row("View mine", [row("Label", [icon("user", { width: "11px", height: "11px", color: C.dim }), t("Mine", { fontSize: "9.5px", color: C.muted })]), badge("12", { fontSize: "8px" })], { gap: "8px", paddingX: "7px", paddingY: "6px", borderRadius: "7px" }), row("View archived", [row("Label", [icon("package", { width: "11px", height: "11px", color: C.dim }), t("Archived", { fontSize: "9.5px", color: C.muted })]), badge("3", { fontSize: "8px" })], { gap: "8px", paddingX: "7px", paddingY: "6px", borderRadius: "7px" })], { gap: "2px" }),
      ], { width: "220px", gap: "8px" }),
  },
  {
    name: "Advanced filter builder",
    build: () =>
      panel("Filter builder", [
        row("Builder header", [t("Advanced filter", { fontSize: "10.5px", fontWeight: "600", color: C.text }), badge("AND", { fontSize: "8px" })]),
        stack("Rule rows", [
          row("Rule one", [n("Row", "Field select", { gap: "5px", alignItems: "center", paddingX: "7px", paddingY: "4px", borderRadius: "6px", borderWidth: "1px", borderColor: C.border, width: "fit-content" }, [t("Status", { fontSize: "9px", color: C.text }), icon("chevron-down", { width: "8px", height: "8px", color: C.dim })]), t("is", { fontSize: "9px", color: C.dim }), n("Row", "Value select", { gap: "5px", alignItems: "center", paddingX: "7px", paddingY: "4px", borderRadius: "6px", borderWidth: "1px", borderColor: C.border, width: "fit-content" }, [t("Published", { fontSize: "9px", color: C.text }), icon("chevron-down", { width: "8px", height: "8px", color: C.dim })]), icon("close", { width: "10px", height: "10px", color: C.dim })], { gap: "5px", justifyContent: "flex-start" }),
          row("Rule two", [n("Row", "Field select", { gap: "5px", alignItems: "center", paddingX: "7px", paddingY: "4px", borderRadius: "6px", borderWidth: "1px", borderColor: C.border, width: "fit-content" }, [t("Updated", { fontSize: "9px", color: C.text }), icon("chevron-down", { width: "8px", height: "8px", color: C.dim })]), t("after", { fontSize: "9px", color: C.dim }), n("Row", "Value select", { gap: "5px", alignItems: "center", paddingX: "7px", paddingY: "4px", borderRadius: "6px", borderWidth: "1px", borderColor: C.border, width: "fit-content" }, [t("7 days ago", { fontSize: "9px", color: C.text }), icon("chevron-down", { width: "8px", height: "8px", color: C.dim })]), icon("close", { width: "10px", height: "10px", color: C.dim })], { gap: "5px", justifyContent: "flex-start" }),
        ], { gap: "6px" }),
        row("Builder actions", [row("Add rule", [icon("plus", { width: "10px", height: "10px", color: C.muted }), t("Add rule", { fontSize: "9px", color: C.muted })], { gap: "4px", width: "fit-content" }), btn("Apply", { fontSize: "9.5px", paddingX: "9px", paddingY: "4px" })], { gap: "8px" }),
      ], { width: "310px", gap: "9px" }),
  },
];

/* -------------------------------------------------------------------- auth */

const authShell = (name: string, children: ForgeNode[], style = {}) =>
  panel(name, [
    row("Brand", [
      n("Box", "Brand mark", { display: "flex", alignItems: "center", justifyContent: "center", width: "26px", height: "26px", borderRadius: "8px", background: C.accent }, [t("S", { fontSize: "11px", fontWeight: "700", color: C.onAccent })]),
      t("SDEX Studio", { fontSize: "10.5px", fontWeight: "600", color: C.text }),
    ], { gap: "7px", justifyContent: "center" }),
    ...children,
  ], { width: "280px", gap: "9px", padding: "18px", ...style });

const socialRow = () =>
  row("Social sign in", [
    ghostBtn("Google", { fontSize: "9.5px", paddingX: "9px", paddingY: "6px", flex: "1" }),
    ghostBtn("GitHub", { fontSize: "9.5px", paddingX: "9px", paddingY: "6px", flex: "1" }),
  ], { gap: "6px" });

const auth = [
  {
    name: "Login card",
    build: () =>
      authShell("Login card", [
        stack("Title", [h("Welcome back", { fontSize: "15px", textAlign: "center" }), t("Sign in to keep building.", { fontSize: "9px", color: C.dim, textAlign: "center" })], { gap: "2px", alignItems: "center" }),
        field("Email", "you@example.com"),
        field("Password", "••••••••"),
        row("Remember", [row("Remember box", [checkbox(true), t("Remember me", { fontSize: "9px", color: C.dim })], { gap: "6px", width: "fit-content" }), t("Forgot password?", { fontSize: "9px", color: C.muted })], { gap: "8px" }),
        btn("Sign in", { width: "100%", paddingY: "8px" }),
        row("Divider row", [divider({ flex: "1" }), t("or", { fontSize: "8.5px", color: C.dim }), divider({ flex: "1" })], { gap: "8px" }),
        socialRow(),
      ]),
  },
  {
    name: "Signup card",
    build: () =>
      authShell("Signup card", [
        stack("Title", [h("Create your account", { fontSize: "15px", textAlign: "center" }), t("Free while in beta.", { fontSize: "9px", color: C.dim, textAlign: "center" })], { gap: "2px", alignItems: "center" }),
        socialRow(),
        row("Divider row", [divider({ flex: "1" }), t("or", { fontSize: "8.5px", color: C.dim }), divider({ flex: "1" })], { gap: "8px" }),
        field("Email", "you@example.com"),
        field("Password", "At least 8 characters"),
        btn("Create account", { width: "100%", paddingY: "8px" }),
        t("By continuing you agree to the terms.", { fontSize: "8px", color: C.dim, textAlign: "center" }),
      ]),
  },
  {
    name: "Magic link",
    build: () =>
      authShell("Magic link", [
        n("Box", "Mail icon", { display: "flex", alignItems: "center", justifyContent: "center", width: "36px", height: "36px", borderRadius: "999px", background: C.raised, marginLeft: "auto", marginRight: "auto" }, [icon("mail", { width: "16px", height: "16px", color: C.text })]),
        stack("Copy", [h("Check your email", { fontSize: "14px", textAlign: "center" }), t("We sent a sign-in link to hassan@example.com.", { fontSize: "9px", color: C.dim, textAlign: "center" })], { gap: "3px" }),
        ghostBtn("Open mail app", { width: "100%", paddingY: "7px", fontSize: "9.5px" }),
        t("Resend in 0:42", { fontSize: "8.5px", color: C.dim, textAlign: "center" }),
      ]),
  },
  {
    name: "OTP verification",
    build: () =>
      authShell("OTP verification", [
        stack("Copy", [h("Enter the code", { fontSize: "14px", textAlign: "center" }), t("Six digits sent to +20 109 ••• 4046.", { fontSize: "9px", color: C.dim, textAlign: "center" })], { gap: "3px" }),
        row("OTP boxes", ["4", "8", "1", "2", "", ""].map((digit, index) =>
          n("Box", `Digit ${index + 1}`, { display: "flex", alignItems: "center", justifyContent: "center", width: "34px", height: "38px", borderRadius: "8px", borderWidth: "1px", borderColor: index === 4 ? C.accent : C.border, background: C.surface }, [t(digit || "·", { fontSize: "13px", fontWeight: "600", color: digit ? C.text : C.dim })]),
        ), { gap: "6px", justifyContent: "center" }),
        btn("Verify", { width: "100%", paddingY: "8px" }),
        t("Use a different number", { fontSize: "8.5px", color: C.dim, textAlign: "center" }),
      ]),
  },
  {
    name: "Password reset",
    build: () =>
      authShell("Password reset", [
        stack("Copy", [h("Reset your password", { fontSize: "14px" }), t("We will email you a reset link.", { fontSize: "9px", color: C.dim })], { gap: "2px" }),
        field("Email", "you@example.com"),
        btn("Send reset link", { width: "100%", paddingY: "8px" }),
        row("Back link", [icon("arrow-left", { width: "10px", height: "10px", color: C.dim }), t("Back to sign in", { fontSize: "9px", color: C.muted })], { gap: "5px", justifyContent: "center" }),
      ]),
  },
  {
    name: "SSO buttons",
    build: () =>
      n("Stack", "SSO buttons", { width: "260px", gap: "8px", padding: "14px", background: C.surface, borderWidth: "1px", borderColor: C.border, borderRadius: "12px" }, [
        t("Continue with", { fontSize: "9px", color: C.dim, textAlign: "center" }),
        ...[["Google", "globe"], ["GitHub", "git-branch"], ["Microsoft", "box"], ["Apple", "command"]].map(([label, iconName]) =>
          n("Row", `SSO ${label}`, { gap: "8px", alignItems: "center", justifyContent: "center", paddingX: "10px", paddingY: "8px", borderRadius: "8px", borderWidth: "1px", borderColor: C.border, background: C.canvas, width: "100%" }, [icon(iconName, { width: "12px", height: "12px", color: C.muted }), t(`Continue with ${label}`, { fontSize: "10px", color: C.text })]),
        ),
      ]),
  },
  {
    name: "Split auth screen",
    build: () =>
      n("Row", "Split auth", { gap: "0px", alignItems: "stretch", width: "360px", minHeight: "220px", background: C.surface, borderWidth: "1px", borderColor: C.border, borderRadius: "12px", overflow: "hidden" }, [
        stack("Auth form side", [
          t("SDEX", { fontSize: "10px", fontWeight: "700", letterSpacing: "0.08em", color: C.text }),
          stack("Form", [h("Sign in", { fontSize: "13px" }), field("Email", "you@example.com"), field("Password", "••••••••"), btn("Continue", { width: "100%", fontSize: "9.5px", paddingY: "6px" })], { gap: "7px" }),
        ], { flex: "1", padding: "14px", gap: "14px", justifyContent: "center" }),
        n("Stack", "Auth art side", { gap: "8px", width: "140px", flex: "none", padding: "14px", background: C.canvas, justifyContent: "flex-end", borderLeftWidth: "1px", borderColor: C.line }, [
          n("Box", "Art tile", { width: "100%", height: "80px", borderRadius: "9px", background: C.raised, borderWidth: "1px", borderColor: C.border }),
          t("Build once, swap anything.", { fontSize: "9px", color: C.muted }),
        ]),
      ]),
  },
  {
    name: "Phone login",
    build: () =>
      authShell("Phone login", [
        stack("Copy", [h("Sign in with your phone", { fontSize: "14px" }), t("We text you a six digit code.", { fontSize: "9px", color: C.dim })], { gap: "2px" }),
        n("Row", "Phone row", { gap: "0px", alignItems: "center", width: "100%", borderRadius: "8px", borderWidth: "1px", borderColor: C.border, background: C.surface, paddingX: "9px", paddingY: "7px" }, [
          t("+20", { fontSize: "10px", color: C.muted }),
          divider({ width: "1px", height: "14px", marginLeft: "8px", marginRight: "8px" }),
          t("109 481 4046", { fontSize: "10px", color: C.text, flex: "1" }),
        ]),
        btn("Send code", { width: "100%", paddingY: "8px" }),
        t("Standard message rates apply.", { fontSize: "8px", color: C.dim, textAlign: "center" }),
      ]),
  },
  {
    name: "Terms step",
    build: () =>
      authShell("Terms step", [
        h("Before you start", { fontSize: "13px" }),
        n("Box", "Terms box", { display: "block", width: "100%", height: "86px", overflow: "hidden", padding: "9px", borderRadius: "8px", borderWidth: "1px", borderColor: C.border, background: C.canvas }, [
          stack("Terms copy", [t("1. Your work is yours.", { fontSize: "8.5px", color: C.muted }), t("2. Templates stay licensed to their brands.", { fontSize: "8.5px", color: C.muted }), t("3. Do not resell the library as a library.", { fontSize: "8.5px", color: C.muted })], { gap: "3px" }),
        ]),
        row("Agree row", [checkbox(false), t("I have read and agree", { fontSize: "9px", color: C.dim })], { gap: "7px", justifyContent: "flex-start" }),
        btn("Agree and continue", { width: "100%", paddingY: "8px" }),
      ]),
  },
  {
    name: "Auth error",
    build: () =>
      authShell("Auth error", [
        stack("Copy", [h("That link expired", { fontSize: "14px" }), t("Sign-in links last 15 minutes. Ask for a new one.", { fontSize: "9px", color: C.dim })], { gap: "2px" }),
        n("Row", "Error banner", { gap: "7px", alignItems: "center", padding: "8px", borderRadius: "8px", borderWidth: "1px", borderColor: C.red, background: C.canvas, width: "100%" }, [icon("alert-circle", { width: "12px", height: "12px", color: C.red }), t("Code 401 · link expired", { fontSize: "9px", color: C.muted })]),
        btn("Send a new link", { width: "100%", paddingY: "8px" }),
        ghostBtn("Use a password instead", { width: "100%", fontSize: "9.5px", paddingY: "6px" }),
      ]),
  },
];

export const formsKind = { id: "forms", name: "Forms", blurb: "Complete forms: signup, contact, address, payment, survey and booking.", variants: variants("forms", forms) };
export const filtersKind = { id: "filters", name: "Filters", blurb: "Filter bars, panels, ranges, saved views and rule builders.", variants: variants("filters", filters) };
export const authKind = { id: "auth", name: "Sign-in screens", blurb: "Login, signup, codes, resets and social sign-in.", variants: variants("auth", auth) };
