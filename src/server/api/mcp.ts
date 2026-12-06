import { renderHtml } from "@/lib/render-html";
import { applyPlatform } from "@/lib/server/api";
import { composeSite } from "@/lib/ast/compose-sections";
import { put as blobPut, get as blobGet, list as blobList } from "@/lib/server/storage";
import { listMembers, writeProject, createProject, createWorkspace, authorize, hydrate, getProject, addMember, trashProject, restoreProject, snapshot, newId, newKey, hashSecret, type ApiProject, flushProject } from "@/lib/server/store";
import { accountOf, accountProjects, duplicateProject } from "@/lib/server/account";
import { put } from "@/lib/server/storage";
import { sniffImage, type ImageExt } from "@/lib/server/imagecheck";
import { sanitizeNode, validateNode } from "@/lib/ast/validate";
import { readJson, authReq, createBlocked, agentLimited, clientFingerprint, sandboxCreateBlocked } from "@/lib/server/guard";
import { origin, CORS } from "@/lib/server/oauth";
import { shareUrl } from "@/lib/share";
import { NextResponse } from "next/server";
import { AGENT_DOCS } from "@/lib/agentDocs";
import { capabilitiesDoc } from "@/lib/capabilities";
import { countNodes } from "@/lib/ast/ops";
import { runEnvTool } from "@/lib/server/envMcp";
import { addNode, deleteNode, describeComponents, exportFiles, patchNode, replaceAst, view, libraryIndex, listTemplates, publicTemplateSections } from "@/lib/server/api";

/**
 * Model Context Protocol server (Streamable HTTP, JSON-RPC 2.0).
 * Auth: Authorization: Bearer <project key>. The project id is the "project" query parameter.
 */
const TOOLS = [
  { name: "describe_capabilities", description: "Call this first. Says which parts of the platform are real and which are simulated, display-only or not connected.", inputSchema: { type: "object", properties: {} } },
  { name: "read_docs", description: "Read BEFORE building anything. The full agent guide: the 16 node types, visual system, layout patterns (navbar, hero, pricing, dashboard, auth, settings), the A-to-Z platform checklist, copy-paste JSON structures and do/don't rules. Following it is how you produce a polished, complete result.", inputSchema: { type: "object", properties: {} } },
  { name: "list_components", description: "List the ONLY element types you may use (Page, Section, Box, Row, Stack, Grid, Card, Text, Heading, Button, Badge, Input, Image, Icon, Character, Divider) with default props and styles. Do not invent other types.", inputSchema: { type: "object", properties: {} } },
  { name: "get_project", description: "Get the full JSON tree and node count. Call it after your last write and report the real count to the user: describing a design is not building it. On a big tree pass outline:true for the compact id/type/name tree - much faster over slow connections.", inputSchema: { type: "object", properties: { outline: { type: "boolean", description: "Return only id, type, name and short text per node. Use on big projects." } } } },
  { name: "add_node", description: "Add an element. node = {type, name, props, style, children}. Omit parentId to add to the page root. Interactivity is set through props (view, go, toggle, set, showIf, chat, feed, sendFeed): read_docs section 9b.", inputSchema: { type: "object", properties: { parentId: { type: "string" }, index: { type: "number" }, node: { type: "object" } }, required: ["node"] } },
  { name: "update_node", description: "Merge props and style into an existing node by id. Also how you wire behavior: props.go navigates to a screen, props.view shows a node on one screen, props.toggle/set/showIf drive tabs and menus (see read_docs section 9b).", inputSchema: { type: "object", properties: { nodeId: { type: "string" }, name: { type: "string" }, props: { type: "object" }, style: { type: "object" } }, required: ["nodeId"] } },
  { name: "remove_node", description: "Delete a node by id.", inputSchema: { type: "object", properties: { nodeId: { type: "string" } }, required: ["nodeId"] } },
  { name: "replace_project", description: "Advanced, last resort: replace the whole page tree with a JSON tree you supply. Do not hand-author trees to build a platform: use build_platform, add_block, add_template_section and the editing commands instead. Verify with get_project afterwards.", inputSchema: { type: "object", properties: { ast: { type: "object" } }, required: ["ast"] } },
  { name: "rename_project", description: "Rename the project (shown in the user's My projects list). Give it the name of what you built, for example the product name.", inputSchema: { type: "object", properties: { name: { type: "string" } }, required: ["name"] } },
  { name: "compose_page", description: "ONE CALL FROM NOTHING TO A WHOLE MULTI-PAGE SITE. Give a templateId from list_templates and a brand name: it creates the project, lays down the template family's chrome and home page, then adds every other screen the family has as its own page, with the navigation wired so the links work and one brand applied across all of it. Nav labels reuse the donor template's own link wording where it has one, and only fall back to the screen name when it does not. Optional: screens (array of page names to include, default all), brand, templateId. Returns projectId, projectKey, node count, the page list and the live preview URL. Use this instead of composing page by page when the ask is a whole site." , inputSchema: { type: "object", properties: { templateId: { type: "string", description: "Template family to build from (an id from list_templates)." }, brand: { type: "string", description: "Your product name. Replaces the donor brand everywhere." }, screens: { type: "array", items: { type: "string" }, description: "Optional page names to include. Omit for every screen in the family." }, name: { type: "string", description: "Project name in the user's list." } }, required: ["templateId"] } },
  { name: "compose", description: "BUILD BY COMPOSING, ONE CALL. Assemble a platform from existing parts. base = templateId to start from (list_templates). parts = [{templateId OR projectId+projectKey, section, as?, link?, intoScreen?, parentId?, index?}]: each part is copied from a template or one of your own projects. Use list_template_sections {templateId|projectId} first to see part names (chrome like 'Navigation'/'Footer' swaps the base's in place, 'menu' = a whole screen, 'home/Hero' = one section). A whole screen gets its own view name (as) and, with link:'Label', a nav link. Sections land in intoScreen (default home). brand = your product name (replaces the base's brand text everywhere, any language). replace = [{find, replace}], recolor = [{from, to}] hex swaps. Returns compact ids, not the tree. Then render_preview each screen.", inputSchema: { type: "object", properties: { base: { type: "string" }, brand: { type: "string" }, parts: { type: "array", items: { type: "object", properties: { templateId: { type: "string" }, projectId: { type: "string" }, projectKey: { type: "string" }, section: { type: "string" }, as: { type: "string" }, link: { type: "string" }, intoScreen: { type: "string" }, parentId: { type: "string" }, index: { type: "number" } } } }, replace: { type: "array", items: { type: "object" } }, recolor: { type: "array", items: { type: "object" } } } } },
  { name: "build_platform", description: "FASTEST START. Builds a whole site, not one page: four to five pages for the kind of business you name, each composed from the section kit, with a nav, a footer and every link pointing at a page that exists. Replaces the project with a complete, professionally styled multi-screen platform in ONE call, with working navigation, in a full palette (12 palettes: 6 dark, 6 light) tinted by your accent color. Screens and sections follow the industry: saas gets Home, Pricing, Sign in, Sign up, Dashboard, Projects, Settings; restaurant gets Home, Menu, Gallery, About, Contact with dish grids, gallery and reservations; store gets Home, Shop, About, Contact with product grids; devtool gets Home, Pricing, Docs with a code window and install steps. Set industry, or omit to infer from the product name. Every call produces a DIFFERENT product: palette, section SET (not just order), type pairing, copy tone and hero treatment all vary with the product name unless you set palette, look, tone, font, hero or layout yourself. Only name is required; pass tagline, description, accent (#rrggbb), mode (dark|light), features (3 of {title, body}), stats (4 of {value, label}), plans (3 of {name, price, per, features[]}), testimonials (3 of {name, role, quote}), logos (5 names), projects (6 names) to make it yours. Then call render_preview, then tweak with update_node.", inputSchema: { type: "object", properties: { name: { type: "string" }, tagline: { type: "string" }, description: { type: "string" }, accent: { type: "string" }, mode: { type: "string", enum: ["dark", "light"] }, features: { type: "array", items: { type: "object" } }, stats: { type: "array", items: { type: "object" } }, plans: { type: "array", items: { type: "object" } }, testimonials: { type: "array", items: { type: "object" } }, logos: { type: "array", items: { type: "string" } }, projects: { type: "array", items: { type: "string" } }, hero: { type: "string", enum: ["center", "split"], description: "Hero layout. Omit to vary by product name." }, font: { type: "string", enum: ["sans", "grotesk", "serif", "mono", "rounded", "playfair", "sora", "outfit", "manrope"] }, radius: { type: "string", enum: ["sharp", "soft", "round"] }, look: { type: "string", enum: ["editorial", "studio", "terminal", "friendly", "bold"], description: "A ready look bundle (palette, hero, type, corners, spacing, tone, section set). Explicit options override it." }, palette: { type: "string", enum: ["midnight", "graphite", "forest", "plum", "ember", "ocean", "paper", "cream", "mint", "blush", "slate", "mono"], description: "Full palette, not just an accent. Implies dark or light. Omit to vary by product name." }, tone: { type: "string", enum: ["plain", "playful", "formal", "bold", "editorial", "technical"], description: "Copy tone for the default marketing text. Your own strings always win." }, hero_visual: { type: "string", enum: ["window", "none"], description: "Keep the framed product window in the hero, or drop it for a type-only hero." }, features_layout: { type: "string", enum: ["cards", "rows", "bento"] }, quotes_layout: { type: "string", enum: ["grid", "feature"] }, hero_style: { type: "string", enum: ["glow", "plain", "left"] }, density: { type: "string", enum: ["compact", "normal", "airy"] }, layout: { type: "array", items: { type: "string" }, description: "Home section order, any of hero, logos, features, spotlight, stats, steps, statement, testimonials, pricing, faq, newsletter, cta. Omit to vary by name." }, industry: { type: "string", enum: ["auto", "saas", "restaurant", "store", "devtool"], description: "Industry bundle with its own screens, sections and copy. restaurant: home, menu, gallery, about, contact. store: home, shop, about, contact. devtool: home, pricing, docs. saas forces the app platform. Omit to infer from the product name and description." }, images: { type: "array", items: { type: "string" }, description: "Real image URLs (https) for hero, gallery, dishes and products. Rendered as real photos." }, items: { type: "array", items: { type: "object" }, description: "Menu dishes (restaurant) or products (store): [{title, body, price}]." } }, required: ["name"] } },
  { name: "render_preview", description: "Render one screen of the project as a static HTML page (inline styles, no scripts). Pass screen (a view id such as home, pricing, dashboard) to pick it; omit for the start screen. Save the result to a .html file and open it in a browser or screenshot tool to SEE your work, then adjust spacing, type and color and render again. Call it after every change that matters.", inputSchema: { type: "object", properties: { screen: { type: "string" } } } },
  { name: "export_code", description: "Export the project as React, TypeScript and Tailwind files.", inputSchema: { type: "object", properties: {} } },
];

