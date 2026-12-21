import type { Entry } from "../../shared/schema";
import { formatRange } from "../../shared/dates";
import { kindInfo } from "../../shared/entryKinds";

type Props = { entry: Entry; selected: boolean; onSelect: () => void };

/** One stop on the timeline: emoji marker, label, and a hover/focus highlight card. */
export function Marker({ entry, selected, onSelect }: Props) {
  const kind = kindInfo(entry.kind);
  const highlight = entry.summary ?? entry.bullets[0]?.text;
  const hoverId = `hover-${entry.id}`;

  return (
    <li className={`timeline-item${selected ? " selected" : ""}`} style={{ "--kind": kind.color } as React.CSSProperties}>
      <span className="timeline-year">{entry.start.slice(0, 4)}</span>
      <button className="timeline-marker" onClick={onSelect} aria-expanded={selected} aria-describedby={hoverId}>
        <span className="timeline-emoji" aria-hidden>{kind.emoji}</span>
        <span className="timeline-label">
          <strong>{entry.title}</strong>
          <span>{entry.org}</span>
        </span>
      </button>
      <div className="timeline-hover" role="tooltip" id={hoverId}>
        <span className="timeline-hover-kind">{kind.emoji} {kind.label}</span>
        <strong>{entry.title}</strong>
        <span className="muted">{entry.org} · {entry.location.label}</span>
        <span className="muted">{formatRange(entry)}</span>
        {highlight && <p>{highlight}</p>}
        <span className="timeline-hover-cta">Click to read the story ↓</span>
      </div>
    </li>
  );
}
