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

  function Row({ item, numbered, active, onJump }) {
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
      h("span", { style: { fontSize: 11, color: "var(--text-tertiary)" } },
        when(item.at) + (item.threadRootId ? " · in thread" : "") + (item.failed ? " · not sent" : "")),
    );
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

  function Outline({ state, channelId }) {
    const session = state.session;
    const viewer = state.viewer || "";
    const win = useWindow(session, channelId);
    const history = useWholeHistory(session, channelId, win);
    const numbered = history === "complete";
    const [query, setQuery] = React.useState("");
    const [activeId, setActiveId] = React.useState(null);
    const listRef = React.useRef(null);

    const items = React.useMemo(() => {
      const mine = win.rows.filter((row) =>
        row.authorId === viewer && (!row.channelId || row.channelId === channelId));
      mine.sort((a, b) => (a.createdAtMs ?? a.createdAt * 1000) - (b.createdAtMs ?? b.createdAt * 1000));
      return mine.map((row, i) => ({
        id: row.id,
        n: i + 1,
        at: row.createdAtMs ?? row.createdAt * 1000,
        threadRootId: row.threadRootId,
        failed: row.delivery === "failed",
        preview: previewOf(row),
        full: fullText(row),
      }));
    }, [win.rows, viewer, channelId]);

    const q = query.trim().toLowerCase();
    const shown = q ? items.filter((i) => i.full.toLowerCase().includes(q)) : items;

    // Open at the newest prompt; keep following new ones while you're at the bottom.
    const pinned = React.useRef(true);
    React.useLayoutEffect(() => {
      const el = listRef.current;
      if (el && pinned.current && !q) el.scrollTop = el.scrollHeight;
    }, [items.length, q]);
    const onScroll = (e) => {
      const el = e.currentTarget;
      pinned.current = el.scrollHeight - el.scrollTop - el.clientHeight < 24;
    };

    const jump = (item) => {
      setActiveId(item.id);
      ctx.navigation.open({
        version: 1, kind: "conversation",
        scope: { viewer, communityOrigin: state.origin || "" },
        channelId, messageId: item.id,
        ...(item.threadRootId ? { threadRootId: item.threadRootId } : {}),
      });
    };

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
        q && h("p", { style: muted }, `${shown.length} of ${count} match`)),
      h("div", { ref: listRef, onScroll,
        style: { flex: 1, minHeight: 0, overflow: "auto", padding: "6px var(--space-panel-inset, 12px)",
          display: "grid", gap: 2, alignContent: "start" } },
        !items.length && history !== "reading" && h("p", { style: { ...muted, fontSize: 13 } },
          "You haven't sent a prompt in this chat yet."),
        items.length > 0 && !shown.length && h("p", { style: { ...muted, fontSize: 13 } },
          "No prompt matches that search."),
        shown.map((item) => h(Row, { key: item.id, item, numbered, active: item.id === activeId, onJump: () => jump(item) })),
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