import { opTools, OPS } from "@/lib/server/opsDocs";
import { machineTools, runMachineTool } from "@/lib/server/machineMcp";
import { claimTask, createTask, getTask, listTasks, ownedBy, sameKey, saveTask, taskStats, type TaskStep } from "@/lib/server/tasks";
import { getMachine, hydrateMachine } from "@/lib/server/machine";
import { runOp, viewOutline } from "@/lib/server/api";
import { readClaim, readSession, writeSession, withVersion, newVersionId } from "@/lib/server/sessions";
import { importRepo, readImportedFileById, readImportedFileFrom } from "@/lib/server/importProject";
import { parseTemplateFile } from "@/lib/ast/templates/from-file";
(TOOLS as unknown[]).push(...opTools());
const TARGET = { projectId: { type: "string", description: "Optional. Id of a project made with create_project. Use with projectKey to work on it instead of the connected project." }, projectKey: { type: "string", description: "Optional. Key returned by create_project." } };
TOOLS.forEach((t) => { if (!["describe_capabilities", "read_docs", "list_components"].includes(t.name)) (t.inputSchema as { properties: Record<string, unknown> }).properties = { ...(t.inputSchema as { properties: Record<string, unknown> }).properties, ...TARGET }; });
(TOOLS as unknown[]).push(
  { name: "task_create", description: "Post a task in words for an outside agent to do. Returns the task id and a real workspace (machineId + machineKey) it will work in. The task waits until an agent claims it.", inputSchema: { type: "object", properties: { task: { type: "string" }, name: { type: "string" } }, required: ["task"] } },
  { name: "task_claim", description: "Claim the oldest waiting task. Returns the task text, its workspace credentials and the machine tools to use. Returns null when nothing is waiting.", inputSchema: { type: "object", properties: { agent: { type: "string", description: "Who is claiming, for example codex or claude." } } } },
  { name: "task_report", description: "Report what you did on a claimed task: status (done or failed), a summary, and optionally the steps. If you omit steps, the platform reports the real transcript from the workspace. Pass the machineKey you got from task_claim.", inputSchema: { type: "object", properties: { taskId: { type: "string" }, machineKey: { type: "string", description: "The machineKey from task_claim." }, status: { type: "string", enum: ["done", "failed"] }, summary: { type: "string" }, steps: { type: "array", items: { type: "object" } } }, required: ["taskId"] } },
  { name: "task_list", description: "Every task with its real status, who claimed it, and how many steps it recorded. Also returns the counts the product screens show.", inputSchema: { type: "object", properties: {} } },
);
(TOOLS as unknown[]).push(
  { name: "env_create", description: "Create an environment: a real Linux workspace plus one shared transcript. Returns envId and envKey (the owner key). The person opens it at /studio.", inputSchema: { type: "object", properties: { name: { type: "string" } } } },
  { name: "env_attach", description: "Mint a token for one agent on an environment (owner key required). That agent then claims turns with env_turns and works with env_act. One agent, one token.", inputSchema: { type: "object", properties: { envId: { type: "string" }, token: { type: "string", description: "The environment owner key (envKey) for this call." }, name: { type: "string", description: "The agent's name, for example codex." } }, required: ["envId", "token"] } },
  { name: "env_turns", description: "Claim the next turn the person typed in an environment. Returns the turn text or null when nothing is waiting. Work with env_act, then close with env_report.", inputSchema: { type: "object", properties: { envId: { type: "string" }, token: { type: "string", description: "The agent token from env_attach." } }, required: ["envId", "token"] } },
  { name: "env_act", description: "Do real work in an environment, and it lands in the person's chat: op exec {cmd}, write {files:[{path,content}]}, read {path}, list {path?}, serve {port?,cmd?}, say {text}.", inputSchema: { type: "object", properties: { envId: { type: "string" }, token: { type: "string" }, op: { type: "string", enum: ["exec", "write", "read", "list", "serve", "say"] }, cmd: { type: "string" }, files: { type: "array", items: { type: "object" } }, path: { type: "string" }, port: { type: "number" }, text: { type: "string" } }, required: ["envId", "token", "op"] } },
  { name: "env_report", description: "Close a claimed turn with what actually happened. The person sees the summary in the chat.", inputSchema: { type: "object", properties: { envId: { type: "string" }, token: { type: "string" }, turnId: { type: "string" }, status: { type: "string", enum: ["done", "failed"] }, summary: { type: "string" } }, required: ["envId", "token", "turnId"] } },
  { name: "env_state", description: "Read an environment: its turns, attached agents, counts, and transcript events after a sequence number.", inputSchema: { type: "object", properties: { envId: { type: "string" }, token: { type: "string" }, after: { type: "number" } }, required: ["envId", "token"] } },
);
(TOOLS as unknown[]).push({ name: "create_project", description: "Create a NEW empty project (or one from an ast you pass) without touching the connected project. Returns projectId and projectKey. Then pass both on later tool calls to build it. Use this to start fresh instead of replace_project on an existing project.", inputSchema: { type: "object", properties: { name: { type: "string" }, ast: { type: "object" } } } });
const idProp = { projectId: { type: "string" } };
const REV_TOOLS = [
  { name: "list_revisions", description: "List saved earlier versions of the project (kept before every replace_project and remove_node).", inputSchema: { type: "object", properties: { ...TARGET } } },
  { name: "restore_revision", description: "Put a saved earlier version back (the current tree is saved first, so this is undoable).", inputSchema: { type: "object", properties: { rev: { type: "number" }, ...TARGET }, required: ["rev"] } },
];
const WS_TOOLS = [...REV_TOOLS];

/**
 * The account tools. A person's Projects panel has these: their list, a trash, duplicate, rename,
 * delete, restore, and a share link. Every connection gets them, scoped to the account its key
 * belongs to and to nothing outside it.
 */
const ACCOUNT_TOOLS = [
  { name: "blob_report", description: "Diagnostic only: total storage size, the largest objects, and a write/read probe with the raw error text. Used to find out why storage stopped accepting writes.", inputSchema: { type: "object", properties: {} } },
  { name: "list_projects", description: "List every project in this account, newest first, with node counts. This connection reaches the whole account, like the owner, and nothing outside it. Then pass projectId and projectKey on later calls to work on one.", inputSchema: { type: "object", properties: {} } },
  { name: "list_trash", description: "List the projects in this account that were deleted and can be restored.", inputSchema: { type: "object", properties: {} } },
  { name: "delete_project", description: "Move a project to the trash, the editor's delete. Nothing is erased: restore_project brings it back.", inputSchema: { type: "object", properties: idProp, required: ["projectId"] } },
  { name: "restore_project", description: "Restore a project from the trash.", inputSchema: { type: "object", properties: idProp, required: ["projectId"] } },
  { name: "duplicate_project", description: "Copy a project's whole tree into a new project in this account, the editor's Duplicate. Returns the new projectId and its key.", inputSchema: { type: "object", properties: { ...idProp, name: { type: "string", description: "Name for the copy. Defaults to '<name> copy'." } } } },
  { name: "share_project", description: "The read-only link to a project: it opens the built site with no key and no sign-in. Pass rotate:true to retire the current link and mint a new one.", inputSchema: { type: "object", properties: { ...idProp, rotate: { type: "boolean", description: "Mint a new link and retire the old one." } } } },
  { name: "create_key", description: "Mint an agent key for a project that already exists in this account, the Agents panel's Create API key. Use it when you are acting on someone else's project and hold only the account key. The key is shown once and any earlier key for that project stops working.", inputSchema: { type: "object", properties: idProp, required: ["projectId"] } },
  { name: "upload_image", description: "Store an image and get back a URL to use as an Image node's props.src. Send data as base64 (or a data: URL) and the mimeType: image/png, image/jpeg, image/webp or image/gif, under 4 MB. This is the editor's own upload, so the file is served back from the same place.", inputSchema: { type: "object", properties: { data: { type: "string", description: "Base64 bytes, or a data: URL." }, mimeType: { type: "string", description: "image/png, image/jpeg, image/webp or image/gif." } }, required: ["data"] } },
];
(TOOLS as unknown[]).push(...ACCOUNT_TOOLS);

/**
 * Bringing a project in, and the checkpoints a person names. Both are editor screens: the Import
 * dialog (a repository URL, a .sdex template file) and the Versions panel (Save version, Restore).
 */
