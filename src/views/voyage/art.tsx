import type { Upgrades, Vignette } from "./voyage";

/**
 * The voyage's drawings: Robot Bobby (the host), the visitor's little astronaut and the ship.
 * Plain SVG so they scale cleanly and need no image files.
 */

const METAL = "#d7dee8";
const METAL_DARK = "#97a3b4";
const VISOR = "#0b1424";
const GLOW = "#4ff0ff";

/** Robot Bobby's head on its own, for the ship's window and the chat avatar. */
export function RobotHead({ size = 64, talking = false }: { size?: number; talking?: boolean }) {
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" aria-hidden className={talking ? "robot-talking" : undefined}>
      <line x1="50" y1="14" x2="50" y2="2" stroke={METAL_DARK} strokeWidth="3" />
      <circle cx="50" cy="4" r="4" fill="#ff4fd8" className="robot-antenna" />
      <rect x="14" y="14" width="72" height="66" rx="22" fill={METAL} stroke={METAL_DARK} strokeWidth="3" />
      <rect x="8" y="38" width="8" height="20" rx="3" fill={METAL_DARK} />
      <rect x="84" y="38" width="8" height="20" rx="3" fill={METAL_DARK} />
      <rect x="23" y="28" width="54" height="38" rx="14" fill={VISOR} />
      <ellipse cx="38" cy="44" rx="6" ry="7" fill={GLOW} className="robot-eye" />
      <ellipse cx="62" cy="44" rx="6" ry="7" fill={GLOW} className="robot-eye" />
      <path className="robot-mouth" d="M40 56 Q50 63 60 56" stroke={GLOW} strokeWidth="3" fill="none" strokeLinecap="round" />
    </svg>
  );
}

