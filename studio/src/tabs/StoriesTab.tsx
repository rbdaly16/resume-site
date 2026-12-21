import { useEffect, useRef, useState } from "react";
import type { TabProps } from "../tabs";
import type { Bullet, Entry, SparStory } from "../../../src/shared/schema";
import { chronological, formatRange } from "../../../src/shared/dates";
import { kindInfo } from "../../../src/shared/entryKinds";
import { storyState, type StoryState } from "../../../src/shared/story";
import { StoryCard } from "../../../src/components/StoryCard";
import { api, type ChatTurn } from "../api";
import { TextArea } from "../components/fields";

const STATE_LABEL: Record<StoryState, string> = {
  missing: "No story yet",
  outdated: "Out of date",
  current: "Written by Claude",
  "hand-written": "Edited by you",
};

/** Write, rewrite, hand-edit, or deepen (by chatting) the SPAR story for each bullet. */
export function StoriesTab({ handle, profile, draft, ai }: TabProps) {
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState<{ kind: "error" | "success"; text: string } | null>(null);
  const entries = chronological(profile.entries).reverse();
  const all = entries.flatMap((e) => e.bullets.map((b) => storyState(e, b)));
  const count = (s: StoryState) => all.filter((x) => x === s).length;

  async function bulk(mode: "missing" | "outdated") {
    setMessage(null);
    setBusy("bulk");
    try {
      await draft.flush();
      const r = await api.writeStories(handle, mode);
      draft.replaceSaved(r.profile);
      setMessage(
        r.failed.length
          ? { kind: "error", text: `Wrote ${r.written}. ${r.failed.length} failed: ${r.failed.join("; ")}` }
          : { kind: "success", text: r.written ? `Wrote ${r.written} stories.` : "Everything is already up to date." },
      );
    } catch (e) {
      setMessage({ kind: "error", text: (e as Error).message });
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="studio-stack">
      <section className="card studio-stack">
        <h2>Stories</h2>
        <p className="muted">
          Each bullet becomes a short SPAR story: Situation, Problem, Action, Result. Claude writes from your bullet, your answers in
          Questions, any notes from chats, and summaries of linked articles. It's told not to invent facts, so the more you give it,
          the better the story.
        </p>
        <p>
          {count("missing")} without a story · {count("outdated")} out of date · {count("current") + count("hand-written")} up to date
        </p>
        {ai ? (
          <div className="studio-row">
            <button className="button" disabled={!!busy || !count("missing")} onClick={() => bulk("missing")}>
              {busy === "bulk" ? "Writing… (a few seconds per story)" : `Write ${count("missing")} missing stories`}
            </button>
            <button className="button ghost" disabled={!!busy || count("missing") + count("outdated") === 0} onClick={() => bulk("outdated")}>
              Also rewrite out-of-date ones
            </button>
          </div>
        ) : (
          <p className="muted">Writing stories needs Claude. You can still write or edit them by hand below.</p>
        )}
        {message && <p className={message.kind === "error" ? "studio-error" : "studio-success"}>{message.text}</p>}
      </section>

      {entries.map((entry) => (
        <section key={entry.id} className="card studio-stack">
          <h3 className="story-entry-title">
            {kindInfo(entry.kind).emoji} {entry.title} <span className="muted">· {entry.org} · {formatRange(entry, true)}</span>
          </h3>
          {entry.bullets.length === 0 && <p className="muted">No bullets. Add some under “Entries & media”.</p>}
          {entry.bullets.map((bullet) => (
            <BulletStory key={bullet.id} handle={handle} entry={entry} bullet={bullet} draft={draft} ai={ai} busy={busy} setBusy={setBusy} />
          ))}
        </section>
      ))}
    </div>
  );
}

type RowProps = Pick<TabProps, "handle" | "draft" | "ai"> & {
  entry: Entry;
  bullet: Bullet;
  busy: string | null;
  setBusy: (b: string | null) => void;
};

function BulletStory({ handle, entry, bullet, draft, ai, busy, setBusy }: RowProps) {
  const [mode, setMode] = useState<"view" | "edit" | "chat">("view");
  const [error, setError] = useState("");
  const state = storyState(entry, bullet);
  const key = `${entry.id}/${bullet.id}`;

  async function write() {
    setError("");
    setBusy(key);
    try {
      await draft.flush();
      draft.replaceSaved(await api.writeStory(handle, entry.id, bullet.id));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(null);
    }
  }

  const saveStory = (story: SparStory) =>
    draft.update((p) => ({
      ...p,
      entries: p.entries.map((e) =>
        e.id === entry.id ? { ...e, bullets: e.bullets.map((b) => (b.id === bullet.id ? { ...b, story } : b)) } : e,
      ),
    }));

  return (
    <div className="bullet-story">
      <div className="studio-row">
        <span className={`story-state state-${state}`}>{STATE_LABEL[state]}</span>
        <span className="grow" />
        {ai && (
          <button className="button ghost small" disabled={!!busy} onClick={write}>
            {busy === key ? "Writing…" : bullet.story ? "Rewrite" : "Write story"}
          </button>
        )}
        {ai && (
          <button className={`button ghost small${mode === "chat" ? " active" : ""}`} onClick={() => setMode(mode === "chat" ? "view" : "chat")}>
            💬 Add details
          </button>
        )}
        <button className={`button ghost small${mode === "edit" ? " active" : ""}`} onClick={() => setMode(mode === "edit" ? "view" : "edit")}>
          ✎ Edit by hand
        </button>
      </div>
      {error && <p className="studio-error">{error}</p>}

      {mode === "edit" ? (
        <StoryForm
          story={bullet.story ?? { situation: "", problem: "", action: "", result: "" }}
          onChange={(s) => saveStory({ ...s, generatedFrom: undefined, updatedAt: new Date().toISOString().slice(0, 10) })}
        />
      ) : (
        <StoryCard entry={entry} bullet={bullet} />
      )}
      {bullet.notes && mode !== "edit" && (
        <details className="story-notes">
          <summary>Notes from your chats</summary>
          <p>{bullet.notes}</p>
        </details>
      )}
      {mode === "chat" && <StoryChat handle={handle} entry={entry} bullet={bullet} draft={draft} onDone={() => setMode("view")} />}
    </div>
  );
}

function StoryForm({ story, onChange }: { story: SparStory; onChange: (s: SparStory) => void }) {
  return (
    <div className="studio-grid">
      {(["situation", "problem", "action", "result"] as const).map((k) => (
        <label className="field" key={k}>
          <span className="field-label">{k[0].toUpperCase() + k.slice(1)}</span>
          <TextArea rows={3} value={story[k]} onChange={(v) => onChange({ ...story, [k]: v })} />
        </label>
      ))}
    </div>
  );
}

/** A short interview with Claude; "Update the story" saves the details as notes and rewrites the story. */
function StoryChat({ handle, entry, bullet, draft, onDone }: Pick<TabProps, "handle" | "draft"> & { entry: Entry; bullet: Bullet; onDone: () => void }) {
  const [turns, setTurns] = useState<ChatTurn[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState<"reply" | "apply" | null>(null);
  const [error, setError] = useState("");
  const log = useRef<HTMLDivElement>(null);
  const started = useRef(false);

  async function ask(next: ChatTurn[]) {
    setError("");
    setBusy("reply");
    try {
      await draft.flush();
      const { reply } = await api.chat(handle, entry.id, bullet.id, next);
      setTurns([...next, { role: "assistant", content: reply }]);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(null);
    }
  }

  useEffect(() => {
    // Claude opens with its first question (guarded against StrictMode's double run).
    if (started.current) return;
    started.current = true;
    ask([]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    log.current?.scrollTo({ top: log.current.scrollHeight, behavior: "smooth" });
  }, [turns, busy]);

  function send() {
    if (!input.trim() || busy) return;
    const next: ChatTurn[] = [...turns, { role: "user", content: input.trim() }];
    setTurns(next);
    setInput("");
    ask(next);
  }

  async function apply() {
    setError("");
    setBusy("apply");
    try {
      await draft.flush();
      draft.replaceSaved(await api.applyChat(handle, entry.id, bullet.id, turns));
      onDone();
    } catch (e) {
      setError((e as Error).message);
      setBusy(null);
    }
  }

  return (
    <div className="story-chat">
      <div className="story-chat-log" ref={log}>
        {turns.map((t, i) => (
          <p key={i} className={`chat-bubble ${t.role}`}>{t.content}</p>
        ))}
        {busy === "reply" && <p className="chat-bubble assistant muted">…</p>}
      </div>
      <form className="studio-row" onSubmit={(e) => { e.preventDefault(); send(); }}>
        <TextArea
          rows={2}
          placeholder="Answer in your own words…"
          value={input}
          onChange={setInput}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              send();
            }
          }}
        />
        <button className="button ghost" disabled={!input.trim() || !!busy}>Send</button>
      </form>
      <div className="studio-row">
        <button className="button" disabled={!!busy || !turns.some((t) => t.role === "user")} onClick={apply}>
          {busy === "apply" ? "Updating the story…" : "Update the story"}
        </button>
        <button className="button ghost" onClick={onDone}>Close</button>
      </div>
      {error && <p className="studio-error">{error}</p>}
    </div>
  );
}