const IMPORT_TOOLS = [
  { name: "import_repo", description: "Import a project from a repository URL, the Import dialog's repository source: it clones the repository into this server and returns the file list, the framework its own config names and the package manager it was written with. Read a file with import_read. A folder on the person's own machine is not reachable from here, and that is the one source left out.", inputSchema: { type: "object", properties: { url: { type: "string", description: "https:// or git@ clone URL." }, branch: { type: "string", description: "Branch to clone. Defaults to the repository's default branch." } }, required: ["url"] } },
  { name: "import_read", description: "Read one file from a repository you imported with import_repo: pass the dir it returned and a path from its file list. Files over 400 KB are refused.", inputSchema: { type: "object", properties: { dir: { type: "string", description: "The dir import_repo returned." }, file: { type: "string", description: "A path from that import's file list." } }, required: ["dir", "file"] } },
  { name: "import_template", description: "Open a .sdex template file: the JSON the gallery's Download writes, format sdex-studio/template. Send the file's own text as data. By default it becomes a new project in this account and you get its projectId and key, which is what the import dialog does; pass replace:true to put its tree into the connected project instead, with the previous tree saved first.", inputSchema: { type: "object", properties: { data: { type: "string", description: "The template file's text, or base64 of it." }, name: { type: "string", description: "Name for the new project. Defaults to the name in the file." }, replace: { type: "boolean", description: "Put the tree into the connected project instead of creating a new one." } }, required: ["data"] } },
];
const VERSION_TOOLS = [
  { name: "save_version", description: "Save a named version of the project, the Versions panel's Save version. It is kept on the project, and it also lands in the person's Versions panel when their editor is connected to this project.", inputSchema: { type: "object", properties: { name: { type: "string", description: "A name for the checkpoint." } }, required: ["name"] } },
  { name: "list_versions", description: "List the named versions of this project, newest first, with id, name, when and node count, plus any saved in the person's editor session when one is connected. These are the named checkpoints; list_revisions is the automatic history.", inputSchema: { type: "object", properties: {} } },
  { name: "restore_version", description: "Put a named version back into the project, the Versions panel's Restore. Pass its versionId (or its name). The tree before the restore is saved, so undo puts it back.", inputSchema: { type: "object", properties: { versionId: { type: "string", description: "From list_versions." }, name: { type: "string", description: "Or the version's name." } } } },
];
(TOOLS as unknown[]).push(...IMPORT_TOOLS, ...VERSION_TOOLS);
// The path from nothing to a built project, in the order an agent needs it. Clients that show a
// shortened, paginated or truncated tool list still get the whole start-to-finish path first.
const FIRST_TOOLS = ["describe_capabilities", "read_docs", "list_components", "list_projects", "library_index", "list_piece_kinds", "list_pieces", "list_templates", "list_template_sections", "pull_part", "create_project", "start_platform", "build_platform", "compose_page", "compose", "get_project", "render_preview", "export_code"];
const orderedTools = (extra: unknown[]) => {
  const seen = new Set<string>();
  const all = ([...TOOLS, ...extra] as { name: string }[]).filter((t) => (seen.has(t.name) ? false : (seen.add(t.name), true)));
  const head = FIRST_TOOLS.map((n) => all.find((t) => t.name === n)).filter(Boolean) as { name: string }[];
  return [...head, ...all.filter((t) => !FIRST_TOOLS.includes(t.name))];
};
{
  const bp = (TOOLS as { name: string; inputSchema: unknown }[]).find((t) => t.name === "build_platform");
  if (bp) (TOOLS as unknown[]).push({ name: "start_platform", description: "FROM NOTHING TO A BUILT PLATFORM IN ONE CALL: creates a new project, builds a complete multi-screen platform into it, and returns projectId, projectKey and the screens. Use this when you have no project yet - no separate create_project call, no session, no key needed. Takes the same options as build_platform (name is required). Then pass projectId and projectKey as extra arguments on update_node, get_project, render_preview, export_code and the other project tools.", inputSchema: bp.inputSchema });
}

// Library discovery and part-taking: the agent-facing surface for the 249-template library.
const LIB_TOOLS = [
  { name: "library_index", description: "WHAT IS IN THE LIBRARY, in one small answer: how many templates, the categories with their counts, and a few example ids per category. Call this first when you do not know what the library holds, then page with list_templates.", inputSchema: { type: "object", properties: {} } },
  { name: "pull_part", description: "COPY ONE PART from any template (or any of your projects) into your project, keeping YOUR theme: colors are restyled to the destination palette and type, so parts from different brands come out consistent. part is a name from list_template_sections (or an index). into names the screen a section lands in (default home); as names a new screen when the part is a whole screen; parentId and index place it exactly. Returns the new node ids.", inputSchema: { type: "object", properties: { templateId: { type: "string", description: "Template the part comes from (from list_templates)." }, donorProjectId: { type: "string", description: "Or a donor project's id." }, donorProjectKey: { type: "string", description: "The donor project's key." }, projectId: { type: "string", description: "The project you are building into." }, projectKey: { type: "string" }, part: { type: ["string", "number"] }, section: { type: ["string", "number"], description: "Alias of part." }, into: { type: "string" }, intoScreen: { type: "string", description: "Alias of into." }, as: { type: "string" }, parentId: { type: "string" }, index: { type: "number" }, restyle: { type: "boolean" } } } },
];
(TOOLS as unknown[]).push(...LIB_TOOLS);
(TOOLS as unknown[]).push(...machineTools());
(TOOLS as unknown[]).push(
  { name: "session_read", description: "Read the work sitting in the person's own editor: the projects open there with node counts, which one is active, and their saved versions. Works when the person has connected their editor to this project (one paste, in the editor's Agents screen). Call it before writing so you edit what is actually there.", inputSchema: { type: "object", properties: { ...TARGET } } },
  { name: "session_write", description: "Write into the person's editor: replace one of their projects' whole tree, or add a new project to their editor. It appears in their editor within a few seconds. Pass rev from session_read so you never overwrite an edit they made after you read. Pass sessionProjectId to pick the project, or name to add a new one.", inputSchema: { type: "object", properties: { ...TARGET, sessionProjectId: { type: "string", description: "Id of the project in the person's editor to replace (from session_read)." }, name: { type: "string", description: "Name for the project. Required when adding a new one." }, ast: { type: "object", description: "The full tree to write." }, rev: { type: "number", description: "The revision you read. The write is refused if the editor has moved on." } }, required: ["ast"] } },
);
(TOOLS as unknown[]).push({
  name: "lint",
  description: "Check a project for the defects a screenshot would catch and a tree cannot: a Box holding text it will not render, a button or pill that stretches to fill its column or breaks its label, a Row whose flex split was not honoured, long copy in a narrow column, donor names, empty text and images with no src. Returns {clean, warningCounts, warnings:[{rule, nodeId, detail, fix}]}. Call it after any build, before you screenshot.",
  inputSchema: { type: "object", properties: { ...TARGET } },
});
const rpc = (id: unknown, result: unknown) => NextResponse.json({ jsonrpc: "2.0", id, result }, { headers: CORS });
/** A project created by an agent that holds no key yet still needs an account, or it could never list itself again. */
async function newAccountFor(project: ApiProject, fingerprint: string): Promise<{ accountId?: string; accountKey?: string }> {
  try {
    const made = await createWorkspace(fingerprint);
    if (addMember(made.workspace.id, project.id)) return { accountId: made.workspace.id, accountKey: made.key };
  } catch { /* it stays a standalone project; list_projects says so */ }
  return {};
}
const rpcErr = (id: unknown, code: number, message: string) => NextResponse.json({ jsonrpc: "2.0", id, error: { code, message } });
const text = (value: unknown, isError = false) => ({ content: [{ type: "text", text: typeof value === "string" ? value : JSON.stringify(value) }], isError });