/** The prop and arms for each pose. Drawn on a 160×160 canvas with the robot standing at x 50–110. */
function Pose({ pose, strong = false }: { pose: Vignette; strong?: boolean }) {
  const arm = (d: string) => (
    <g>
      <path d={d} stroke={METAL_DARK} strokeWidth={strong ? 11 : 7} fill="none" strokeLinecap="round" />
      {strong && <path d={d} stroke={METAL} strokeWidth="4" fill="none" strokeLinecap="round" opacity="0.7" />}
    </g>
  );
  switch (pose) {
    case "teach":
      return (
        <g>
          <rect x="104" y="30" width="52" height="40" rx="3" fill="#1d3b2f" stroke="#8d6e4a" strokeWidth="3" />
          <text x="130" y="47" textAnchor="middle" fill="#e8f5e9" fontSize="11" fontFamily="Georgia, serif">
            x² + y
          </text>
          <path d="M112 60 h30" stroke="#e8f5e9" strokeWidth="1.5" />
          {arm("M98 92 L118 66")}
          {arm("M62 92 L52 116")}
        </g>
      );
    case "chart":
      return (
        <g>
          <rect x="102" y="36" width="54" height="44" rx="4" fill="#0f1d33" stroke={GLOW} strokeWidth="2" />
          {[14, 22, 30, 40].map((h, i) => (
            <rect key={i} x={110 + i * 11} y={74 - h} width="7" height={h} fill={i === 3 ? "#ff4fd8" : GLOW} rx="1" />
          ))}
          <path d="M110 52 L121 46 L132 40 L146 30" stroke="#ffd166" strokeWidth="2" fill="none" />
          {arm("M98 92 L112 70")}
          {arm("M62 92 L52 116")}
        </g>
      );
    case "build":
      return (
        <g>
          {/* hard hat */}
          <path d="M54 30 Q80 6 106 30 Z" fill="#ffd166" />
          <rect x="50" y="28" width="60" height="6" rx="3" fill="#f4a72c" />
          {/* shovel */}
          <path d="M120 60 L138 134" stroke="#8d6e4a" strokeWidth="4" />
          <path d="M132 128 l14 -3 l3 16 q-8 6 -15 0 Z" fill="#97a3b4" />
          {/* little sapling of grass */}
          <path d="M20 140 q4 -14 2 -20 M26 140 q2 -10 8 -16 M14 140 q-2 -8 -6 -12" stroke="#5ccf7a" strokeWidth="3" fill="none" strokeLinecap="round" />
          {arm("M98 92 L122 72")}
          {arm("M62 92 L46 112")}
        </g>
      );
    case "code":
      return (
        <g>
          <path d="M100 108 h56 l-8 -36 h-40 Z" fill="#26324a" stroke={GLOW} strokeWidth="2" />
          <text x="128" y="96" textAnchor="middle" fill={GLOW} fontSize="14" fontFamily="ui-monospace, Menlo, monospace">
            {"</>"}
          </text>
          <rect x="94" y="108" width="68" height="5" rx="2" fill={METAL_DARK} />
          {arm("M98 92 L110 106")}
          {arm("M62 92 L56 116")}
        </g>
      );
    case "present":
      return (
        <g>
          <rect x="104" y="20" width="54" height="34" rx="3" fill="#f4f0e6" stroke="#97a3b4" strokeWidth="2" />
          <circle cx="120" cy="37" r="9" fill="none" stroke="#5b9dff" strokeWidth="5" strokeDasharray="34 60" />
          <path d="M134 32 h16 M134 40 h12" stroke="#97a3b4" strokeWidth="3" />
          <line x1="131" y1="54" x2="131" y2="70" stroke="#97a3b4" strokeWidth="3" />
          {arm("M98 92 L116 60")}
          {arm("M62 92 L52 116")}
        </g>
      );
    case "study":
      return (
        <g>
          {/* mortarboard */}
          <path d="M44 22 L80 10 L116 22 L80 34 Z" fill="#1f2937" />
          <path d="M106 25 v14" stroke="#ffd166" strokeWidth="2" />
          <circle cx="106" cy="40" r="3" fill="#ffd166" />
          {/* open book */}
          <path d="M84 104 q14 -8 28 0 v18 q-14 -8 -28 0 Z M112 104 q14 -8 28 0 v18 q-14 -8 -28 0 Z" fill="#f4f0e6" stroke="#8d6e4a" strokeWidth="2" />
          {arm("M98 92 L104 108")}
          {arm("M62 92 L76 108")}
        </g>
      );
    case "play":
      return (
        <g>
          <circle cx="132" cy="134" r="12" fill="#fff" stroke="#1f2937" strokeWidth="2" />
          <path d="M132 126 l6 5 -2 7 h-8 l-2 -7 Z" fill="#1f2937" />
          <path d="M8 140 L30 108 L44 124 L60 100 L84 140 Z" fill="#3c5a78" opacity="0.6" />
          {arm("M98 92 L116 80")}
          {arm("M62 92 L44 80")}
        </g>
      );
    default:
      return (
        <g>
          {arm("M98 92 L116 66")}
          <circle cx="118" cy="62" r="6" fill={METAL} stroke={METAL_DARK} strokeWidth="2" className="robot-wave-hand" />
          {arm("M62 92 L52 116")}
        </g>
      );
  }
}

/** A small tool for the belt, centred on (x, y), one per kind of work. */
function BeltTool({ kind, x, y }: { kind: Vignette; x: number; y: number }) {
  const t = `translate(${x} ${y})`;
  switch (kind) {
    case "study":
      return <rect transform={t} x="-4" y="0" width="8" height="10" rx="1" fill="#7c3aed" stroke="#f4f0e6" strokeWidth="1" />;
    case "play":
      return <circle transform={t} cx="0" cy="5" r="4.5" fill="#fff" stroke="#1f2937" strokeWidth="1.2" />;
    case "build":
      return <path transform={t} d="M-1 0 h2 v8 h2 v3 h-6 v-3 h2 Z" fill="#ffd166" stroke="#8d6e4a" strokeWidth="0.8" />;
    case "code":
      return <rect transform={t} x="-5" y="1" width="10" height="7" rx="1" fill="#26324a" stroke={GLOW} strokeWidth="1" />;
    case "teach":
      return <rect transform={`${t} rotate(20)`} x="-1.5" y="0" width="3" height="11" rx="1" fill="#f4f0e6" />;
    case "chart":
      return (
        <g transform={t}>
          <rect x="-5" y="0" width="10" height="10" rx="1" fill="#0f1d33" stroke={GLOW} strokeWidth="0.8" />
          <path d="M-3 8 v-3 M0 8 v-5 M3 8 v-7" stroke="#ff4fd8" strokeWidth="1.6" />
        </g>
      );
    case "present":
      return (
        <g transform={t}>
          <circle cx="0" cy="3" r="3" fill="#97a3b4" />
          <rect x="-1" y="5" width="2" height="6" fill="#5c6880" />
        </g>
      );
    default:
      return null;
  }
}

