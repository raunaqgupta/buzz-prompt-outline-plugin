// Prompt outline: every prompt you sent in a chat, as a numbered outline.
// A header button in every chat opens a side tab listing your own messages,
// oldest first. Filter by text, click one to jump to it in the chat.

export const inject = ["react", "panels", "relay", "navigation"];

const PREVIEW_CHARS = 140;
const PAGE_ROWS = 200;

/** One readable line from a message's Markdown. */
function previewOf(row) {
  const raw = (row.sourceContent || row.content || "")
    .replace(/(`{3,}|~{3,})[^\n]*\n[\s\S]*?\n\1/g, " [code] ")
    .replace(/nostr:(npub|nprofile)1[0-9a-z]+/g, "@…")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, " ")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/^\s{0,3}(#{1,6}|>|[-*+]|\d+\.)\s+/gm, "")
    .replace(/[*_`~]/g, "")
    .replace(/\s+/g, " ")
    .trim();
  if (raw) return raw;
  const n = (row.attachments || []).length;
  return n ? `📎 ${n} attachment${n > 1 ? "s" : ""}` : "(empty message)";
}

function fullText(row) {
  return (row.sourceContent || row.content || "").trim();
}

function when(ms) {
  const d = new Date(ms);
  const today = new Date();
  const time = d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  return d.toDateString() === today.toDateString()
    ? time
    : `${d.toLocaleDateString([], { month: "short", day: "numeric" })} ${time}`;
}

// Tabler's list-numbers, the icon set Buzz's own icons come from.
const ICON_PATHS = [
  "M11 6h9",
  "M11 12h9",
  "M12 18h8",
  "M4 16a2 2 0 1 1 4 0c0 .591 -.5 1 -1 1.5l-3 2.5h4",
  "M6 10v-6l-2 2",
];

// Artifact kinds, matching the Artifacts plugin's rules. Order is display order.
const KINDS = [
  { id: "image", label: "Image", paths: ["M15 8h.01", "M3 6a3 3 0 0 1 3 -3h12a3 3 0 0 1 3 3v12a3 3 0 0 1 -3 3h-12a3 3 0 0 1 -3 -3v-12z", "M3 16l5 -5c.928 -.893 2.072 -.893 3 0l5 5", "M14 14l1 -1c.928 -.893 2.072 -.893 3 0l3 3"] },
  { id: "audio", label: "Audio", paths: ["M15 8a5 5 0 0 1 0 8", "M17.7 5a9 9 0 0 1 0 14", "M6 15h-2a1 1 0 0 1 -1 -1v-4a1 1 0 0 1 1 -1h2l3.5 -4.5a.8 .8 0 0 1 1.5 .5v14a.8 .8 0 0 1 -1.5 .5l-3.5 -4.5"] },
  { id: "video", label: "Video", paths: ["M15 10l4.553 -2.276a1 1 0 0 1 1.447 .894v6.764a1 1 0 0 1 -1.447 .894l-4.553 -2.276v-4z", "M3 8a2 2 0 0 1 2 -2h8a2 2 0 0 1 2 2v8a2 2 0 0 1 -2 2h-8a2 2 0 0 1 -2 -2z"] },
  { id: "doc", label: "Document", paths: ["M14 3v4a1 1 0 0 0 1 1h4", "M17 21h-10a2 2 0 0 1 -2 -2v-14a2 2 0 0 1 2 -2h7l5 5v11a2 2 0 0 1 -2 2z", "M9 9l1 0", "M9 13l6 0", "M9 17l6 0"] },
  { id: "diagram", label: "Diagram", paths: ["M3 13a1 1 0 0 1 1 -1h4a1 1 0 0 1 1 1v6a1 1 0 0 1 -1 1h-4a1 1 0 0 1 -1 -1z", "M15 9a1 1 0 0 1 1 -1h4a1 1 0 0 1 1 1v10a1 1 0 0 1 -1 1h-4a1 1 0 0 1 -1 -1z", "M9 5a1 1 0 0 1 1 -1h4a1 1 0 0 1 1 1v14a1 1 0 0 1 -1 1h-4a1 1 0 0 1 -1 -1z"] },
  { id: "code", label: "Code", paths: ["M7 8l-4 4l4 4", "M17 8l4 4l-4 4", "M14 4l-4 16"] },
  { id: "other", label: "Other", paths: ["M15 7l-6.5 6.5a1.5 1.5 0 0 0 3 3l6.5 -6.5a3 3 0 0 0 -6 -6l-6.5 6.5a4.5 4.5 0 0 0 9 9l6.5 -6.5"] },
];
const CODE_MIN_LINES = 12;
const IMAGE_FILE = /\.(svg|png|jpe?g|gif|webp|avif|heic|bmp|ico|tiff?)$/i;
const AUDIO_FILE = /\.(mp3|m4a|wav|aac|ogg|oga|opus|flac)$/i;
const VIDEO_FILE = /\.(mp4|mov|m4v|webm|mkv|avi)$/i;
const DOC_FILE = /\.(md|markdown|mdx|txt|csv|json|ya?ml|log|pdf)$/i;

