import { useState } from "react";
import { useProfile } from "../../../app/ProfileContext";
import { firstName } from "../../../shared/names";
import type { Entry } from "../../../shared/schema";
import { OrgBadge } from "../OrgBadge";
import { AGENT_URL, GuideError, findExperience, type Found } from "./askGuide";
import { explain } from "./GuideChat";

/**
 * "Does Bobby have experience with…?" The guide answers in a line or two and lists the chapters
 * that fit best, each with why, and a click opens that chapter. Hidden when there's no agent.
 */
export function ExperienceFinder({
  entries,
  guide,
  mediaUrl,
  onOpen,
  compact = false,
  busyText,
}: {
  entries: Entry[];
  guide: { id: string; name: string };
  mediaUrl: (src: string) => string;
  onOpen: (entry: Entry) => void;
  compact?: boolean;
  /** Shown while waiting for the answer. */
  busyText?: string;
}) {
  const { profile } = useProfile();
  const first = firstName(profile);
  const [topic, setTopic] = useState("");
  const [busy, setBusy] = useState(false);
  const [found, setFound] = useState<Found | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  if (!AGENT_URL) return null;

  const ask = async (e: React.FormEvent) => {
    e.preventDefault();
    const t = topic.trim();
    if (!t || busy) return;
    setBusy(true);
    setNotice(null);
    setFound(null);
    try {
      setFound(await findExperience({ handle: profile.handle, guide: guide.id, topic: t }));
    } catch (err) {
      setNotice(explain(err instanceof GuideError ? err.code : "unavailable", first, profile.email));
    } finally {
      setBusy(false);
    }
  };

  const chapterOf = (id: string) => entries.findIndex((e) => e.id === id);

  return (
    <div className={`finder${compact ? " compact" : ""}`}>
      <form className="finder-form" onSubmit={ask}>
        <label htmlFor={compact ? "finder-menu" : "finder-hello"}>Does {first} have experience with…</label>
        <div className="finder-row">
          <input
            id={compact ? "finder-menu" : "finder-hello"}
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            placeholder="e.g. Python, grant writing, teaching"
            maxLength={200}
            autoComplete="off"
          />
          <button type="submit" disabled={busy || !topic.trim()}>
            {busy ? "Looking…" : "Ask"}
          </button>
        </div>
      </form>
      {busy && (
        <p className="finder-status" aria-live="polite">
          {busyText ?? `The ${guide.name.toLowerCase()} is flipping through the chapters…`}
        </p>
      )}
      {notice && <p className="finder-status">{notice}</p>}
      {found && (
        <div className="finder-result" aria-live="polite">
          <p className="finder-reply">{found.reply}</p>
          {found.matches.length > 0 && (
            <ul className="finder-matches">
              {found.matches.map((m) => {
                const i = chapterOf(m.id);
                if (i < 0) return null;
                const entry = entries[i];
                return (
                  <li key={m.id}>
                    <button onClick={() => onOpen(entry)}>
                      <OrgBadge entry={entry} size={30} mediaUrl={mediaUrl} />
                      <span>
                        <strong>
                          Chapter {i + 1}: {entry.org}
                        </strong>
                        <small>{m.why}</small>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
          <p className="finder-note">AI version of {first} · answers from his story · can make mistakes</p>
        </div>
      )}
    </div>
  );
}
