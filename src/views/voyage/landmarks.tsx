import type { ReactNode } from "react";
import type { LandmarkKind } from "./voyage";

/**
 * One drawn landmark per stop, on a 400×300 canvas standing on the ground line (y = 300).
 * Generic shapes ("dome", "gothic-tower"…) so other profiles can reuse them with their own label.
 */

const STONE = "#d9cfb8";
const STONE_DARK = "#b3a687";
const BRICK = "#a5523a";
const BRICK_DARK = "#7e3b28";
const WINDOW = "#2a3550";
const LIT = "#ffd98a";

function windows(x: number, y: number, cols: number, rows: number, w: number, h: number, gapX: number, gapY: number, lit = false) {
  const out: ReactNode[] = [];
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++)
      out.push(
        <rect
          key={`${r}-${c}`}
          x={x + c * (w + gapX)}
          y={y + r * (h + gapY)}
          width={w}
          height={h}
          rx={w / 2}
          fill={lit && (r + c) % 3 === 0 ? LIT : WINDOW}
        />,
      );
  return out;
}

const DRAWINGS: Record<LandmarkKind, () => ReactNode> = {
  // A long stone college hall with two towers (think Fenwick Hall at Holy Cross).
  "twin-towers": () => (
    <g>
      <rect x="40" y="170" width="320" height="130" fill={STONE} />
      <path d="M40 170 L200 130 L360 170 Z" fill="#5d6b5f" />
      {[70, 290].map((x) => (
        <g key={x}>
          <rect x={x} y="80" width="44" height="220" fill={STONE} stroke={STONE_DARK} strokeWidth="2" />
          <path d={`M${x - 4} 80 L${x + 22} 36 L${x + 48} 80 Z`} fill="#5d6b5f" />
          <rect x={x + 14} y="100" width="16" height="30" rx="8" fill={WINDOW} />
          <path d={`M${x} 80 h44`} stroke={STONE_DARK} strokeWidth="6" strokeDasharray="6 4" />
        </g>
      ))}
      {windows(126, 190, 6, 2, 14, 28, 14, 20)}
      <rect x="188" y="252" width="24" height="48" rx="12" fill="#3b2a1a" />
    </g>
  ),
  // A single tall gothic tower (think Harkness Tower at Yale).
  "gothic-tower": () => (
    <g>
      <rect x="110" y="230" width="180" height="70" fill={STONE} />
      {windows(126, 246, 6, 1, 12, 26, 16, 0)}
      <rect x="160" y="70" width="80" height="230" fill={STONE} stroke={STONE_DARK} strokeWidth="2" />
      <rect x="170" y="40" width="60" height="40" fill={STONE} stroke={STONE_DARK} strokeWidth="2" />
      {[166, 186, 206, 226].map((x) => (
        <path key={x} d={`M${x} 40 L${x + 4} 14 L${x + 8} 40 Z`} fill={STONE_DARK} />
      ))}
      <circle cx="200" cy="110" r="16" fill="#f4f0e6" stroke={STONE_DARK} strokeWidth="3" />
      <path d="M200 110 v-10 M200 110 h7" stroke="#2a3550" strokeWidth="2" />
      {windows(180, 150, 2, 3, 14, 30, 12, 18)}
      <rect x="188" y="262" width="24" height="38" rx="12" fill="#3b2a1a" />
    </g>
  ),
  // A big cathedral with a green copper dome (think Galway Cathedral).
  dome: () => (
    <g>
      <rect x="60" y="180" width="280" height="120" fill={STONE} />
      <path d="M60 180 L200 150 L340 180 Z" fill={STONE_DARK} />
      <rect x="160" y="110" width="80" height="70" fill={STONE} stroke={STONE_DARK} strokeWidth="2" />
      <path d="M150 112 Q200 20 250 112 Z" fill="#5fa38c" stroke="#3f7f6a" strokeWidth="3" />
      <rect x="196" y="40" width="8" height="24" fill="#3f7f6a" />
      <path d="M194 44 h12 M200 34 v12" stroke="#d7b45a" strokeWidth="3" />
      <circle cx="200" cy="216" r="22" fill={WINDOW} stroke={STONE_DARK} strokeWidth="4" />
      <path d="M200 194 v44 M178 216 h44" stroke={STONE_DARK} strokeWidth="2" />
      {windows(82, 210, 3, 1, 12, 40, 14, 0)}
      {windows(272, 210, 3, 1, 12, 40, 14, 0)}
      <rect x="186" y="256" width="28" height="44" rx="14" fill="#3b2a1a" />
    </g>
  ),
  // A gold-domed state capitol (think the Connecticut State Capitol).
  capitol: () => (
    <g>
      <rect x="50" y="190" width="300" height="110" fill="#e8e1d0" />
      {windows(70, 206, 9, 2, 14, 26, 18, 16)}
      <rect x="160" y="130" width="80" height="60" fill="#e8e1d0" stroke={STONE_DARK} strokeWidth="2" />
      {windows(172, 142, 4, 1, 10, 30, 8, 0)}
      <rect x="170" y="104" width="60" height="26" fill="#e8e1d0" stroke={STONE_DARK} strokeWidth="2" />
      <path d="M166 106 Q200 30 234 106 Z" fill="#e9b949" stroke="#b78a22" strokeWidth="3" />
      <path d="M184 92 Q200 56 216 92" stroke="#b78a22" strokeWidth="2" fill="none" />
      <rect x="196" y="40" width="8" height="20" fill="#e9b949" />
      <circle cx="200" cy="38" r="5" fill="#e9b949" />
      <path d="M60 190 L80 170 L320 170 L340 190 Z" fill={STONE_DARK} />
    </g>
  ),
  // A white cathedral with three spires (think St. Louis Cathedral, New Orleans).
  spires: () => (
    <g>
      <rect x="80" y="160" width="240" height="140" fill="#f4f0e8" stroke="#c9c1b0" strokeWidth="2" />
      {[
        [96, 70, 40],
        [180, 40, 40],
        [264, 70, 40],
      ].map(([x, top, w]) => (
        <g key={x}>
          <rect x={x} y={top + 50} width={w} height={300 - top - 50} fill="#f4f0e8" stroke="#c9c1b0" strokeWidth="2" />
          <path d={`M${x - 2} ${top + 52} L${x + w / 2} ${top} L${x + w + 2} ${top + 52} Z`} fill="#3c4150" />
          <path d={`M${x + w / 2} ${top} v-12 M${x + w / 2 - 5} ${top - 7} h10`} stroke="#3c4150" strokeWidth="2.5" />
          <rect x={x + w / 2 - 6} y={top + 70} width="12" height="24" rx="6" fill={WINDOW} />
        </g>
      ))}
      <circle cx="200" cy="150" r="10" fill="#f4f0e8" stroke="#3c4150" strokeWidth="2" />
      <rect x="186" y="250" width="28" height="50" rx="14" fill="#3b2a1a" />
      {windows(140, 200, 2, 1, 14, 34, 16, 0)}
      {windows(232, 200, 2, 1, 14, 34, 16, 0)}
    </g>
  ),
  // A small brick hall with a steeple (think Boston's Old State House).
  "meeting-house": () => (
    <g>
      <rect x="40" y="120" width="40" height="180" fill="#6f8aa6" opacity="0.6" />
      <rect x="320" y="90" width="50" height="210" fill="#6f8aa6" opacity="0.6" />
      <rect x="110" y="170" width="180" height="130" fill={BRICK} stroke={BRICK_DARK} strokeWidth="2" />
      <path d="M104 172 L200 126 L296 172 Z" fill={BRICK_DARK} />
      <rect x="176" y="80" width="48" height="56" fill="#f4f0e6" stroke="#c9c1b0" strokeWidth="2" />
      <rect x="184" y="52" width="32" height="30" fill="#f4f0e6" stroke="#c9c1b0" strokeWidth="2" />
      <path d="M182 54 L200 22 L218 54 Z" fill="#3c4150" />
      <circle cx="200" cy="104" r="10" fill="#ffd98a" stroke="#c9a24a" strokeWidth="2" />
      {windows(126, 190, 5, 2, 14, 26, 18, 18)}
      <path d="M140 300 v-26 h-14 M260 300 v-26 h14" stroke="#e9b949" strokeWidth="5" />
      <circle cx="126" cy="168" r="8" fill="#e9b949" />
      <circle cx="274" cy="168" r="8" fill="#e9b949" />
    </g>
  ),
  // A sports field with goals, a track and green hills (think the five-sport complex in Mubende).
  field: () => (
    <g>
      <path d="M0 210 Q70 150 140 200 Q220 130 300 190 Q360 160 400 200 V300 H0 Z" fill="#5c8f4e" />
      <path d="M0 240 Q100 200 200 236 Q300 210 400 240 V300 H0 Z" fill="#6aa35a" />
      <path d="M40 300 L90 250 H310 L360 300 Z" fill="#7fc067" stroke="#f4f0e6" strokeWidth="2.5" />
      <path d="M200 250 V300 M150 300 Q200 268 250 300" stroke="#f4f0e6" strokeWidth="2" fill="none" />
      <path d="M80 270 v-26 h26 v26 M294 270 v-26 h26 v26" stroke="#f4f0e6" strokeWidth="3" fill="none" />
      <path d="M150 250 v-36 M150 214 q14 6 0 14" stroke="#c9a24a" strokeWidth="3" fill="none" />
      <circle cx="250" cy="258" r="6" fill="#fff" stroke="#1f2937" strokeWidth="1.5" />
      <path d="M330 220 q6 -20 0 -40 M330 196 q-14 -6 -20 4 M330 190 q14 -8 22 2" stroke="#3f6b35" strokeWidth="4" fill="none" />
    </g>
  ),
  // A green streetcar (think New Orleans' St. Charles line).
  streetcar: () => (
    <g>
      <path d="M0 290 H400" stroke="#6b5a4a" strokeWidth="6" />
      <path d="M0 120 H400" stroke="#3c4150" strokeWidth="2" />
      <line x1="200" y1="120" x2="220" y2="166" stroke="#3c4150" strokeWidth="3" />
      <rect x="70" y="166" width="260" height="108" rx="14" fill="#2f7a45" stroke="#1f5530" strokeWidth="3" />
      <rect x="70" y="232" width="260" height="10" fill="#c43c2c" />
      {windows(88, 182, 7, 1, 24, 36, 10, 0, true)}
      <rect x="70" y="156" width="260" height="14" rx="6" fill="#1f5530" />
      <circle cx="120" cy="282" r="10" fill="#2a2a2a" />
      <circle cx="280" cy="282" r="10" fill="#2a2a2a" />
      <text x="200" y="262" textAnchor="middle" fill="#f4e7b5" fontSize="12" fontFamily="Georgia, serif">
        ST. CHARLES
      </text>
    </g>
  ),
  // A power substation with transmission towers.
  substation: () => (
    <g>
      {[60, 320].map((x) => (
        <g key={x} stroke="#9aa6b6" strokeWidth="3" fill="none">
          <path d={`M${x} 300 L${x + 20} 80 L${x + 40} 300 M${x + 6} 230 H${x + 34} M${x + 11} 170 H${x + 29} M${x + 2} 120 H${x + 38}`} />
          <path d={`M${x + 6} 230 L${x + 29} 170 M${x + 34} 230 L${x + 11} 170`} />
        </g>
      ))}
      <path d="M62 120 Q200 170 358 120 M62 120 Q130 90 200 96" stroke="#3c4150" strokeWidth="1.5" fill="none" />
      <rect x="130" y="210" width="140" height="90" fill="#5c6880" stroke="#3c4150" strokeWidth="2" />
      {[150, 190, 230].map((x) => (
        <g key={x}>
          <rect x={x} y="180" width="20" height="30" fill="#9aa6b6" />
          {[0, 8, 16].map((d) => (
            <rect key={d} x={x - 2} y={184 + d} width="24" height="4" fill="#7c8799" />
          ))}
        </g>
      ))}
      <path d="M190 236 l12 -18 l-4 14 h12 l-14 22 l4 -16 Z" fill="#ffd166" className="landmark-spark" />
    </g>
  ),
  // A generic city skyline.
  skyline: () => (
    <g>
      {[
        [40, 170, 50],
        [96, 120, 40],
        [142, 200, 44],
        [192, 80, 50],
        [248, 150, 44],
        [298, 110, 56],
      ].map(([x, top, w]) => (
        <g key={x}>
          <rect x={x} y={top} width={w} height={300 - top} fill="#4a5873" stroke="#2f3a50" strokeWidth="2" />
          {windows(x + 8, top + 12, Math.floor((w - 8) / 14), Math.floor((300 - top - 20) / 24), 8, 12, 6, 12, true)}
        </g>
      ))}
    </g>
  ),
};

export function LandmarkArt({ kind, label }: { kind: LandmarkKind; label: string }) {
  return (
    <figure className="landmark">
      <svg viewBox="0 0 400 300" aria-hidden>
        {DRAWINGS[kind]()}
      </svg>
      <figcaption>{label}</figcaption>
    </figure>
  );
}
