import { useEffect, useRef, useState, type ReactNode } from "react";
import type { Entry } from "../../../shared/schema";
import { askGuide, GuideError, type ChatTurn } from "./askGuide";
import { GuideMonster, type Guide } from "./guides";

/** What to say when the agent can't answer. */
export function explain(code: string, first: string, email?: string): string {
  const reach = email ? ` You can always reach ${first} at ${email}.` : "";
  switch (code) {
    case "slow_down":
      return "Whoa, that's a lot of questions at once. Give me a minute to catch my breath.";
    case "daily_limit":
      return `That's all the questions I can answer today.${reach}`;
    case "resting":
      return `I'm resting for the rest of the month.${reach}`;
    default:
      return `I couldn't reach my notes just now. Try again in a moment.${reach}`;
  }
}

/** Starter questions for a stop. */
const suggestions = (entry: Entry) => [
  `What was the hardest part at ${entry.org.split(",")[0]}?`,
  "Why did you go there?",
  "What did you take with you to the next stop?",
];

/**
 * "Ask the guide": a chat with the visitor's monster about the stop they're on.
 * The conversation carries over from stop to stop.
 */
export function GuideChat({
  handle,
  guide,
  entry,
  first,
  email,
  turns,
  setTurns,
  onClose,
  avatar,
  greeting,
  autoFocus = true,
}: {
  handle: string;
  /** A monster guide, or just an id when the caller draws its own avatar. */
  guide: Guide | { id: string };
  entry: Entry;
  first: string;
  email?: string;
  turns: ChatTurn[];
  setTurns: (fn: (t: ChatTurn[]) => ChatTurn[]) => void;
  onClose: () => void;
  avatar?: ReactNode;
  /** The opening line; by default it names the stop. */
  greeting?: ReactNode;
  autoFocus?: boolean;
}) {
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  const log = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (autoFocus) input.current?.focus();
  }, [autoFocus]);
  useEffect(() => {
    log.current?.scrollTo({ top: log.current.scrollHeight, behavior: "smooth" });
  }, [turns, busy, notice]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [onClose]);

  const ask = async (question: string) => {
    const q = question.trim().slice(0, 600);
    if (!q || busy) return;
    const next: ChatTurn[] = [...turns, { role: "user", content: q }];
    setTurns(() => next);
    setDraft("");
    setNotice(null);
    setBusy(true);
    try {
      const reply = await askGuide({ handle, guide: guide.id, stopId: entry.id, turns: next });
      setTurns((t) => [...t, { role: "assistant", content: reply }]);
    } catch (e) {
      // Drop the unanswered question so the conversation stays question/answer pairs.
      setTurns((t) => t.slice(0, -1));
      setDraft(q);
      setNotice(explain(e instanceof GuideError ? e.code : "unavailable", first, email));
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="guide-chat" role="dialog" aria-label={`Ask ${first}`}>
      <header className="guide-chat-head">
        {avatar ?? ("character" in guide ? <GuideMonster guide={guide} size={44} /> : null)}
        <div>
          <strong>Ask {first}</strong>
          <span>AI version of {first} · answers from his story · can make mistakes</span>
        </div>
        <button className="guide-chat-close" onClick={onClose} aria-label="Close chat">
          Close
        </button>
      </header>

      <div className="guide-chat-log" ref={log} aria-live="polite">
        <p className="guide-chat-msg assistant">
          {greeting ?? (
            <>
              Hi, I'm {first}! This is <strong>{entry.org}</strong> in {entry.location.label}. Ask me anything about my time here, or anywhere else on the map.
            </>
          )}
        </p>
        {turns.map((t, i) => (
          <p key={i} className={`guide-chat-msg ${t.role}`}>
            {t.content}
          </p>
        ))}
        {busy && (
          <p className="guide-chat-msg assistant typing" aria-label="Thinking">
            <span />
            <span />
            <span />
          </p>
        )}
        {notice && <p className="guide-chat-notice">{notice}</p>}
        {turns.length === 0 && !busy && (
          <div className="guide-chat-suggestions">
            {suggestions(entry).map((s) => (
              <button key={s} onClick={() => ask(s)}>
                {s}
              </button>
            ))}
          </div>
        )}
      </div>

      <form
        className="guide-chat-form"
        onSubmit={(e) => {
          e.preventDefault();
          ask(draft);
        }}
      >
        <textarea
          ref={input}
          rows={1}
          maxLength={600}
          value={draft}
          placeholder="Ask a question…"
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              ask(draft);
            }
          }}
        />
        <button type="submit" disabled={busy || !draft.trim()}>
          Ask
        </button>
      </form>
    </section>
  );
}