/** The artifact kinds one message carries, as a list of kind ids. */
function artifactKindsOf(row) {
  const out = [];
  for (const a of row.attachments || []) {
    const mime = a.mime || "";
    const name = a.name || a.url || "";
    if (a.kind === "image" || mime.startsWith("image/") || IMAGE_FILE.test(name)) out.push("image");
    else if (a.voiceNote || a.kind === "audio" || mime.startsWith("audio/") || AUDIO_FILE.test(name)) out.push("audio");
    else if (a.kind === "video" || mime.startsWith("video/") || VIDEO_FILE.test(name)) out.push("video");
    else if (DOC_FILE.test(name) || mime.startsWith("text/") || mime === "application/pdf") out.push("doc");
    else out.push("other");
  }
  const text = row.sourceContent || row.content || "";
  if (row.audience === "details" && text.trim()) out.push("doc");
  const fence = /(^|\n)(`{3,}|~{3,})([^\n`]*)\n([\s\S]*?)\n\2[ \t]*(?=\n|$)/g;
  let m;
  while ((m = fence.exec(text))) {
    const lang = (m[3] || "").trim().split(/\s+/)[0].toLowerCase();
    if (lang === "mermaid" || lang === "buzz-chart") out.push("diagram");
    else if (lang === "md" || lang === "markdown") out.push("doc");
    else if (m[4].split("\n").length >= CODE_MIN_LINES) out.push("code");
  }
  return out;
}

const timeOf = (row) => row.createdAtMs ?? row.createdAt * 1000;

/**
 * Your prompts, oldest first, each with the artifacts the replies to it made.
 * A reply belongs to the prompt its signed `request` names; otherwise to your
 * latest earlier prompt in the same thread (or at the top level).
 */
function promptsOf(rows, viewer, channelId) {
  const sorted = rows
    .filter((row) => !row.channelId || row.channelId === channelId)
    .slice()
    .sort((a, b) => timeOf(a) - timeOf(b));
  const prompts = [];
  const byId = new Map();
  const lastIn = new Map();
  for (const row of sorted) {
    const scope = row.threadRootId || "";
    if (row.authorId === viewer) {
      const item = {
        id: row.id,
        n: prompts.length + 1,
        at: timeOf(row),
        threadRootId: row.threadRootId,
        failed: row.delivery === "failed",
        preview: previewOf(row),
        full: fullText(row),
        artifacts: new Map(),
      };
      prompts.push(item);
      byId.set(row.id, item);
      lastIn.set(scope, item);
      // A thread opened on a prompt continues it.
      lastIn.set(row.id, lastIn.get(row.id) || item);
      continue;
    }
    const kinds = artifactKindsOf(row);
    if (!kinds.length) continue;
    const owner = (row.request && byId.get(row.request)) || lastIn.get(scope);
    if (!owner) continue;
    for (const kind of kinds) {
      const entry = owner.artifacts.get(kind);
      if (entry) entry.count++;
      else owner.artifacts.set(kind, { count: 1, messageId: row.id, threadRootId: row.threadRootId });
    }
  }
  return prompts;
}

