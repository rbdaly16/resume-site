import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useProfile } from "../../app/ProfileContext";
import { chronological } from "../../shared/dates";
import { ENTRY_KINDS, type EntryKind } from "../../shared/entryKinds";
import { EntryStory } from "../../components/EntryStory";
import { Marker } from "./Marker";
import "./timeline.css";

/** Vertical timeline. Hover a marker for a highlight; click it for the stories below. */
export default function TimelineView() {
  const { profile } = useProfile();
  const entries = chronological(profile.entries);
  const [params, setParams] = useSearchParams();
  const selectedId = params.get("entry");
  const selected = entries.find((e) => e.id === selectedId) ?? null;
  const panelRef = useRef<HTMLElement>(null);
  const [scrollOnSelect, setScrollOnSelect] = useState(false);

  const kindsUsed = [...new Set(entries.map((e) => e.kind))] as EntryKind[];

  function select(id: string) {
    const next = new URLSearchParams(params);
    if (id === selectedId) next.delete("entry");
    else next.set("entry", id);
    setParams(next, { replace: true });
    setScrollOnSelect(id !== selectedId);
  }

  useEffect(() => {
    if (selected && scrollOnSelect) {
      panelRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      setScrollOnSelect(false);
    }
  }, [selected, scrollOnSelect]);

  return (
    <main className="timeline-view">
      <header className="timeline-intro">
        <h1>{profile.name}'s timeline</h1>
        <p className="muted">Hover over a moment for a quick look. Click it to read the full story.</p>
        <ul className="timeline-legend" aria-label="Legend">
          {kindsUsed.map((k) => (
            <li key={k}><span aria-hidden>{ENTRY_KINDS[k].emoji}</span> {ENTRY_KINDS[k].label}</li>
          ))}
        </ul>
      </header>

      <ol className="timeline">
        {entries.map((entry) => (
          <Marker key={entry.id} entry={entry} selected={entry.id === selectedId} onSelect={() => select(entry.id)} />
        ))}
      </ol>

      <section ref={panelRef} className="timeline-panel" aria-live="polite">
        {selected ? (
          <div className="card">
            <EntryStory entry={selected} />
          </div>
        ) : (
          <p className="timeline-panel-empty muted">Pick a moment above to see its story here.</p>
        )}
      </section>
    </main>
  );
}
