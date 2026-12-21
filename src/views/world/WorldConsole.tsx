import { formatRange } from "../../shared/dates";
import { kindInfo } from "../../shared/entryKinds";
import { Monster, type Character } from "./characters";
import { MiniMap } from "./MiniMap";
import type { Stop } from "./tour";

type Mode = "choose" | "tour" | "explore";

/**
 * The game-style command bar along the bottom of the world view:
 * left = your character and the commands, centre = highlights of the current stop, right = the mini map.
 */
export function WorldConsole({
  character,
  personName,
  headline,
  stops,
  active,
  mode,
  onSelect,
  onTour,
  onExplore,
  onOverview,
  onChangeCharacter,
  onReadStory,
}: {
  character: Character | undefined;
  personName: string;
  headline: string;
  stops: Stop[];
  active: number | null;
  mode: Mode;
  onSelect: (i: number) => void;
  onTour: () => void;
  onExplore: () => void;
  onOverview: () => void;
  onChangeCharacter: () => void;
  onReadStory: () => void;
}) {
  const stop = active !== null ? stops[active] : null;
  const prev = () => onSelect(active === null ? stops.length - 1 : Math.max(0, active - 1));
  const next = () => onSelect(active === null ? 0 : Math.min(stops.length - 1, active + 1));

  const commands: { icon: string; label: string; hint: string; onClick: () => void; disabled?: boolean; on?: boolean }[] = [
    { icon: "◀", label: "Prev", hint: "Previous stop (←)", onClick: prev, disabled: active === 0 },
    { icon: "▶", label: "Next", hint: "Next stop (→)", onClick: next, disabled: active === stops.length - 1 },
    { icon: "🌍", label: "Overview", hint: "Zoom out to see every stop", onClick: onOverview, disabled: active === null },
    { icon: "🗺️", label: "Tour", hint: "Visit every stop in order", onClick: onTour, on: mode === "tour" },
    { icon: "🧭", label: "Explore", hint: "Wander at your own pace", onClick: onExplore, on: mode === "explore" },
    { icon: "🎭", label: "Character", hint: "Pick a different character", onClick: onChangeCharacter },
  ];

  return (
    <section className="world-console" aria-label="World controls">
      <div className="console-panel console-left">
        <div className="console-portrait" title={character?.name}>
          {character && <Monster character={character} size={54} />}
        </div>
        <div className="console-commands">
          {commands.map((c) => (
            <button
              key={c.label}
              className={`console-cmd${c.on ? " on" : ""}`}
              onClick={c.onClick}
              disabled={c.disabled}
              title={c.hint}
              aria-label={c.hint}
            >
              <span aria-hidden>{c.icon}</span>
              <small>{c.label}</small>
            </button>
          ))}
        </div>
      </div>

      <div className="console-panel console-center" aria-live="polite">
        {stop ? <StopHighlights stop={stop} total={stops.length} onReadStory={onReadStory} /> : <Overview personName={personName} headline={headline} stops={stops} />}
      </div>

      <div className="console-panel console-right">
        <MiniMap stops={stops} active={active} onSelect={onSelect} />
      </div>
    </section>
  );
}

function StopHighlights({ stop, total, onReadStory }: { stop: Stop; total: number; onReadStory: () => void }) {
  const { entry } = stop;
  const kind = kindInfo(entry.kind);
  return (
    <div className="console-stop" style={{ "--kind": kind.color } as React.CSSProperties}>
      <header>
        <span className="console-stop-badge" aria-hidden>{kind.emoji}</span>
        <div className="console-stop-title">
          <h3>{entry.title}</h3>
          <p>{entry.org}</p>
        </div>
        <span className="console-stop-count">Stop {stop.number} / {total}</span>
      </header>
      <ul className="console-chips">
        <li>📍 {entry.location.label}</li>
        <li>📅 {formatRange(entry, true)}</li>
        <li>{kind.emoji} {kind.label}</li>
      </ul>
      <button className="console-read" onClick={onReadStory}>📖 Read the full story</button>
    </div>
  );
}

function Overview({ personName, headline, stops }: { personName: string; headline: string; stops: Stop[] }) {
  const places = new Set(stops.map((s) => s.entry.location.label)).size;
  const first = stops[0]?.entry.start.slice(0, 4);
  const last = stops.at(-1)?.entry;
  const end = last ? (last.end ? last.end.slice(0, 4) : "Present") : "";
  return (
    <div className="console-stop console-overview">
      <header>
        <span className="console-stop-badge" aria-hidden>🌍</span>
        <div className="console-stop-title">
          <h3>{personName}</h3>
          <p>{headline}</p>
        </div>
      </header>
      <ul className="console-chips">
        <li>🚩 {stops.length} stops</li>
        <li>📍 {places} places</li>
        {first && <li>📅 {first} – {end}</li>}
      </ul>
      <p className="console-hint">Press ▶ Next or click a pin to visit a stop. Arrow keys work too.</p>
    </div>
  );
}
