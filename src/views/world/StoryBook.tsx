import { useEffect, useRef } from "react";
import type { Entry } from "../../shared/schema";
import { formatRange } from "../../shared/dates";
import { kindInfo } from "../../shared/entryKinds";
import { Monster, type Character } from "./characters";

/**
 * The visitor's monster pops open a book for the current stop:
 * left page = what and where, right page = the bullet points from the resume.
 */
export function StoryBook({
  entry,
  character,
  onClose,
  onReadStories,
}: {
  entry: Entry;
  character: Character | undefined;
  onClose: () => void;
  onReadStories: () => void;
}) {
  const kind = kindInfo(entry.kind);
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    closeRef.current?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="storybook" role="dialog" aria-modal="false" aria-label={`${entry.title}, ${entry.org}`}>
      <div className="storybook-scrim" onClick={onClose} />
      <div className="storybook-wrap">
        {character && (
          <div className="storybook-reader" aria-hidden>
            <Monster character={character} size={64} />
          </div>
        )}
        <div className="storybook-book" style={{ "--kind": kind.color } as React.CSSProperties}>
          <button ref={closeRef} className="storybook-close" onClick={onClose} aria-label="Close the book">×</button>

          <section className="storybook-page storybook-left">
            <span className="storybook-emoji" aria-hidden>{kind.emoji}</span>
            <h3>{entry.title}</h3>
            <p className="storybook-org">{entry.org}</p>
            <p className="storybook-meta">📍 {entry.location.label}</p>
            <p className="storybook-meta">📅 {formatRange(entry)}</p>
            {entry.summary && <p className="storybook-summary">{entry.summary}</p>}
          </section>

          <section className="storybook-page storybook-right">
            <h4>From the résumé</h4>
            {entry.bullets.length ? (
              <ul>
                {entry.bullets.map((b) => (
                  <li key={b.id}>{b.text}</li>
                ))}
              </ul>
            ) : (
              <p className="storybook-empty">No bullet points for this one yet.</p>
            )}
            {entry.bullets.length > 0 && (
              <button className="storybook-more" onClick={onReadStories}>
                Read the stories behind these
              </button>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