/**
 * Robot Bobby, full body, in a pose. With `upgrades` he grows with every stop: a tool belt with a
 * tool for each kind of work, then plating and bigger arms, then sleeker kit (visor, jetpack, chrome).
 */
export function RobotBobby({
  pose = "wave",
  size = 160,
  className,
  upgrades,
}: {
  pose?: Vignette;
  size?: number;
  className?: string;
  upgrades?: Upgrades;
}) {
  const level = upgrades?.level ?? 0;
  const tools = upgrades?.tools ?? [];
  const chrome = level >= 7;
  const body = chrome ? "url(#robot-chrome)" : METAL;
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 160 160"
      aria-hidden
      className={`robot robot-${pose} robot-level-${level} ${className ?? ""}`}
      overflow="visible"
    >
      <defs>
        <linearGradient id="robot-chrome" x1="0" x2="1" y1="0" y2="1">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="0.45" stopColor="#c7d6ea" />
          <stop offset="0.55" stopColor="#8fa6c4" />
          <stop offset="1" stopColor="#e6eef8" />
        </linearGradient>
        <radialGradient id="robot-aura" cx="0.5" cy="0.55" r="0.5">
          <stop offset="0.55" stopColor={GLOW} stopOpacity="0" />
          <stop offset="0.8" stopColor={GLOW} stopOpacity="0.28" />
          <stop offset="1" stopColor="#ff4fd8" stopOpacity="0" />
        </radialGradient>
      </defs>
      {level >= 9 && <ellipse cx="80" cy="86" rx="78" ry="78" fill="url(#robot-aura)" className="robot-aura" />}
      <ellipse cx="80" cy="150" rx="36" ry="5" fill="rgba(0,0,0,0.25)" />
      {/* jetpack, behind the body */}
      {level >= 5 && (
        <g>
          <rect x="44" y="80" width="14" height="34" rx="5" fill="#5c6880" stroke="#3b4556" strokeWidth="2" />
          <rect x="102" y="80" width="14" height="34" rx="5" fill="#5c6880" stroke="#3b4556" strokeWidth="2" />
          <path d="M47 114 q4 12 8 0 M105 114 q4 12 8 0" fill="#ff9f43" className="robot-jet" />
        </g>
      )}
      {/* legs */}
      <rect x="64" y="120" width="10" height="24" rx="4" fill={METAL_DARK} />
      <rect x="86" y="120" width="10" height="24" rx="4" fill={METAL_DARK} />
      <rect x="58" y="140" width="20" height="8" rx="4" fill={body} />
      <rect x="82" y="140" width="20" height="8" rx="4" fill={body} />
      {/* body */}
      <rect x="58" y="78" width="44" height="46" rx="12" fill={body} stroke={METAL_DARK} strokeWidth="3" />
      {chrome && <path d="M74 80 v42 M86 80 v42" stroke="#ff4fd8" strokeWidth="2" opacity="0.7" />}
      {level >= 6 ? (
        <g>
          <rect x="66" y="88" width="28" height="18" rx="4" fill={VISOR} stroke={GLOW} strokeWidth="1.5" />
          <path d="M69 102 l5 -5 4 3 5 -7 5 4 3 -3" stroke={GLOW} strokeWidth="1.6" fill="none" className="robot-screen" />
        </g>
      ) : (
        <g>
          <circle cx="80" cy="100" r="9" fill={VISOR} />
          <text x="80" y="105" textAnchor="middle" fontSize="12" fontWeight="800" fill={GLOW} fontFamily="ui-monospace, Menlo, monospace">
            B
          </text>
        </g>
      )}
      {/* shoulder plating */}
      {level >= 2 && (
        <g fill={chrome ? "url(#robot-chrome)" : "#b9c6d8"} stroke={METAL_DARK} strokeWidth="2">
          <path d="M50 92 q0 -16 16 -16 h4 v14 Z" />
          <path d="M110 92 q0 -16 -16 -16 h-4 v14 Z" />
        </g>
      )}
      {/* tool belt */}
      {level >= 1 && (
        <g>
          <rect x="56" y="110" width="48" height="7" rx="2" fill="#7a5230" stroke="#4e321a" strokeWidth="1" />
          <rect x="76" y="109" width="8" height="9" rx="1.5" fill="#ffd166" />
          {tools.slice(0, 6).map((tool, i) => (
            <BeltTool key={tool} kind={tool} x={i < 3 ? 62 + i * 6 : 88 + (i - 3) * 6} y={117} />
          ))}
        </g>
      )}
      <Pose pose={pose} strong={level >= 3} />
      {/* head */}
      <g transform="translate(52 22) scale(0.56)">
        <line x1="50" y1="14" x2="50" y2="2" stroke={level >= 8 ? "#f4c542" : METAL_DARK} strokeWidth={level >= 8 ? 6 : 4} />
        <circle cx="50" cy="4" r={level >= 8 ? 8 : 5} fill={level >= 8 ? "#ffd166" : "#ff4fd8"} className="robot-antenna" />
        <rect x="14" y="14" width="72" height="66" rx="22" fill={body} stroke={METAL_DARK} strokeWidth="4" />
        <rect x="23" y="28" width="54" height="38" rx="14" fill={VISOR} />
        {level >= 4 ? (
          <rect x="27" y="37" width="46" height="13" rx="6" fill={GLOW} opacity="0.9" className="robot-visor" />
        ) : (
          <g>
            <ellipse cx="38" cy="44" rx="6" ry="7" fill={GLOW} className="robot-eye" />
            <ellipse cx="62" cy="44" rx="6" ry="7" fill={GLOW} className="robot-eye" />
          </g>
        )}
        <path d="M40 56 Q50 63 60 56" stroke={GLOW} strokeWidth="4" fill="none" strokeLinecap="round" />
      </g>
      {pose === "build" && (
        <g>
          <path d="M54 30 Q80 6 106 30 Z" fill="#ffd166" />
          <rect x="50" y="28" width="60" height="6" rx="3" fill="#f4a72c" />
        </g>
      )}
      {pose === "study" && (
        <g>
          <path d="M44 22 L80 10 L116 22 L80 34 Z" fill="#1f2937" />
          <path d="M106 25 v14" stroke="#ffd166" strokeWidth="2" />
          <circle cx="106" cy="40" r="3" fill="#ffd166" />
        </g>
      )}
    </svg>
  );
}

