/**
 * Original monster characters the visitor can fly around as.
 * To add one, add an entry: a name, colors, and which features it has.
 */
export type Character = {
  id: string;
  name: string;
  blurb: string;
  body: string;
  belly: string;
  eyes: 1 | 2 | 3;
  top: "antenna" | "horns" | "leaf" | "spikes";
};

export const CHARACTERS: Character[] = [
  { id: "blip", name: "Blip", blurb: "Curious and a little nosy", body: "#2dd4bf", belly: "#99f6e4", eyes: 1, top: "antenna" },
  { id: "grum", name: "Grum", blurb: "Grumpy, secretly sweet", body: "#a78bfa", belly: "#ddd6fe", eyes: 2, top: "horns" },
  { id: "fizz", name: "Fizz", blurb: "Never stops moving", body: "#fb923c", belly: "#fed7aa", eyes: 3, top: "spikes" },
  { id: "moss", name: "Moss", blurb: "Calm, likes long trips", body: "#4ade80", belly: "#bbf7d0", eyes: 2, top: "leaf" },
];

export const DEFAULT_CHARACTER = CHARACTERS[0];

export function findCharacter(id: string | null): Character | undefined {
  return CHARACTERS.find((c) => c.id === id);
}

const EYE_X: Record<Character["eyes"], number[]> = { 1: [50], 2: [38, 62], 3: [32, 50, 68] };

export function Monster({ character, size = 96 }: { character: Character; size?: number }) {
  const { body, belly, eyes, top } = character;
  const eyeR = eyes === 1 ? 11 : eyes === 2 ? 8 : 6.5;
  return (
    <svg className="monster" width={size} height={size} viewBox="0 0 100 100" aria-hidden>
      {top === "antenna" && (
        <g stroke={body} strokeWidth="3" strokeLinecap="round">
          <path d="M50 26 Q52 12 60 8" fill="none" />
          <circle cx="61" cy="8" r="5" fill={belly} stroke="none" />
        </g>
      )}
      {top === "horns" && (
        <g fill={belly}>
          <path d="M28 34 L22 12 L38 28 Z" />
          <path d="M72 34 L78 12 L62 28 Z" />
        </g>
      )}
      {top === "spikes" && (
        <g fill={body}>
          <path d="M30 32 L34 14 L42 28 L50 10 L58 28 L66 14 L70 32 Z" />
        </g>
      )}
      {top === "leaf" && (
        <g>
          <path d="M50 26 Q50 16 50 14" stroke="#166534" strokeWidth="3" />
          <path d="M50 16 Q64 4 72 14 Q60 22 50 16 Z" fill="#86efac" />
        </g>
      )}
      {/* arms */}
      <ellipse cx="17" cy="62" rx="7" ry="11" fill={body} transform="rotate(25 17 62)" />
      <ellipse cx="83" cy="62" rx="7" ry="11" fill={body} transform="rotate(-25 83 62)" />
      {/* feet */}
      <ellipse cx="38" cy="92" rx="9" ry="5" fill={body} />
      <ellipse cx="62" cy="92" rx="9" ry="5" fill={body} />
      {/* body */}
      <path d="M50 24 C76 24 84 46 84 64 C84 84 70 92 50 92 C30 92 16 84 16 64 C16 46 24 24 50 24 Z" fill={body} />
      <ellipse cx="50" cy="72" rx="20" ry="15" fill={belly} opacity="0.85" />
      {EYE_X[eyes].map((x) => (
        <g key={x}>
          <circle cx={x} cy="48" r={eyeR} fill="#fff" />
          <circle cx={x + 1.5} cy="49" r={eyeR * 0.5} fill="#0d1117" />
          <circle cx={x + 3} cy="46.5" r={eyeR * 0.18} fill="#fff" />
        </g>
      ))}
      <path d="M40 63 Q50 71 60 63" stroke="#0d1117" strokeWidth="3" fill="none" strokeLinecap="round" />
      {top === "horns" && <path d="M45 65 L47 69 L49 65" fill="#fff" />}
      <circle cx="28" cy="60" r="4" fill="#f472b6" opacity="0.45" />
      <circle cx="72" cy="60" r="4" fill="#f472b6" opacity="0.45" />
    </svg>
  );
}