const pageSlug = (name: string) =>
  name.toLowerCase().replace(/\s*screen\s*$/, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "page";
const normLabel = (v: string) => v.toLowerCase().replace(/[^a-z0-9]/g, "");
const titleLabel = (name: string) =>
  name.replace(/\s*screen\s*$/i, "").trim().replace(/\b[a-z]/g, (m) => m.toUpperCase());

/** Link texts already present in the donor's navigation, so a composed site keeps the wording its designer used. */
function collectNavLabels(ast: unknown): string[] {
  const out: string[] = [];
  const walk = (n: Record<string, unknown> | null | undefined, inNav: boolean) => {
    if (!n) return;
    const name = String(n.name ?? "");
    const isNav = inNav || /nav|header|menu/i.test(name);
    const props = (n.props ?? {}) as Record<string, unknown>;
    if (isNav && String(n.type) === "Text") {
      const t = String(props.text ?? "").trim();
      if (t && t.length < 40 && !out.includes(t)) out.push(t);
    }
    for (const c of ((n.children ?? []) as Record<string, unknown>[])) walk(c, isNav);
  };
  walk(ast as Record<string, unknown>, false);
  return out;
}

function navLabelFor(labels: string[], slug: string, partName: string): string {
  const want = normLabel(slug);
  const hit = labels.find((l) => {
    const n = normLabel(l);
    return n === want || (n.length > 2 && (n.includes(want) || want.includes(n)));
  });
  return hit ?? titleLabel(partName);
}

/**
 * compose_page: one call from nothing to a whole multi-page site built from a template family.
 * Base compose lays down chrome plus the home page, then every other screen part in the family is
 * added as its own view, with nav links matched to the donor's own wording first.
 */
async function composePage(p: ApiProject, a: Record<string, unknown>, fallbackName: string) {
  const tid = String(a.templateId ?? a.template ?? "").trim();
  if (!tid) return { ok: false as const, status: 400, error: "compose_page needs templateId (see list_templates)" };
  const brand = String(a.brand ?? fallbackName).trim() || fallbackName;
  let secs: unknown;
  try {
    secs = await publicTemplateSections(tid);
  } catch (e) {
    return { ok: false as const, status: 400, error: `unknown templateId "${tid}". Call list_templates for valid ids.` };
  }
  const allParts = ((secs as { parts?: { name: string; kind: string }[] })?.parts ?? []);
  const screenParts = allParts.filter((pt) => pt && pt.kind === "screen" && pt.name);
  const base = await runOp(p, "compose", { base: tid, brand });
  if (!base.ok) return { ok: false as const, status: base.status, error: `base: ${base.error}` };
  const live = getProject(p.id);
  const labels = live ? collectNavLabels(live.ast) : [];
  // The base template already brings its whole family in as views; only add screens it does not have.
  const have = new Set<string>();
  const seen = (n: Record<string, unknown> | null | undefined) => {
    if (!n) return;
    const nm = String(n.name ?? "");
    if (/\bscreen\s*$/i.test(nm)) have.add(pageSlug(nm));
    for (const c of ((n.children ?? []) as Record<string, unknown>[])) seen(c);
  };
  seen(live?.ast as unknown as Record<string, unknown>);
  const wanted = screenParts.filter((pt) => !have.has(pageSlug(pt.name)));
  if (!wanted.length) {
    const finished = await finishSite(p);
    const cur = getProject(p.id);
    const pages = [...have].filter((v) => v && v !== "page");
    return { ok: true as const, data: { ...(base.data as Record<string, unknown>), nodes: cur ? countNodes(cur.ast) : (base.data as { nodes?: number }).nodes, pages, finished, composed: "base family already carries every screen" } };
  }
  const parts = wanted.map((pt) => ({
    templateId: tid,
    section: pt.name,
    as: pageSlug(pt.name),
    link: navLabelFor(labels, pageSlug(pt.name), pt.name),
  }));
  const rest = await runOp(p, "compose", { parts, brand });
  if (!rest.ok) return { ok: false as const, status: rest.status, error: `screens: ${rest.error}` };
  const finished = await finishSite(p);
  const cur = getProject(p.id);
  const allPages = [...have, ...wanted.map((pt) => pageSlug(pt.name))].filter((v) => v && v !== "page");
  return { ok: true as const, data: { ...(rest.data as Record<string, unknown>), nodes: cur ? countNodes(cur.ast) : (rest.data as { nodes?: number }).nodes, pages: allPages, links: parts.map((x) => x.link), finished } };
}


/** Give every node an id. An agent handing over a tree should never lose a call because a child had none. */
function withIds<T>(node: T): T {
  let n = 0;
  const walk = (x: Record<string, unknown>) => {
    if (!x || typeof x !== "object") return;
    if (!x.id || typeof x.id !== "string") x.id = `n_${Date.now().toString(36)}${(n++).toString(36)}${Math.random().toString(36).slice(2, 6)}`;
    for (const c of ((x.children ?? []) as Record<string, unknown>[])) walk(c);
  };
  walk(node as Record<string, unknown>);
  return node;
}

/** Post-build verification: what an agent cannot see for itself. */
function verifyProject(ast: unknown, brand: string) {
  const warnings: { rule: string; nodeId?: string; detail: string; fix: string }[] = [];
  let nodes = 0;
  let text = 0;
  const pages = new Set<string>();
  const brandLower = brand.trim().toLowerCase();
  const walk = (n: Record<string, unknown> | null | undefined) => {
    if (!n) return;
    nodes += 1;
    const name = String(n.name ?? "");
    const props = (n.props ?? {}) as Record<string, unknown>;
    const style = (n.style ?? {}) as Record<string, unknown>;
    if (/\bscreen\s*$/i.test(name)) pages.add(pageSlug(name));
    if (brandLower && /claude|linear|stripe|vercel/i.test(name) && !name.toLowerCase().includes(brandLower))
      warnings.push({ rule: "donor-name", nodeId: String(n.id ?? ""), detail: `layer "${name}" is still named after the donor`, fix: "rename with update_node name, or compose_page with brand" });
    if (String(n.type) === "Text") {
      text += 1;
      const value = String(props.text ?? "").trim();
      if (!value) warnings.push({ rule: "empty-text", nodeId: String(n.id ?? ""), detail: `text node "${name}" has no copy`, fix: "update_node with props.text, or remove_node" });
      if (brandLower && /claude|linear|stripe|vercel/i.test(value) && !value.toLowerCase().includes(brandLower))
        warnings.push({ rule: "donor-brand", nodeId: String(n.id ?? ""), detail: `"${value.slice(0, 40)}" still names another brand`, fix: "update_node with props.text, or compose_page with brand" });
    }

    // A Box has no text of its own: props.text on a Box renders nothing at all.
    if (String(n.type) === "Box" && String(props.text ?? "").trim()) {
      const kids = ((n.children ?? []) as Record<string, unknown>[]);
      const hasText = kids.some((c) => String(c.type) === "Text" && String((c.props as Record<string, unknown>)?.text ?? "").trim());
      if (!hasText) warnings.push({ rule: "box-text", nodeId: String(n.id ?? ""), detail: `Box "${name}" carries props.text, which a Box does not render, and has no Text child`, fix: "add a Text child with that string, or change the node to type Text" });
    }
    // A Button, or a pill-shaped Text, inside a column stretches to the full width unless it opts out.
    const looksLikePill = String(n.type) === "Text" && (style.background || style.backgroundColor) && /999|pill|badge/i.test(`${String(style.borderRadius ?? "")} ${name}`);
    if (String(n.type) === "Button" || looksLikePill) {
      const noAlign = !style.alignSelf && !style.width && !style.maxWidth;
      if (noAlign) warnings.push({ rule: "control-stretch", nodeId: String(n.id ?? ""), detail: `${String(n.type)} "${String(props.text ?? name).slice(0, 24)}" has no alignSelf or width, so it fills its column instead of hugging its label`, fix: 'add style.alignSelf:"flex-start" (and width:"auto" for a Button)' });
      if (String(n.type) === "Button" && !style.whiteSpace) warnings.push({ rule: "control-wrap", nodeId: String(n.id ?? ""), detail: `Button "${String(props.text ?? name).slice(0, 24)}" has no whiteSpace, so a narrow slot breaks its label across two lines`, fix: 'add style.whiteSpace:"nowrap"' });
    }
    if (String(n.type) === "Image") {
      const src = String(props.src ?? props.url ?? "");
      if (!src) warnings.push({ rule: "missing-image", nodeId: String(n.id ?? ""), detail: `image "${name}" has no src`, fix: "update_node with props.src pointing at a real https image" });
    }

    // Row children that ask for flex but no width: the renderer sizes them from content, so the ratio is not honoured.
    if (String(n.type) === "Row" || String(n.type) === "Grid") {
      for (const c of ((n.children ?? []) as Record<string, unknown>[])) {
        const cs = (c.style ?? {}) as Record<string, unknown>;
        if (cs.flex && !cs.width) warnings.push({ rule: "row-flex", nodeId: String(c.id ?? ""), detail: `"${String(c.name ?? "")}" asks for flex ${String(cs.flex)} inside "${name}" but has no width, so the split is decided by content`, fix: 'set an explicit width such as "38%" or "62%" instead of flex' });
      }
    }
    // Long copy in a narrow column wraps wherever it must, sometimes mid-word.
    if (String(n.type) === "Text") {
      const w = String(style.width ?? "");
      const narrow = /%$/.test(w) ? Number(w.replace("%", "")) <= 45 : /px$/.test(w) ? Number(w.replace("px", "")) <= 340 : false;
      const value = String(props.text ?? "");
      if (narrow && value.length > 70 && !style.whiteSpace && !style.overflow) warnings.push({ rule: "narrow-text", nodeId: String(n.id ?? ""), detail: `${value.length} characters of copy sit in a ${w} column with no wrap guard`, fix: 'widen the column, shorten the copy, or set whiteSpace/overflow' });
    }
    for (const c of ((n.children ?? []) as Record<string, unknown>[])) walk(c);
  };
  walk(ast as Record<string, unknown>);
  const counts: Record<string, number> = {};
  for (const w of warnings) counts[w.rule] = (counts[w.rule] ?? 0) + 1;
  return {
    nodes,
    textNodes: text,
    pages: [...pages].filter((v) => v && v !== "page"),
    warnings: warnings.slice(0, 20),
    warningCounts: counts,
    clean: warnings.length === 0,
  };
}

/**
 * Finish a composed site: every page gets a nav link, and a count badge sitting at zero is hidden.
 * Runs on the real tree so it works for any donor family, not just the one it was written against.
 */
async function finishSite(p: ApiProject) {
  const live = getProject(p.id);
  if (!live) return { linksAdded: 0, badgesHidden: 0 };
  type AnyNode = { id: string; type: string; name: string; props?: Record<string, unknown>; style?: Record<string, unknown>; children?: AnyNode[] };
  const root = live.ast as unknown as AnyNode;
  const pages: string[] = [];
  const zeros: string[] = [];
  let linksRow: AnyNode | null = null;
  const findLinks = (n: AnyNode, inNav: boolean) => {
    const isNav = inNav || /nav|header/i.test(n.name || "");
    if (isNav && /^links$/i.test(n.name || "") && n.type === "Row" && !linksRow) linksRow = n;
    for (const c of n.children ?? []) findLinks(c, isNav);
  };
  const scan = (n: AnyNode) => {
    if (/\bscreen\s*$/i.test(n.name || "")) pages.push(pageSlug(n.name));
    if (n.type === "Text" && String(n.props?.text ?? "").trim() === "0") zeros.push(n.id);
    for (const c of n.children ?? []) scan(c);
  };
  findLinks(root, false);
  scan(root);
  let linksAdded = 0;
  const errors: string[] = [];
  const row = linksRow as AnyNode | null;
  if (row) {
    const existing = (row.children ?? []).filter((c) => c.type === "Text");
    const tpl = existing[0];
    const covered = new Set(existing.map((c) => String(c.props?.go ?? pageSlug(c.name || ""))));
    for (const page of pages) {
      if (!page || page === "page" || covered.has(page)) continue;
      const label = titleLabel(page);
      const node = {
        type: "Text",
        name: label,
        props: { ...(tpl?.props ?? {}), text: label, go: page },
        style: { ...(tpl?.style ?? {}) },
        children: [],
      };
      const r = await runOp(p, "add_node", { parentId: row.id, node });
      if (r.ok) { linksAdded += 1; covered.add(page); }
      else errors.push(`${label}: ${r.error}`);
    }
  } else errors.push("no Links row found in the navigation");
  let badgesHidden = 0;
  for (const id of zeros.slice(0, 6)) {
    const r = await runOp(p, "update_node", { nodeId: id, style: { display: "none" } });
    if (r.ok) badgesHidden += 1;
  }
  return { linksAdded, badgesHidden, pages: pages.length, errors: errors.slice(0, 6) };
}

const WWW = (req: Request) => `Bearer resource_metadata="${origin(req)}/.well-known/oauth-protected-resource/api/mcp"`;
const deny = (req: Request, id: unknown, status: number, message: string) =>
  new NextResponse(JSON.stringify({ jsonrpc: "2.0", id: id ?? null, error: { code: status === 429 ? -32002 : -32001, message } }), { status, headers: { "content-type": "application/json", "www-authenticate": WWW(req), ...CORS } });

export async function POST(req: Request) {
  const url = new URL(req.url);
  const projectId = url.searchParams.get("project") ?? "";
  const msg = (await readJson<any>(req)) as { id?: unknown; method?: string; params?: { name?: string; arguments?: Record<string, unknown> } } | null;
  if (!msg?.method) return rpcErr(null, -32700, "parse error");
  // Every request needs credentials: an OAuth access token, the project key as a Bearer header, or ?key=. A 401 with WWW-Authenticate starts OAuth sign-in in Claude and ChatGPT.
  const { project: authedP, blocked } = await authReq(projectId, req);
  if (blocked) return deny(req, msg.id, 429, "too many failed attempts");
  let sessionP = authedP;
  // Handshake and discovery are safe without a session: they carry no project data. Without this, a fresh agent cannot even start the protocol before create_project hands it a key.
  if (!sessionP && (msg.method === "initialize" || msg.method === "ping" || msg.method === "tools/list" || (typeof msg.method === "string" && msg.method.startsWith("notifications/")))) {
    if (msg.method === "initialize") return rpc(msg.id, { protocolVersion: "2025-03-26", capabilities: { tools: {} }, serverInfo: { name: "sdex-studio", version: "1.0.0" }, instructions: "Call create_project to get a projectId and projectKey, then pass both as arguments on every other tool call. Call read_docs first (it holds the build playbook), then describe_capabilities, then list_components. Build only with the listed node types, no outside HTML, images or emoji. Narrating is not building: after writing, call get_project and report the real node count. Facts: payments are simulated, prices are display-only, and no AI model is connected unless the user adds one. Writes you make show in the user editor with a Live Agent badge." });
    if (msg.method === "ping") return rpc(msg.id, {});
    if (msg.method === "tools/list") return rpc(msg.id, { tools: orderedTools(REV_TOOLS) });
    return new NextResponse(null, { status: 202, headers: CORS });
  }
  // Tasks and the machine tools are the agent-facing half: they carry their own keys and need no project session.
  if (msg.method === "tools/call" && ["task_create", "task_claim", "task_report", "task_list"].includes(String(msg.params?.name))) {
    const a0 = msg.params?.arguments ?? {};
    const tool0 = String(msg.params?.name ?? "");
    try {
      if (tool0 === "task_create") {
        const body0 = String(a0.task ?? "").trim();
        if (!body0) return rpc(msg.id, text("task required", true));
        if (sandboxCreateBlocked(req)) return rpc(msg.id, text("too many workspaces created, try later", true));
        const t = await createTask(body0, typeof a0.name === "string" ? a0.name : undefined, clientFingerprint(req));
        return rpc(msg.id, text({ taskId: t.id, status: t.status, claimToken: t.claimToken, machineId: t.machineId, machineKey: t.machineKey, next: "Claim it with task_claim, work in it with machine_exec / machine_write / machine_serve, then task_report." }));
      }
      if (tool0 === "task_claim") {
        const t = await claimTask(String(a0.agent ?? "outside agent"), clientFingerprint(req), typeof a0.claimToken === "string" ? a0.claimToken : undefined);
        if (!t) return rpc(msg.id, text({ task: null, note: "nothing waiting" }));
        return rpc(msg.id, text({ taskId: t.id, task: t.text, machineId: t.machineId, machineKey: t.machineKey, tools: ["machine_exec", "machine_write", "machine_read", "machine_serve", "machine_preview"], next: "Do the work in the workspace, then task_report with the task id." }));
      }
      if (tool0 === "task_report") {
        const t = await getTask(String(a0.taskId ?? ""));
        if (!t) return rpc(msg.id, text("unknown taskId", true));
        if (!ownedBy(t, clientFingerprint(req)) && !sameKey(String(a0.machineKey ?? ""), t.machineKey)) return rpc(msg.id, text("this task belongs to another client: pass its machineKey", true));
        t.status = String(a0.status ?? "done") === "failed" ? "failed" : "done";
        t.summary = String(a0.summary ?? "").slice(0, 4000) || t.summary;
        if (Array.isArray(a0.steps)) t.steps = (a0.steps as TaskStep[]).slice(-200);
        else {
          await hydrateMachine(t.machineId);
          const m = getMachine(t.machineId);
          if (m) { t.steps = m.steps.slice(-200) as TaskStep[]; t.previewUrl = m.previewUrl ?? t.previewUrl; }
        }
        await saveTask(t);
        return rpc(msg.id, text({ taskId: t.id, status: t.status, steps: t.steps?.length ?? 0, previewUrl: t.previewUrl ?? null }));
      }
      const fp = clientFingerprint(req);
      const rows = (await listTasks()).filter((t) => ownedBy(t, fp) || t.claimFingerprint === fp).map((t) => ({ id: t.id, text: t.text, status: t.status, agent: t.agent ?? null, steps: t.steps?.length ?? 0, updatedAt: t.updatedAt }));
      return rpc(msg.id, text({ tasks: rows, stats: await taskStats(clientFingerprint(req)) }));
    } catch (e) {
      return rpc(msg.id, text(`task error: ${(e as Error).message}`, true));
    }
  }
  // Environments carry their own key or agent token, so they work with no project session at all.
  if (msg.method === "tools/call" && typeof msg.params?.name === "string" && msg.params.name.startsWith("env_")) {
    if (msg.params.name === "env_create" && sandboxCreateBlocked(req)) return rpc(msg.id, text("too many environments created, try later", true));
    try {
      const r = await runEnvTool(msg.params.name, msg.params.arguments ?? {});
      return rpc(msg.id, text(r.data, !r.ok));
    } catch (e) {
      return rpc(msg.id, text(`environment error: ${(e as Error).message}`, true));
    }
  }
  // Agent machines carry their own key in the arguments, so they work with no project session at all.
  if (msg.method === "tools/call" && typeof msg.params?.name === "string" && msg.params.name.startsWith("machine_")) {
    if (msg.params.name === "machine_create" && sandboxCreateBlocked(req)) return rpc(msg.id, text("too many workspaces created, try later", true));
    try {
      const r = await runMachineTool(msg.params.name, msg.params.arguments ?? {});
      return rpc(msg.id, text(r.data, !r.ok));
    } catch (e) {
      return rpc(msg.id, text(`machine error: ${(e as Error).message}`, true));
    }
  }
  // A project made with create_project can be driven sessionless: projectId + projectKey on the call stand in for a session.
  if (!sessionP && msg.method === "tools/call" && msg.params?.name !== "create_project") {
    const a0 = msg.params?.arguments ?? {};
    if (typeof a0.projectId === "string" && typeof a0.projectKey === "string") {
      await hydrate(a0.projectId);
      // An account key reaches every project in its account. When the key is the account's, open the
      // account session so trash, restore and duplicate can name the project they act on instead of
      // being that project themselves (which made delete refuse and restore unreachable).
      const named = getProject(a0.projectId);
      if (named?.ws) {
        const acctSession = authorize(named.ws, `Bearer ${String(a0.projectKey)}`);
        if (acctSession) sessionP = acctSession;
      }
      if (!sessionP) sessionP = authorize(a0.projectId, `Bearer ${a0.projectKey}`);
      if (!sessionP) return rpc(msg.id, text("projectId/projectKey not valid", true));
      // The key rides in the arguments here, so authReq never saw a credential: apply the per-key caps by hand.
      if (agentLimited(String(a0.projectKey))) return deny(req, msg.id, 429, "too many requests for this key");
    }
  }
  // The one exception: a fresh agent holds no key yet, so create_project answers without a session (rate-limited, like REST POST /projects).
  if (!sessionP) {
    if (msg.method === "tools/call" && msg.params?.name === "create_project") {
      if (createBlocked(req)) return rpc(msg.id, text("too many projects created, try later", true));
      const a0 = msg.params.arguments ?? {};
      const raw = a0.ast ?? { id: "root", type: "Page", name: "Blank page", props: {}, style: { width: "100%", minHeight: "100%", background: "var(--bg-canvas)", color: "var(--text-primary)" }, children: [] };
      const issues = validateNode(raw);
      if (issues.length) return rpc(msg.id, text(`invalid ast: ${issues[0].path} ${issues[0].problem}`, true));
      const safe = sanitizeNode(withIds(raw) as never);
      if (!safe) return rpc(msg.id, text("ast rejected", true));
      let np: ApiProject, key: string;
      try { ({ project: np, key } = await createProject(newId("p"), String(a0.name ?? "New project").trim().slice(0, 80) || "New project", safe, clientFingerprint(req))); } catch (e) { return rpc(msg.id, text(`could not create project: ${(e as Error).message}`, true)); }
      const acct0 = await newAccountFor(np, clientFingerprint(req));
      return rpc(msg.id, text({ projectId: np.id, projectKey: key, ...acct0, connectionCode: `${np.id}.${key}`, rev: np.rev, previewUrl: shareUrl(origin(req), np), how: "Pass projectId and projectKey as extra arguments on add_node, update_node, remove_node, replace_project, get_project, rename_project and export_code to work on this new project, or reconnect with ?project=<id> and the Bearer key. Store the key now, it is shown once. previewUrl is the read-only link to hand to the person who asked for the build: it opens the built site with no key and no sign-in, and shows the shareable screens." }));
    }
    // A fresh agent may also go straight to a built platform: create the project and build it in
    // the same call, then hand back the projectId and projectKey. Nothing existing is touched.
    if (msg.method === "tools/call" && (msg.params?.name === "start_platform" || msg.params?.name === "build_platform" || msg.params?.name === "compose" || msg.params?.name === "compose_page")) {
      if (createBlocked(req)) return rpc(msg.id, text("too many projects created, try later", true));
      const a1 = msg.params.arguments ?? {};
      const blank = { id: "root", type: "Page", name: "Blank page", props: {}, style: { width: "100%", minHeight: "100%", background: "var(--bg-canvas)", color: "var(--text-primary)" }, children: [] };
      const name1 = String(a1.name ?? "New project").trim().slice(0, 80) || "New project";
      let np1: ApiProject, key1: string;
      try { ({ project: np1, key: key1 } = await createProject(newId("p"), name1, sanitizeNode(blank as never) as never, clientFingerprint(req))); } catch (e) { return rpc(msg.id, text(`could not create project: ${(e as Error).message}`, true)); }
      const built = msg.params.name === "compose_page"
        ? await composePage(np1, a1, name1)
        : msg.params.name === "compose"
          ? await runOp(np1, "compose", a1)
          : applyPlatform(np1, { ...a1, name: a1.name ?? name1 }, composeSite({ name: name1, description: typeof a1.description === "string" ? a1.description : undefined, industry: typeof a1.industry === "string" ? a1.industry : undefined, archetype: typeof a1.archetype === "string" ? a1.archetype : undefined }));
      if (!built.ok) return rpc(msg.id, text({ projectId: np1.id, projectKey: key1, error: `${msg.params.name}: ${built.error}`, how: "The project exists. Pass projectId and projectKey on later tool calls to build it with add_node, build_platform or compose." }, true));
      const d1 = built.data as { rev?: number; nodes?: number; screens?: unknown; pages?: string[]; finished?: { linksAdded: number; badgesHidden: number; pages?: number; errors?: string[] } };
      const finalTree = getProject(np1.id)?.ast;
      const verification = msg.params.name === "compose_page" && finalTree ? verifyProject(finalTree, String(a1.brand ?? name1)) : undefined;
      const acct1 = await newAccountFor(np1, clientFingerprint(req));
      return rpc(msg.id, text({ projectId: np1.id, projectKey: key1, ...acct1, rev: d1.rev ?? np1.rev, nodes: d1.nodes, screens: d1.pages ?? d1.screens ?? ["home"], previewUrl: shareUrl(origin(req), np1), ...(verification ? { verification } : {}), ...(d1.finished ? { finished: d1.finished } : {}), how: "Pass projectId and projectKey as extra arguments on update_node, get_project, render_preview, export_code and the other project tools. Store the key now: it is shown once. previewUrl is the read-only link to hand to the person who asked for the build: it opens the built site with no key and no sign-in." }));
    }
    // The library catalogue is public: it is the same data the Templates tab shows anyone, and a fresh
    // agent has to be able to see the templates and their parts before it holds a key of its own.
    if (msg.method === "tools/call" && (msg.params?.name === "library_index" || msg.params?.name === "list_templates" || msg.params?.name === "list_template_sections" || msg.params?.name === "list_piece_kinds" || msg.params?.name === "list_pieces" || msg.params?.name === "list_fonts" || msg.params?.name === "list_characters")) {
      if (agentLimited(clientFingerprint(req))) return deny(req, msg.id, 429, "too many requests, try later");
      const a2 = msg.params.arguments ?? {};
      const str2 = (k: string) => (typeof a2[k] === "string" ? String(a2[k]) : "");
      if (msg.params.name === "library_index") return rpc(msg.id, text(libraryIndex()));
      if (msg.params.name === "list_templates") return rpc(msg.id, text(listTemplates(str2("query"), str2("category"), { limit: typeof a2.limit === "number" ? a2.limit : undefined, offset: typeof a2.offset === "number" ? a2.offset : undefined, sections: a2.sections === true })));
      if (["list_piece_kinds", "list_pieces", "list_fonts", "list_characters"].includes(String(msg.params.name))) {
        // The content library is public, like the template catalogue: a fresh agent must be able to look before it holds a key.
        const r = await runOp({ id: "", name: "", ast: { id: "root", type: "Page", name: "x", props: {}, style: {}, children: [] } as never, key: { salt: "", hash: "" }, sync: { salt: "", hash: "" }, rev: 0, updatedAt: "", createdAt: "" }, String(msg.params.name), a2 as Record<string, unknown>);
        return r.ok ? rpc(msg.id, text(r.data)) : rpc(msg.id, text(r.error, true));
      }
      const sections = await publicTemplateSections(str2("templateId"));
      if (!sections) return rpc(msg.id, text("unknown templateId: call list_templates", true));
      return rpc(msg.id, text(sections));
    }
    // The documentation tools describe the platform, not a project: a fresh agent must be able to
    // read the playbook before it has any key, or the guide it is told to follow is unreachable.
    if (msg.method === "tools/call" && (msg.params?.name === "describe_capabilities" || msg.params?.name === "read_docs" || msg.params?.name === "list_components")) {
      const t = msg.params.name;
      return rpc(msg.id, text(t === "describe_capabilities" ? capabilitiesDoc() : t === "read_docs" ? AGENT_DOCS : describeComponents()));
    }
    // Say what is missing, not just that something is: a bare URL with a header key is the most common way to get here.
    return deny(req, msg.id, 401, "authorization required: send the full server URL from the Agents screen (it carries ?project=<id>) with your key as an Authorization: Bearer header, or connect through the browser sign-in");
  }
  if (msg.method === "initialize") return rpc(msg.id, { protocolVersion: "2025-03-26", capabilities: { tools: {} }, serverInfo: { name: "sdex-studio", version: "1.0.0" }, instructions: "Call read_docs first (it holds the build playbook), then describe_capabilities, then list_components. Build only with the listed node types, no outside HTML, images or emoji. Narrating is not building: after writing, call get_project and report the real node count. Facts: payments are simulated, prices are display-only, and no AI model is connected unless the user adds one. Writes you make show in the user editor with a Live Agent badge." });
  if (msg.method === "notifications/initialized" || (typeof msg.method === "string" && msg.method.startsWith("notifications/"))) return new NextResponse(null, { status: 202, headers: CORS });
  if (msg.method === "ping") return rpc(msg.id, {});
  const isWs = sessionP.kind === "workspace";
  if (msg.method === "tools/list") return rpc(msg.id, { tools: isWs ? orderedTools(WS_TOOLS) : orderedTools(REV_TOOLS) });
  if (msg.method !== "tools/call") return rpcErr(msg.id, -32601, "method not found");
  const a = msg.params?.arguments ?? {};
  let p = sessionP;
  const tool = msg.params?.name ?? "";
  const DOC_TOOLS = ["describe_capabilities", "read_docs", "list_components"];
  const members = isWs ? await listMembers(sessionP.id) : [];
  // Everything a workspace connection can touch must be a member of that exact workspace and point back to it.
  const inWs = async (pid: string) => {
    if (!isWs || !pid || !/^p_/.test(pid)) return null;
    await hydrate(pid);
    const t = getProject(pid);
    return t && t.ws === sessionP.id && t.kind !== "workspace" ? t : null;
  };
  if (isWs && tool === "create_project") {
    if (createBlocked(req)) return rpc(msg.id, text("too many projects created, try later", true));
    const raw = a.ast ?? { id: "root", type: "Page", name: "Blank page", props: {}, style: { width: "100%", minHeight: "100%", background: "var(--bg-canvas)", color: "var(--text-primary)" }, children: [] };
    const issues = validateNode(raw);
    if (issues.length) return rpc(msg.id, text(`invalid ast: ${issues[0].path} ${issues[0].problem}`, true));
    const safe = sanitizeNode(withIds(raw) as never);
    if (!safe) return rpc(msg.id, text("ast rejected", true));
    let np: ApiProject;
    try { ({ project: np } = await createProject(newId("p"), String(a.name ?? "New project").trim().slice(0, 80) || "New project", safe, clientFingerprint(req))); } catch (e) { return rpc(msg.id, text(`could not create project: ${(e as Error).message}`, true)); }
    if (!addMember(sessionP.id, np.id)) return rpc(msg.id, text("could not attach project to workspace", true));
    return rpc(msg.id, text({ projectId: np.id, rev: np.rev, previewUrl: shareUrl(origin(req), np), how: "Pass projectId on every project tool (get_project, add_node, update_node, remove_node, replace_project, rename_project, export_code). previewUrl is the read-only link to hand to the person who asked for the build." }));
  }
  const ACCOUNT_NAMES = ["list_projects", "list_trash", "delete_project", "restore_project", "duplicate_project", "share_project", "upload_image", "create_key"];
  if (isWs && !DOC_TOOLS.includes(tool) && !ACCOUNT_NAMES.includes(tool)) {
    const t = await inWs(String(a.projectId ?? ""));
    if (!t) return rpc(msg.id, text("projectId required and must be a project in this account. Call list_projects.", true));
    if (t.trashedAt) return rpc(msg.id, text("this project is in the trash: restore_project first", true));
    p = t;
  } else if (!isWs && ACCOUNT_NAMES.includes(tool)) {
    // Account tools always run on the connection itself: the target project is resolved below against
    // the account, so the account's own key can trash, restore, duplicate or share any project in it.
    // Authorizing the target with the connection's key is what used to reject a project the agent
    // could already see in list_projects.
    p = sessionP;
  } else if (!isWs && a.projectId && a.projectKey) {
    // A project made with create_project can be driven by passing its projectId and projectKey on any tool call.
    const pid = String(a.projectId);
    await hydrate(pid);
    const t = authorize(pid, `Bearer ${String(a.projectKey)}`);
    if (!t) return rpc(msg.id, text("projectId/projectKey not valid", true));
    if (agentLimited(String(a.projectKey))) return deny(req, msg.id, 429, "too many requests for this key");
    p = t;
  }
  const pack = (r: { ok: true; data: unknown } | { ok: false; error: string }) => rpc(msg.id, r.ok ? text(r.data) : text(r.error, true));

  // ---- The account: the person's Projects panel, reached with the same key ----
  if (ACCOUNT_NAMES.includes(tool)) {
    const acct = accountOf(p);
    const inAccount = async (pid: string): Promise<ApiProject | null> => {
      if (!pid) return null;
      await hydrate(pid);
      const t = getProject(pid);
      if (!t || t.kind === "workspace") return null;
      if (acct && t.ws === acct) return t;
      if (!acct && t.id === p.id) return t;
      return null;
    };
    if (tool === "list_projects" || tool === "list_trash") {
      const rows = await accountProjects(p, { trash: tool === "list_trash" });
      return rpc(msg.id, text({
        account: acct || null,
        count: rows.length,
        projects: rows,
        note: acct
          ? "Every project in this account. Pass projectId and projectKey on later calls to work on one. A project you create while connected stays in this account."
          : "This key is one project and is not attached to an editor account, so the list is just this project. Create the connection from the editor's Agents panel to get the person's whole list.",
      }));
    }
    if (tool === "delete_project" || tool === "restore_project") {
      const t = await inAccount(String(a.projectId ?? ""));
      if (!t) return rpc(msg.id, text("projectId must be a project in this account. Call list_projects.", true));
      if (tool === "delete_project") {
        if (t.id === p.id) return rpc(msg.id, text("refusing to trash the project this key belongs to: name another project, or trash it from the editor", true));
        trashProject(t.id);
        return rpc(msg.id, text({ projectId: t.id, trashed: true, note: "Restore it any time with restore_project." }));
      }
      restoreProject(t.id);
      return rpc(msg.id, text({ projectId: t.id, restored: true }));
    }
    if (tool === "duplicate_project") {
      const src = a.projectId ? await inAccount(String(a.projectId)) : p.kind === "workspace" ? null : p;
      if (!src) return rpc(msg.id, text("projectId must be a project in this account. Call list_projects.", true));
      try {
        const { project: copy, key } = await duplicateProject(src, typeof a.name === "string" ? a.name : undefined, clientFingerprint(req));
        return rpc(msg.id, text({ projectId: copy.id, projectKey: key, name: copy.name, rev: copy.rev, nodes: countNodes(copy.ast), how: "Pass projectId and projectKey on later calls to work on the copy." }));
      } catch (e) {
        return rpc(msg.id, text(`could not duplicate: ${(e as Error).message}`, true));
      }
    }
    if (tool === "share_project") {
      const t = a.projectId ? await inAccount(String(a.projectId)) : p.kind === "workspace" ? null : p;
      if (!t) return rpc(msg.id, text("projectId must be a project in this account. Call list_projects.", true));
      if (a.rotate === true) writeProject(t.id, (x) => { x.share = newKey("sdx_sh"); });
      const cur = getProject(t.id) ?? t;
      return rpc(msg.id, text({ projectId: cur.id, url: shareUrl(origin(req), cur), rotated: a.rotate === true, note: "Read-only: it opens the built site with no key and no sign-in." }));
    }
    if (tool === "create_key") {
      const t = await inAccount(String(a.projectId ?? ""));
      if (!t) return rpc(msg.id, text("projectId must be a project in this account. Call list_projects.", true));
      const fresh = newKey("sdex_sk");
      const w = writeProject(t.id, (q) => { q.key = hashSecret(fresh); });
      if (!w) return rpc(msg.id, text("not found", true));
      return rpc(msg.id, text({ projectId: t.id, projectKey: fresh, note: t.id === p.id ? "This replaces the key this call used: keep the new one, it is shown once." : "A key for that project, shown once. Any earlier key for it stops working." }));
    }
    // upload_image: the same store the editor's upload writes to, so the URL works in the editor and in the export.
    const raw = String(a.data ?? "");
    const m = /^data:([^;]+);base64,(.*)$/s.exec(raw);
    const mime = (m?.[1] ?? String(a.mimeType ?? "")).split(";")[0].trim().toLowerCase();
    const b64 = (m ? m[2] : raw).replace(/\s+/g, "");
    const ext = ({ "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp", "image/gif": "gif" } as Record<string, ImageExt>)[mime];
    if (!ext) return rpc(msg.id, text("data must be base64 or a data: URL, with mimeType image/png, image/jpeg, image/webp or image/gif", true));
    let buf: Buffer;
    try { buf = Buffer.from(b64, "base64"); } catch { return rpc(msg.id, text("data is not valid base64", true)); }
    if (!buf.length) return rpc(msg.id, text("data is empty", true));
    if (buf.length > 4 * 1024 * 1024) return rpc(msg.id, text("image must be under 4 MB", true));
    if (!sniffImage(ext, buf)) return rpc(msg.id, text("those bytes are not a real image of that type", true));
    const id = `${newKey("img").slice(4, 28)}.${ext}`;
    try { await put(`uploads/${id}`, buf, { access: "private", allowOverwrite: false, addRandomSuffix: false, contentType: mime }); }
    catch { return rpc(msg.id, text("storage unavailable, try again", true)); }
    return rpc(msg.id, text({ url: `${origin(req)}/api/img/${id}`, bytes: buf.length, mimeType: mime, how: "Set it as an Image node's props.src with update_node, or as props.src on a new Image node." }));
  }

  switch (msg.params?.name) {
    case "describe_capabilities": return rpc(msg.id, text(capabilitiesDoc()));
    case "list_components": return rpc(msg.id, text(describeComponents()));
    case "session_read": {
      const sid = await readClaim(p.id);
      if (!sid) return rpc(msg.id, text("no editor session is claimed by this project yet: the person connects their editor to this project first (Agents screen, connect the editor)", true));
      const record = await readSession(sid);
      if (!record) return rpc(msg.id, text("the claimed session has no saved work yet: the person saves once in the editor", true));
      return rpc(msg.id, text({ session: sid, rev: record.rev, updatedAt: record.updatedAt, claimedBy: record.claimedBy ?? null, projects: record.projects.map((pr) => ({ id: pr.id, name: pr.name, nodes: countNodes(pr.ast) })), active: record.ui?.activeProjectId ?? null, versions: record.versions.map((v) => ({ name: v.name, projectId: v.projectId, at: v.at })) }));
    }
    case "session_write": {
      const sid = await readClaim(p.id);
      if (!sid) return rpc(msg.id, text("no editor session is claimed by this project yet: the person connects their editor to this project first (Agents screen, connect the editor)", true));
      const record = await readSession(sid);
      if (!record) return rpc(msg.id, text("the claimed session has no saved work yet: the person saves once in the editor", true));
      const baseRev = typeof a.rev === "number" ? a.rev : null;
      if (baseRev !== null && record.rev !== baseRev) return rpc(msg.id, text(`stale: the person's editor is at revision ${record.rev}. Call session_read and write again so their newer edit is not lost.`, true));
      const issues = validateNode(a.ast);
      if (issues.length) return rpc(msg.id, text(`invalid ast: ${issues[0].path} ${issues[0].problem}`, true));
      const safe = sanitizeNode(withIds(a.ast) as never);
      if (!safe) return rpc(msg.id, text("ast rejected", true));
      const wanted = typeof a.sessionProjectId === "string" ? a.sessionProjectId : "";
      const byName = typeof a.name === "string" ? record.projects.find((pr) => pr.name === a.name) : undefined;
      const targetId = wanted && record.projects.some((pr) => pr.id === wanted) ? wanted : byName?.id;
      const name = (typeof a.name === "string" && a.name.trim() ? a.name.trim() : "Project").slice(0, 80);
      const projects = targetId
        ? record.projects.map((pr) => (pr.id === targetId ? { ...pr, ast: safe, name: typeof a.name === "string" && a.name.trim() ? name : pr.name } : pr))
        : [...record.projects, { id: `proj_${crypto.randomUUID().replace(/-/g, "").slice(0, 12)}`, name, ast: safe }];
      const now = new Date().toISOString();
      const wrote = await writeSession({ ...record, projects, rev: record.rev + 1, updatedAt: now });
      if (!wrote.ok) return rpc(msg.id, text(wrote.error ?? "the write was refused", true));
      return rpc(msg.id, text({ ok: true, rev: record.rev + 1, projectId: targetId ?? projects[projects.length - 1].id, nodes: countNodes(safe), note: "It lands in the person's editor within a few seconds." }));
    }
    case "blob_report": {
      const report: Record<string, unknown> = {};
      const key = `diag/probe-${Date.now()}.json`;
      try {
        const r = await blobPut(key, JSON.stringify({ t: Date.now() }), { access: "private", allowOverwrite: true, addRandomSuffix: false, contentType: "application/json" });
        report.put = { ok: true, url: (r as { url?: string }).url ?? null, pathname: (r as { pathname?: string }).pathname ?? null };
      } catch (e) {
        const err = e as { name?: string; message?: string; status?: number; statusCode?: number; code?: string; cause?: unknown };
        report.put = { ok: false, name: err.name ?? null, message: err.message ?? String(e), status: err.status ?? err.statusCode ?? null, code: err.code ?? null, cause: err.cause ? String(err.cause) : null };
      }
      try {
        const g = await blobGet(key, { access: "private", useCache: false });
        report.get = { statusCode: g?.statusCode ?? null, hasStream: Boolean(g?.stream), blob: g?.blob ?? null };
      } catch (e) {
        const err = e as { name?: string; message?: string; status?: number };
        report.get = { ok: false, name: err.name ?? null, message: err.message ?? String(e), status: err.status ?? null };
      }
      try {
        const all: { pathname: string; size: number; uploadedAt?: string }[] = [];
        let cursor: string | undefined;
        for (let i = 0; i < 60; i++) {
          const page = (await blobList({ cursor, prefix: "" })) as { blobs?: { pathname: string; size?: number; uploadedAt?: string }[]; hasMore?: boolean; cursor?: string };
          for (const b of page.blobs ?? []) all.push({ pathname: b.pathname, size: b.size ?? 0, uploadedAt: b.uploadedAt });
          if (!page.hasMore || !page.cursor) break;
          cursor = page.cursor;
        }
        const byPrefix: Record<string, { count: number; bytes: number }> = {};
        for (const b of all) {
          const k = b.pathname.split("/")[0] || "(root)";
          byPrefix[k] = byPrefix[k] ?? { count: 0, bytes: 0 };
          byPrefix[k].count += 1;
          byPrefix[k].bytes += b.size;
        }
        report.objects = all.length;
        report.bytes = all.reduce((n, b) => n + b.size, 0);
        report.mb = Number((report.bytes as number / (1024 * 1024)).toFixed(2));
        report.byPrefix = byPrefix;
        report.largest = all.sort((a, b) => b.size - a.size).slice(0, 20);
        report.newest = [...all].sort((a, b) => String(b.uploadedAt ?? "").localeCompare(String(a.uploadedAt ?? ""))).slice(0, 12);
        report.imports = all.filter((b) => b.pathname.startsWith("imports/")).map((b) => ({ path: b.pathname, bytes: b.size, uploadedAt: b.uploadedAt }));
        report.projects = all.filter((b) => b.pathname.startsWith("projects/")).map((b) => ({ path: b.pathname, bytes: b.size, uploadedAt: b.uploadedAt }));
      } catch (e) {
        report.list = { ok: false, message: (e as Error).message ?? String(e) };
      }
      return rpc(msg.id, text(report));
    }
    case "import_repo": {
      if (agentLimited(clientFingerprint(req))) return deny(req, msg.id, 429, "too many requests, try later");
      const url = String(a.url ?? "").trim();
      if (!url) return rpc(msg.id, text("url required: a repository clone URL", true));
      const r = await importRepo(url, typeof a.branch === "string" && a.branch ? a.branch : undefined, p.id);
      if (!r.ok) return rpc(msg.id, text({ imported: false, failure: r.failure, message: r.message, retryable: r.retryable }, true));
      return rpc(msg.id, text({ imported: true, name: r.name, dir: r.dir, fileCount: r.files.length, files: r.files.slice(0, 200), framework: r.framework, packageManager: r.packageManager, devCommand: r.devCommand, truncated: r.truncated, durable: r.durable ?? false, durableFiles: r.durableFiles ?? 0, durableError: r.durableError ?? null, how: "Read a file with import_read {dir, file}. This is the editor's Import dialog for a repository: the files land in this server, and nothing is written into a project until you build it." }));
    }
    case "import_read": {
      const read = await readImportedFileFrom(String(a.dir ?? ""), String(a.file ?? ""), p.id);
      if (read === null) return rpc(msg.id, text("that file is not readable: pass the dir import_repo returned and a path from its file list, keep it under 400 KB, and use the same project that ran import_repo", true));
      return rpc(msg.id, text({ dir: String(a.dir), file: String(a.file), bytes: Buffer.byteLength(read.text), from: read.from, text: read.text }));
    }
    case "import_template": {
      const raw = String(a.data ?? "").trim();
      if (!raw) return rpc(msg.id, text("data required: the template file's text", true));
      const asText = raw.startsWith("{") ? raw : Buffer.from(raw.replace(/^data:[^,]*,/, ""), "base64").toString("utf8");
      const parsed = parseTemplateFile(asText);
      if ("error" in parsed) return rpc(msg.id, text(parsed.error, true));
      if (a.replace === true) {
        snapshot(p.id);
        const w = writeProject(p.id, (q) => { q.ast = parsed.node; });
        if (!w) return rpc(msg.id, text("not found", true));
        return rpc(msg.id, text({ replaced: true, projectId: w.id, rev: w.rev, nodes: countNodes(w.ast), note: "The tree before the import is saved, so undo puts it back." }));
      }
      if (createBlocked(req)) return rpc(msg.id, text("too many projects created, try later", true));
      const issues = validateNode(parsed.node);
      if (issues.length) return rpc(msg.id, text(`that template's tree is not valid here: ${issues[0].path} ${issues[0].problem}`, true));
      const safe = sanitizeNode(withIds(parsed.node) as never);
      if (!safe) return rpc(msg.id, text("ast rejected", true));
      let np: ApiProject, key: string;
      const nm = (typeof a.name === "string" && a.name.trim() ? a.name.trim() : parsed.name).slice(0, 80) || "Imported template";
      try { ({ project: np, key } = await createProject(newId("p"), nm, safe, clientFingerprint(req))); }
      catch (e) { return rpc(msg.id, text(`could not create the project: ${(e as Error).message}`, true)); }
      const acctT = accountOf(p);
      if (acctT && acctT !== np.id) addMember(acctT, np.id);
      return rpc(msg.id, text({ projectId: np.id, projectKey: key, name: np.name, nodes: countNodes(np.ast), previewUrl: shareUrl(origin(req), np), note: "Opened as a new project in this account, like the import dialog does. Pass projectId and projectKey on later calls." }));
    }
    case "save_version": {
      const nm = String(a.name ?? "").trim().slice(0, 80);
      if (!nm) return rpc(msg.id, text("name required", true));
      const row = { id: newVersionId(), name: nm, at: Date.now(), ast: p.ast };
      const w = writeProject(p.id, (q) => { q.versions = [row, ...(q.versions ?? [])].slice(0, 20); });
      if (!w) return rpc(msg.id, text("not found", true));
      const sid = await readClaim(p.id);
      const record = sid ? await readSession(sid) : null;
      let inEditor = false;
      if (record) {
        const target = record.ui?.activeProjectId ?? record.projects[0]?.id ?? p.id;
        const wrote = await writeSession(withVersion(record, { id: row.id, projectId: target, name: nm, at: row.at, ast: p.ast }));
        inEditor = wrote.ok;
      }
      return rpc(msg.id, text({ saved: row.id, name: nm, at: row.at, nodes: countNodes(row.ast), kept: (w.versions ?? []).length, inEditor, note: inEditor ? "It is in the person's Versions panel too." : "Kept on the project. The person's Versions panel shows it once their editor is connected to this project." }));
    }
    case "list_versions": {
      const want = String(a.versionId ?? "");
      const byName = String(a.name ?? "");
      const mine = (p.versions ?? []).map((v) => ({ id: v.id, name: v.name, at: v.at, nodes: countNodes(v.ast), where: "project" }));
      const sid = await readClaim(p.id);
      const record = sid ? await readSession(sid) : null;
      const theirs = (record?.versions ?? []).filter((v) => !mine.some((m) => m.id === v.id)).map((v) => ({ id: v.id, name: v.name, at: v.at, nodes: countNodes(v.ast), where: "editor" }));
      const all = [...mine, ...theirs].sort((x, y) => y.at - x.at);
      const hit = want || byName ? all.filter((v) => (want ? v.id === want : v.name === byName)) : all;
      return rpc(msg.id, text({ count: hit.length, versions: hit, editorSession: sid ?? null, note: "restore_version {versionId} puts one back. list_revisions is the automatic history; these are the named checkpoints." }));
    }
    case "restore_version": {
      const want = String(a.versionId ?? "");
      const byName = String(a.name ?? "");
      if (!want && !byName) return rpc(msg.id, text("versionId or name required: call list_versions", true));
      const mine = (p.versions ?? []).find((v) => (want ? v.id === want : v.name === byName));
      let ast = mine?.ast;
      let fromEditor = false;
      const sid = ast ? null : await readClaim(p.id);
      const record = sid ? await readSession(sid) : null;
      if (!ast) {
        const hit = (record?.versions ?? []).find((v) => (want ? v.id === want : v.name === byName));
        if (hit) { ast = hit.ast; fromEditor = true; }
      }
      if (!ast) return rpc(msg.id, text("version not found: call list_versions", true));
      snapshot(p.id);
      const w = writeProject(p.id, (q) => { q.ast = ast as never; });
      if (!w) return rpc(msg.id, text("not found", true));
      let inEditor = false;
      if (fromEditor && record) {
        const target = record.ui?.activeProjectId ?? record.projects[0]?.id;
        const projects = record.projects.map((pr) => (pr.id === target ? { ...pr, ast: ast as never } : pr));
        const wrote = await writeSession({ ...record, projects, rev: record.rev + 1, updatedAt: new Date().toISOString() });
        inEditor = wrote.ok;
      }
      return rpc(msg.id, text({ restored: want || byName, rev: w.rev, nodes: countNodes(w.ast), fromEditor, inEditor, note: "The tree before the restore is saved, so undo puts it back." }));
    }
    case "get_project": return rpc(msg.id, text(a.outline ? viewOutline(p) : view(p)));
    case "add_node": return pack(addNode(p, a.parentId as string | undefined, a.node, a.index as number | undefined));
    case "update_node": return pack(patchNode(p, String(a.nodeId ?? ""), { name: a.name as string, props: a.props as Record<string, string>, style: a.style as Record<string, string> }));
    case "remove_node": return pack(deleteNode(p, String(a.nodeId ?? "")));
    case "replace_project": return pack(replaceAst(p, withIds(a.ast)));
    case "rename_project": { const nm = String(a.name ?? "").trim().slice(0, 80); if (!nm) return pack({ ok: false, status: 400, error: "name required" } as never); const w = writeProject(p.id, (q) => { q.name = nm; }); return rpc(msg.id, text(w ? { id: w.id, name: w.name, rev: w.rev, nodes: countNodes(w.ast) } : { error: "not found" })); }
    case "create_project": {
      if (createBlocked(req)) return rpc(msg.id, text("too many projects created, try later", true));
      const raw = a.ast ?? { id: "root", type: "Page", name: "Blank page", props: {}, style: { width: "100%", minHeight: "100%", background: "var(--bg-canvas)", color: "var(--text-primary)" }, children: [] };
      const issues = validateNode(raw);
      if (issues.length) return rpc(msg.id, text(`invalid ast: ${issues[0].path} ${issues[0].problem}`, true));
      const safe = sanitizeNode(withIds(raw) as never);
      if (!safe) return rpc(msg.id, text("ast rejected", true));
      let np: ApiProject, key: string;
      try { ({ project: np, key } = await createProject(newId("p"), String(a.name ?? "New project").trim().slice(0, 80) || "New project", safe, clientFingerprint(req))); } catch (e) { return rpc(msg.id, text(`could not create project: ${(e as Error).message}`, true)); }
      // It belongs to the account it was created in, so list_projects finds it later.
      const acctNew = accountOf(p);
      if (acctNew && acctNew !== np.id) addMember(acctNew, np.id);
      return rpc(msg.id, text({ projectId: np.id, projectKey: key, connectionCode: `${np.id}.${key}`, rev: np.rev, previewUrl: shareUrl(origin(req), np), how: "Pass projectId and projectKey as extra arguments on add_node, update_node, remove_node, replace_project, get_project, rename_project and export_code to work on this new project. The existing project is not touched. Store the key now, it is shown once. previewUrl is the read-only link to hand over." }));
    }
    case "list_revisions": return rpc(msg.id, text((p.history ?? []).map((h) => ({ rev: h.rev, savedAt: h.at, nodes: countNodes(h.ast) }))));
    case "restore_revision": {
      const h = (p.history ?? []).find((x) => x.rev === Number(a.rev));
      if (!h) return rpc(msg.id, text("revision not found: call list_revisions", true));
      snapshot(p.id);
      const w = writeProject(p.id, (q) => { q.ast = h.ast; });
      return rpc(msg.id, text(w ? { restored: h.rev, rev: w.rev, nodes: countNodes(w.ast) } : "not found", !w));
    }
    case "lint": { const v = verifyProject(p.ast, p.name); return rpc(msg.id, text(v)); }
    case "read_docs": return rpc(msg.id, text(AGENT_DOCS));
    case "compose": case "rebrand": case "retheme": case "find_nodes": case "patch_node": case "delete_node": case "set_texts": case "fill_rows": case "set_nav": case "list_blocks": case "add_block": case "library_index": case "list_templates": case "pull_part": case "use_template": case "list_template_sections": case "add_template_section": case "move_node": case "reorder_node": case "duplicate_node": case "swap_nodes": case "recolor": case "replace_text": case "set_chart_data": case "set_table_rows": case "set_gradient": case "set_color": case "set_effect": case "list_icons": case "list_colors": case "list_texts": case "apply_ops": case "set_font": case "set_radius": case "style_all": case "list_piece_kinds": case "list_pieces": case "add_piece": case "list_characters": case "add_character": case "list_fonts": case "get_theme": case "set_theme": case "group_nodes": case "ungroup_node": case "undo": case "redo": { const r = await runOp(p, tool, a); return r.ok ? rpc(msg.id, text(r.data)) : rpc(msg.id, text(r.error, true)); }
    case "build_platform": {
      const prep = composeSite({ name: typeof a.name === "string" ? a.name : p.name, description: typeof a.description === "string" ? a.description : undefined, industry: typeof a.industry === "string" ? a.industry : undefined, archetype: typeof a.archetype === "string" ? a.archetype : undefined }); const r = applyPlatform(p, a, prep);
      if (!r.ok) return rpc(msg.id, text(r.error, true));
      // The link below is handed to a person: the record behind it has to be readable from any instance first.
      await flushProject(p.id);
      return rpc(msg.id, text({ id: (r.data as {id:string}).id, rev: (r.data as {rev:number}).rev, nodes: (r.data as {nodes:number}).nodes, screens: prep ? prep.report.pages.map((x) => x.id) : ["home", "pricing", "signin", "signup", "dashboard", "projects", "settings"], pages: prep?.report.pages, links: prep?.report.links, archetype: prep?.report.archetype, brand: prep?.report.brand, images: prep?.report.images, h1: prep?.report.h1, previewUrl: shareUrl(origin(req), p), next: "Call render_preview {screen} to look at each screen, then update_node to adjust copy or styles. previewUrl is the read-only link to hand to the person who asked for the build." }));
    }
    case "render_preview": return rpc(msg.id, text(renderHtml(p.ast, p.name, typeof a.screen === "string" ? a.screen : undefined)));
    case "export_code": return rpc(msg.id, text(exportFiles(p)));
    default: return rpcErr(msg.id, -32602, "unknown tool");
  }
}
export async function OPTIONS() { return new NextResponse(null, { status: 204, headers: CORS }); }
export async function DELETE() { return new NextResponse(null, { status: 405, headers: { allow: "POST" } }); }
export async function GET() {
  return new NextResponse(JSON.stringify({ error: "This MCP server speaks Streamable HTTP over POST only." }), { status: 405, headers: { allow: "POST", "content-type": "application/json" } });
}