/** The visitor: a little astronaut. Legs swing while walking. */
export function Astronaut({ walking, facing, size = 64 }: { walking: boolean; facing: 1 | -1; size?: number }) {
  return (
    <svg
      width={size}
      height={size * 1.25}
      viewBox="0 0 64 80"
      aria-hidden
      className={`astronaut ${walking ? "walking" : ""}`}
      style={{ transform: `scaleX(${facing})` }}
    >
      <ellipse cx="32" cy="77" rx="16" ry="3" fill="rgba(0,0,0,0.3)" />
      <rect x="10" y="30" width="12" height="26" rx="5" fill="#b8c2d0" />
      <g className="astronaut-leg astronaut-leg-back">
        <rect x="23" y="54" width="9" height="20" rx="4" fill="#e9eef5" stroke="#9aa6b6" strokeWidth="1.5" />
      </g>
      <g className="astronaut-leg astronaut-leg-front">
        <rect x="33" y="54" width="9" height="20" rx="4" fill="#f5f8fc" stroke="#9aa6b6" strokeWidth="1.5" />
      </g>
      <rect x="18" y="30" width="30" height="28" rx="10" fill="#f5f8fc" stroke="#9aa6b6" strokeWidth="1.5" />
      <rect x="26" y="38" width="12" height="8" rx="2" fill="#5b9dff" />
      <circle cx="29" cy="42" r="1.5" fill="#ff4fd8" />
      <g className="astronaut-arm">
        <rect x="40" y="33" width="8" height="18" rx="4" fill="#f5f8fc" stroke="#9aa6b6" strokeWidth="1.5" />
      </g>
      <circle cx="34" cy="18" r="16" fill="#f5f8fc" stroke="#9aa6b6" strokeWidth="1.5" />
      <path d="M26 12 h18 a6 6 0 0 1 6 6 v2 a6 6 0 0 1 -6 6 h-14 a6 6 0 0 1 -6 -6 v-6 a2 2 0 0 1 2 -2 Z" fill="#14233b" />
      <path d="M32 15 q6 -3 12 0" stroke="#8ff6ff" strokeWidth="2" fill="none" opacity="0.8" />
    </svg>
  );
}