export function apply(ctx) {
  const React = ctx.react;
  const h = React.createElement;

  function ListIcon({ size = 16 }) {
    const rem = `${size / 16}rem`;
    return h("svg", { width: rem, height: rem, viewBox: "0 0 24 24", fill: "none",
      stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round",
      "aria-hidden": "true", focusable: "false" },
      ICON_PATHS.map((d) => h("path", { key: d, d })));
  }

  function useRelay() {
    return React.useSyncExternalStore(ctx.relay.subscribe, ctx.relay.snapshot);
  }

  function useWindow(session, channelId) {
    const channels = session.channels;
    const subscribe = React.useCallback(
      (listener) => channels.subscribeWindow(channelId, listener),
      [channels, channelId],
    );
    const read = React.useCallback(() => channels.window(channelId), [channels, channelId]);
    React.useEffect(() => {
      try { channels.ensure(channelId); } catch {}
    }, [channels, channelId]);
    return React.useSyncExternalStore(subscribe, read);
  }

  // The host's toolbar IconButton markup, matching Terminal and the actions menu.
  function Launcher({ context, pressed, toggle }) {
    return h("button", {
      type: "button",
      "data-buzz-ui": "",
      className: "buzz-button",
      "data-variant": "ghost",
      "data-size": "sm",
      "data-icon-variant": "ghost",
      "data-icon-size": "toolbar",
      "data-icon-shape": "control",
      "aria-label": "Prompt outline",
      title: "Prompt outline",
      "aria-expanded": pressed,
      onClick: (e) => { e.currentTarget.focus(); toggle(context.channelId); },
    }, h("span", { className: "buzz-button-label" }, h(ListIcon, { size: 16 })));
  }

  function Row({ item, numbered, active, onJump, onArtifact }) {
    const [hover, setHover] = React.useState(false);
    return h("button", {
      type: "button",
      onClick: onJump,
      title: item.full.length > PREVIEW_CHARS ? item.full.slice(0, 1200) : undefined,
      "aria-current": active ? "true" : undefined,
      onMouseEnter: () => setHover(true),
      onMouseLeave: () => setHover(false),
      style: {
        display: "grid", gridTemplateColumns: "auto 1fr", columnGap: 10, rowGap: 2,
        width: "100%", textAlign: "left", padding: "8px 10px", border: "none",
        borderLeft: `2px solid ${active ? "var(--text-link)" : "transparent"}`,
        borderRadius: 6, cursor: "pointer", color: "var(--text-primary)",
        background: active || hover ? "var(--affordance-subtle-hover)" : "transparent",
      },
    },
      h("span", { style: { gridRow: "1 / span 2", minWidth: numbered ? 22 : 10, fontSize: numbered ? 11 : 13,
        fontWeight: 600, color: "var(--text-tertiary)", fontVariantNumeric: "tabular-nums",
        paddingTop: numbered ? 2 : 0, lineHeight: numbered ? undefined : 1.4 } }, numbered ? item.n : "•"),
      h("span", { style: { fontSize: 13, lineHeight: 1.4, display: "-webkit-box", WebkitLineClamp: 2,
        WebkitBoxOrient: "vertical", overflow: "hidden", wordBreak: "break-word" } },
        item.preview.length > PREVIEW_CHARS ? `${item.preview.slice(0, PREVIEW_CHARS - 1)}…` : item.preview),
      h("span", { style: { display: "flex", alignItems: "center", flexWrap: "wrap", gap: 6, fontSize: 11, color: "var(--text-tertiary)" } },
        h("span", null, when(item.at) + (item.threadRootId ? " · in thread" : "") + (item.failed ? " · not sent" : "")),
        KINDS.filter((k) => item.artifacts.has(k.id)).map((k) =>
          h(ArtifactBadge, { key: k.id, kind: k, entry: item.artifacts.get(k.id), onOpen: onArtifact }))),
    );
  }

  function ArtifactBadge({ kind, entry, onOpen }) {
    const label = `${entry.count} ${kind.label.toLowerCase()}${entry.count > 1 ? "s" : ""}`;
    return h("span", {
      role: "button", tabIndex: 0, title: `${label}: show the first one`, "aria-label": `${label}: show the first one`,
      onClick: (e) => { e.stopPropagation(); onOpen(entry); },
      onKeyDown: (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); e.stopPropagation(); onOpen(entry); } },
      style: { display: "inline-flex", alignItems: "center", gap: 2, padding: "1px 4px", borderRadius: 4,
        color: "var(--text-secondary)", background: "var(--surface-inset)", cursor: "pointer" },
    },
      h("svg", { width: "0.75rem", height: "0.75rem", viewBox: "0 0 24 24", fill: "none", stroke: "currentColor",
        strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": "true", focusable: "false" },
        kind.paths.map((d) => h("path", { key: d, d }))),
      entry.count > 1 && h("span", { style: { fontSize: 10, fontVariantNumeric: "tabular-nums" } }, entry.count));
  }

  // Reads the chat's whole history ahead of the reader, so the outline covers
  // the entire session. Ahead reads never move the chat view. Buzz holds about
  // 8 MB of history per chat; past that, reads stop and the outline is partial.
  // Returns "reading", "complete" or "partial".
  function useWholeHistory(session, channelId, win) {
    const asked = React.useRef(-1);
    const [stalled, setStalled] = React.useState(false);
    const complete = !win.hasMore;
    const blocked = stalled || win.historyLimited || win.hasNewer || !!session.channels.cachedOnly;
    React.useEffect(() => {
      if (complete || blocked || win.loadingOlder || win.status === "loading") return;
      if (asked.current === win.rows.length) { setStalled(true); return; }
      asked.current = win.rows.length;
      try { session.channels.loadOlder(channelId, PAGE_ROWS, true); } catch { setStalled(true); return; }
      // A read the store declines changes nothing, so check back.
      const t = setTimeout(() => {
        const now = session.channels.window(channelId);
        if (!now.loadingOlder && now.hasMore && now.rows.length === asked.current) setStalled(true);
      }, 4000);
      return () => clearTimeout(t);
    }, [complete, blocked, win.loadingOlder, win.status, win.rows.length]);
    return complete ? "complete" : blocked ? "partial" : "reading";
  }

  function KindChip({ kind, count, active, onClick }) {
    return h("button", {
      type: "button", onClick, "aria-pressed": active,
      title: `Prompts that produced ${kind.label.toLowerCase()}s`,
      style: {
        display: "inline-flex", alignItems: "center", gap: 4,
        border: `1px solid ${active ? "var(--affordance-accent-prominent)" : "var(--border-standard)"}`,
        borderRadius: 999, padding: "2px 8px",
        fontSize: 12, fontWeight: active ? 600 : 400, cursor: "pointer", whiteSpace: "nowrap",
        color: active ? "var(--text-on-accent)" : "var(--text-secondary)",
        background: active ? "var(--affordance-accent-prominent)" : "transparent",
      },
    },
      h("svg", { width: "0.75rem", height: "0.75rem", viewBox: "0 0 24 24", fill: "none", stroke: "currentColor",
        strokeWidth: active ? 2.5 : 2, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": "true", focusable: "false" },
        (active ? ["M5 12l5 5l10 -10"] : kind.paths).map((d) => h("path", { key: d, d }))),
      `${kind.label} ${count}`);
  }

  function Outline({ state, channelId }) {
    const session = state.session;
    const viewer = state.viewer || "";
    const win = useWindow(session, channelId);
    const history = useWholeHistory(session, channelId, win);
    const numbered = history === "complete";
    const [query, setQuery] = React.useState("");
    const [kinds, setKinds] = React.useState(() => new Set());
    const toggleKind = (id) => setKinds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
    const [activeId, setActiveId] = React.useState(null);
    const listRef = React.useRef(null);

    const items = React.useMemo(() => promptsOf(win.rows, viewer, channelId), [win.rows, viewer, channelId]);

    const q = query.trim().toLowerCase();
    // Prompts per artifact kind, for the chips; a kind no prompt produced gets no chip.
    const kindCounts = React.useMemo(() => {
      const c = new Map();
      for (const i of items) for (const k of i.artifacts.keys()) c.set(k, (c.get(k) || 0) + 1);
      return c;
    }, [items]);
    const filtering = !!q || kinds.size > 0;
    const shown = filtering
      ? items.filter((i) => (!q || i.full.toLowerCase().includes(q)) &&
          (!kinds.size || [...kinds].some((k) => i.artifacts.has(k))))
      : items;

    // Open at the newest prompt; keep following new ones while you're at the bottom.
    const pinned = React.useRef(true);
    React.useLayoutEffect(() => {
      const el = listRef.current;
      if (el && pinned.current && !filtering) el.scrollTop = el.scrollHeight;
    }, [items.length, filtering]);
    const onScroll = (e) => {
      const el = e.currentTarget;
      pinned.current = el.scrollHeight - el.scrollTop - el.clientHeight < 24;
    };

    const open = (messageId, threadRootId) => ctx.navigation.open({
      version: 1, kind: "conversation",
      scope: { viewer, communityOrigin: state.origin || "" },
      channelId, messageId,
      ...(threadRootId ? { threadRootId } : {}),
    });
    const jump = (item) => { setActiveId(item.id); open(item.id, item.threadRootId); };

    const count = `${items.length} prompt${items.length === 1 ? "" : "s"}`;
    const status = history === "reading"
      ? `Reading the whole chat… ${count} so far`
      : history === "partial"
        ? `${count} from the most recent part of this chat. It's too long for Buzz to hold in full, so older prompts are left out.`
        : null;
    const muted = { color: "var(--text-secondary)", fontSize: 12, margin: 0 };

    return h("div", { style: { display: "flex", flexDirection: "column", height: "100%", minHeight: 0 } },
      h("div", { style: { display: "grid", gap: 6, padding: "8px var(--space-panel-inset, 12px)",
        borderBottom: "1px solid var(--border-standard)" } },
        h("input", {
          type: "search", value: query,
          placeholder: numbered ? `Search ${count}…` : "Search prompts…",
          "aria-label": "Search prompts", onChange: (e) => setQuery(e.target.value),
          onKeyDown: (e) => { if (e.key === "Enter" && shown.length) jump(shown[0]); },
          style: { minWidth: 0, fontSize: 13, padding: "5px 8px", borderRadius: 6,
            border: "1px solid var(--border-standard)", background: "transparent", color: "var(--text-primary)" },
        }),
        status && h("p", { role: "status", style: muted }, status),
        kindCounts.size > 0 && h("div", { role: "group", "aria-label": "Show prompts that produced",
          style: { display: "flex", flexWrap: "wrap", gap: 6 } },
          KINDS.filter((k) => kindCounts.has(k.id)).map((k) =>
            h(KindChip, { key: k.id, kind: k, count: kindCounts.get(k.id), active: kinds.has(k.id), onClick: () => toggleKind(k.id) })),
          kinds.size > 0 && h("button", { type: "button", onClick: () => setKinds(new Set()),
            style: { border: "none", background: "transparent", padding: "2px 4px", fontSize: 12, cursor: "pointer",
              color: "var(--text-link)" } }, "Clear")),
        filtering && h("p", { style: muted }, `${shown.length} of ${count} match`)),
      h("div", { ref: listRef, onScroll,
        style: { flex: 1, minHeight: 0, overflow: "auto", padding: "6px var(--space-panel-inset, 12px)",
          display: "grid", gap: 2, alignContent: "start" } },
        !items.length && history !== "reading" && h("p", { style: { ...muted, fontSize: 13 } },
          "You haven't sent a prompt in this chat yet."),
        items.length > 0 && !shown.length && h("p", { style: { ...muted, fontSize: 13 } },
          kinds.size ? "No prompt matches these filters." : "No prompt matches that search."),
        shown.map((item) => h(Row, { key: item.id, item, numbered, active: item.id === activeId, onJump: () => jump(item),
          onArtifact: (entry) => { setActiveId(item.id); open(entry.messageId, entry.threadRootId); } })),
      ),
    );
  }

  function Panel({ channelContext, context }) {
    const state = useRelay();
    const channelId = channelContext?.channelId || context?.channelId;
    const ready = !!channelId && state.status === "ready" && state.session &&
      (!channelContext || state.scope === channelContext.scope);
    if (ctx.panels.useTabTitle) ctx.panels.useTabTitle("Prompts");
    if (!ready)
      return h("p", { role: "status", style: { padding: "var(--space-panel-inset, 12px)", color: "var(--text-secondary)" } },
        "The prompt outline is unavailable while the connection recovers.");
    return h(Outline, { key: `${state.scope}:${state.generation}:${channelId}`, state, channelId });
  }

  ctx.panels.register({
    id: "prompts",
    title: "Prompt outline",
    matches: () => false,
    channelLauncher: Launcher,
    channelPlacement: "tab",
    tabIcon: () => h(ListIcon, { size: 14 }),
    channelMenu: { label: "View prompt outline", eligible: () => true },
    component: Panel,
  });
}
