import type { Entry } from "../shared/schema";
import { formatRange } from "../shared/dates";
import { kindInfo } from "../shared/entryKinds";
import { StoryCard } from "./StoryCard";
import { MediaGallery } from "./MediaGallery";
import "./EntryStory.css";

/**
 * The full story of one entry: heading, a SPAR story per bullet, media, and why it ended.
 * Shared by the timeline and world views.
 */
export function EntryStory({ entry, headingLevel = 2 }: { entry: Entry; headingLevel?: 2 | 3 }) {
  const kind = kindInfo(entry.kind);
  const H = `h${headingLevel}` as const;
  return (
    <div className="entry-story">
      <header className="entry-story-head">
        <span className="entry-story-icon" style={{ background: `${kind.color}22`, borderColor: kind.color }} aria-hidden>
          {kind.emoji}
        </span>
        <div>
          <H>{entry.title}</H>
          <p className="muted">
            {entry.org} · {entry.location.label} · {formatRange(entry)}
          </p>
        </div>
      </header>
      {entry.summary && <p>{entry.summary}</p>}
      {entry.bullets.length > 0 && (
        <div className="entry-story-list">
          {entry.bullets.map((b) => <StoryCard key={b.id} entry={entry} bullet={b} />)}
        </div>
      )}
      {entry.media.length > 0 && (
        <section>
          <h4 className="section-label">Photos, videos and links</h4>
          <MediaGallery media={entry.media} />
        </section>
      )}
      {entry.whyLeft && (
        <p className="entry-story-next">
          <strong>What came next:</strong> {entry.whyLeft}
        </p>
      )}
    </div>
  );
}