/** The ship, side view, nose to the right. Robot Bobby looks out of the round window. */
export function Spaceship({ flame = false, crashed = false, withPilot = true }: { flame?: boolean; crashed?: boolean; withPilot?: boolean }) {
  return (
    <svg viewBox="0 0 360 190" className={`ship ${crashed ? "ship-crashed" : ""}`} aria-hidden>
      <defs>
        <linearGradient id="ship-hull" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#f4f7fb" />
          <stop offset="0.55" stopColor="#c9d3e0" />
          <stop offset="1" stopColor="#8794a8" />
        </linearGradient>
        <radialGradient id="ship-flame" cx="1" cy="0.5" r="1">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="0.3" stopColor="#8ff6ff" />
          <stop offset="0.7" stopColor="#4a5bff" stopOpacity="0.7" />
          <stop offset="1" stopColor="#4a5bff" stopOpacity="0" />
        </radialGradient>
      </defs>
      {flame && <ellipse className="ship-flame" cx="40" cy="98" rx="46" ry="20" fill="url(#ship-flame)" />}
      {/* fins */}
      <path d="M92 70 L60 18 L118 60 Z" fill="#ff4fd8" />
      <path d="M92 126 L60 178 L118 136 Z" fill="#ff4fd8" />
      {/* hull */}
      <path d="M70 64 Q80 50 140 48 L250 50 Q330 60 348 98 Q330 136 250 146 L140 148 Q80 146 70 132 Z" fill="url(#ship-hull)" stroke="#6b7890" strokeWidth="2" />
      <path d="M150 50 L150 146" stroke="#6b7890" strokeWidth="1.5" opacity="0.6" />
      <path d="M70 98 H330" stroke={GLOW} strokeWidth="3" opacity="0.8" />
      {/* engine */}
      <rect x="56" y="74" width="20" height="48" rx="6" fill="#5c6880" />
      {/* hatch */}
      <rect className="ship-hatch" x="162" y="80" width="34" height="58" rx="10" fill="#aab6c7" stroke="#6b7890" strokeWidth="2" />
      <circle cx="190" cy="110" r="3" fill={GLOW} />
      {/* window */}
      <circle cx="262" cy="86" r="30" fill="#0f1d33" stroke="#6b7890" strokeWidth="4" />
      {withPilot && (
        <g transform="translate(236 60) scale(0.52)" className="ship-pilot">
          <line x1="50" y1="14" x2="50" y2="2" stroke={METAL_DARK} strokeWidth="4" />
          <circle cx="50" cy="4" r="5" fill="#ff4fd8" className="robot-antenna" />
          <rect x="14" y="14" width="72" height="66" rx="22" fill={METAL} stroke={METAL_DARK} strokeWidth="4" />
          <rect x="23" y="28" width="54" height="38" rx="14" fill={VISOR} />
          <ellipse cx="38" cy="44" rx="6" ry="7" fill={GLOW} className="robot-eye" />
          <ellipse cx="62" cy="44" rx="6" ry="7" fill={GLOW} className="robot-eye" />
          <path d="M40 56 Q50 63 60 56" stroke={GLOW} strokeWidth="4" fill="none" strokeLinecap="round" />
        </g>
      )}
      <circle cx="262" cy="86" r="30" fill="rgba(143,246,255,0.12)" />
      <path d="M244 70 q10 -10 22 -10" stroke="#ffffff" strokeWidth="3" opacity="0.5" fill="none" strokeLinecap="round" />
      {crashed && (
        <g className="ship-smoke">
          <circle cx="330" cy="70" r="14" fill="#9aa3ad" opacity="0.6" />
          <circle cx="342" cy="48" r="18" fill="#b7bec6" opacity="0.5" />
          <circle cx="330" cy="22" r="22" fill="#cfd5db" opacity="0.4" />
        </g>
      )}
    </svg>
  );
}
