import { Monster, type Character } from "../../world/characters";

/**
 * The little monsters that walk the journey. Each is a World-view monster plus some gear.
 * To add one: add an entry here and draw its gear in <Gear>.
 */
export type GuideId = "runner" | "hiker" | "soccer";
export type Guide = { id: GuideId; name: string; blurb: string; hobby: string; character: Character };

export const GUIDES: Guide[] = [
  {
    id: "runner",
    name: "Runner",
    blurb: "Quick on its feet",
    hobby: "running",
    character: { id: "runner", name: "Runner", blurb: "", body: "#fb923c", belly: "#fed7aa", eyes: 2, top: "spikes" },
  },
  {
    id: "hiker",
    name: "Hiker",
    blurb: "Takes the scenic route",
    hobby: "hiking",
    character: { id: "hiker", name: "Hiker", blurb: "", body: "#4ade80", belly: "#bbf7d0", eyes: 2, top: "horns" },
  },
  {
    id: "soccer",
    name: "Soccer player",
    blurb: "Dribbles the whole way",
    hobby: "playing soccer",
    character: { id: "soccer", name: "Soccer player", blurb: "", body: "#60a5fa", belly: "#dbeafe", eyes: 1, top: "antenna" },
  },
];

const GUIDE_KEY = "book.guide";
export function savedGuide(): GuideId | null {
  const id = localStorage.getItem(GUIDE_KEY);
  return GUIDES.some((g) => g.id === id) ? (id as GuideId) : null;
}
export function saveGuide(id: GuideId) {
  localStorage.setItem(GUIDE_KEY, id);
}
export const guideById = (id: GuideId) => GUIDES.find((g) => g.id === id) ?? GUIDES[0];

function Gear({ id }: { id: GuideId }) {
  if (id === "runner")
    return (
      <g>
        {/* sweatband with tails */}
        <path d="M24 37 Q50 27 76 37 L76 43 Q50 33 24 43 Z" fill="#ef4444" />
        <path d="M76 39 L88 34 L86 41 Z M76 41 L87 46 L84 40 Z" fill="#ef4444" />
        {/* sneakers */}
        <path d="M27 88 Q38 84 47 89 L47 96 L27 96 Z" fill="#fff" stroke="#ef4444" strokeWidth="2" />
        <path d="M53 89 Q62 84 73 88 L73 96 L53 96 Z" fill="#fff" stroke="#ef4444" strokeWidth="2" />
        {/* race number */}
        <rect x="40" y="69" width="20" height="14" rx="2" fill="#fff" stroke="#9a3412" strokeWidth="1" />
        <text x="50" y="80" textAnchor="middle" fontSize="10" fontWeight="700" fill="#9a3412" fontFamily="sans-serif">
          26
        </text>
      </g>
    );
  if (id === "hiker")
    return (
      <g>
        {/* walking stick */}
        <path d="M86 52 L92 98" stroke="#92400e" strokeWidth="3.5" strokeLinecap="round" />
        {/* backpack straps */}
        <path d="M33 42 Q36 62 34 80 M67 42 Q64 62 66 80" stroke="#b45309" strokeWidth="4" fill="none" strokeLinecap="round" />
        {/* brimmed hat */}
        <ellipse cx="50" cy="31" rx="36" ry="6" fill="#a16207" />
        <path d="M32 31 Q33 14 50 14 Q67 14 68 31 Z" fill="#ca8a04" />
        <rect x="32" y="25" width="36" height="5" fill="#713f12" />
        {/* boots */}
        <path d="M29 89 h18 v7 h-18 Z M53 89 h18 v7 h-18 Z" fill="#78350f" />
      </g>
    );
  return (
    <g>
      {/* jersey stripe and number */}
      <path d="M30 70 Q50 64 70 70 L70 76 Q50 70 30 76 Z" fill="#1d4ed8" />
      <text x="50" y="88" textAnchor="middle" fontSize="11" fontWeight="800" fill="#1d4ed8" fontFamily="sans-serif">
        10
      </text>
      {/* ball */}
      <g transform="translate(84 90)">
        <circle r="8" fill="#fff" stroke="#111827" strokeWidth="1.4" />
        <path d="M0 -3.2 L3 -1 L1.9 2.6 L-1.9 2.6 L-3 -1 Z" fill="#111827" />
        <path d="M0 -3.2 L0 -8 M3 -1 L7.6 -2.4 M1.9 2.6 L4.6 6.4 M-1.9 2.6 L-4.6 6.4 M-3 -1 L-7.6 -2.4" stroke="#111827" strokeWidth="1" />
      </g>
    </g>
  );
}

/** A guide drawn in a 100 × 100 box. Use `asGroup` to draw it inside another SVG. */
export function GuideMonster({ guide, size = 96, asGroup = false }: { guide: Guide; size?: number; asGroup?: boolean }) {
  const inner = (
    <>
      <svg x="0" y="0" width="100" height="100" viewBox="0 0 100 100" overflow="visible">
        <Monster character={guide.character} size={100} />
      </svg>
      <Gear id={guide.id} />
    </>
  );
  if (asGroup) return <g className={`guide guide-${guide.id}`}>{inner}</g>;
  return (
    <svg className={`guide guide-${guide.id}`} width={size} height={size} viewBox="0 0 100 100" overflow="visible" aria-hidden>
      {inner}
    </svg>
  );
}
