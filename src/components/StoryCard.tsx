import type { Bullet, Entry } from "../shared/schema";
import { storyFor } from "../shared/story";
import "./StoryCard.css";

const PARTS = [
  { key: "situation", label: "Situation" },
  { key: "problem", label: "Problem" },
  { key: "action", label: "Action" },
  { key: "result", label: "Result" },
] as const;

/** One bullet told as a SPAR story. Parts with no content are hidden, never invented. */
export function StoryCard({ entry, bullet }: { entry: Entry; bullet: Bullet }) {
  const story = storyFor(entry, bullet);
  return (
    <article className="story-card">
      <p className="story-headline">{bullet.text}</p>
      <dl className="spar">
        {PARTS.filter((p) => story[p.key]).map((p) => (
          <div key={p.key} className={`spar-part spar-${p.key}`}>
            <dt>{p.label}</dt>
            <dd>{story[p.key]}</dd>
          </div>
        ))}
      </dl>
      {story.draft && <p className="story-draft">Short version from the resume. The full story hasn't been written yet.</p>}
    </article>
  );
}
