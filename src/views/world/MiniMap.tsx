import { formatRange } from "../../shared/dates";
import { kindInfo } from "../../shared/entryKinds";
import type { Stop } from "./tour";

const W = 200;
const H = 120;
const PAD = 14;

/** Corner map of every stop and the route between them. Click a dot to jump there. */
export function MiniMap({ stops, active, onSelect }: { stops: Stop[]; active: number | null; onSelect: (i: number) => void }) {
  if (!stops.length) return null;
  const lngs = stops.map((s) => s.lng);
  const lats = stops.map((s) => s.lat);
  const [minX, maxX, minY, maxY] = [Math.min(...lngs), Math.max(...lngs), Math.min(...lats), Math.max(...lats)];
  const scale = Math.min((W - 2 * PAD) / Math.max(maxX - minX, 1), (H - 2 * PAD) / Math.max(maxY - minY, 1));
  const offX = (W - (maxX - minX) * scale) / 2;
  const offY = (H - (maxY - minY) * scale) / 2;
  const pt = (s: Stop) => [offX + (s.lng - minX) * scale, H - (offY + (s.lat - minY) * scale)] as const;

  return (
    <nav className="world-minimap" aria-label="Mini map">
      <svg viewBox={`0 0 ${W} ${H}`} role="presentation">
        <polyline points={stops.map((s) => pt(s).join(",")).join(" ")} className="minimap-route" />
        {stops.map((s, i) => {
          const [x, y] = pt(s);
          return (
            <g key={s.entry.id} className={`minimap-dot${i === active ? " active" : ""}`} onClick={() => onSelect(i)}>
              <title>{`${s.number}. ${s.entry.org}, ${s.entry.title} — ${s.entry.location.label}, ${formatRange(s.entry, true)}`}</title>
              <circle cx={x} cy={y} r={i === active ? 9 : 7} fill={kindInfo(s.entry.kind).color} />
              <text x={x} y={y + 3.5} textAnchor="middle">{s.number}</text>
            </g>
          );
        })}
      </svg>
      <ol className="minimap-list">
        {stops.map((s, i) => (
          <li key={s.entry.id}>
            <button className={i === active ? "active" : ""} onClick={() => onSelect(i)}>
              <span className="minimap-num">{s.number}.</span>
              <span className="minimap-place">
                <span className="minimap-org">{s.entry.org}</span>
                <span className="minimap-loc">{s.entry.location.label}</span>
              </span>
              <span className="minimap-years">{formatRange(s.entry, true)}</span>
            </button>
          </li>
        ))}
      </ol>
    </nav>
  );
}
