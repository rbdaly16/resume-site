import { CHARACTERS, Monster, type Character } from "./characters";

export function CharacterPicker({ name, onPick }: { name: string; onPick: (c: Character) => void }) {
  return (
    <div className="world-overlay world-picker">
      <h1>Explore {name}'s world</h1>
      <p className="muted">Pick a monster to fly around as.</p>
      <ul className="picker-grid">
        {CHARACTERS.map((c) => (
          <li key={c.id}>
            <button className="picker-card" onClick={() => onPick(c)} style={{ "--body": c.body } as React.CSSProperties}>
              <Monster character={c} size={88} />
              <strong>{c.name}</strong>
              <span className="muted">{c.blurb}</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
