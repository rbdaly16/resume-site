import type { CSSProperties, ReactNode } from "react";

export type ConsoleButton = {
  label: string;
  icon: ReactNode;
  onClick: () => void;
  primary?: boolean;
  pressed?: boolean;
  hidden?: boolean;
};

/**
 * Puts the primary button at the top of the arc (90°) and splits the rest either side of it,
 * left (up to 150°) and right (down to 30°), in their original order.
 */
export function arcLayout<T extends { primary?: boolean }>(buttons: T[]): { button: T; angle: number }[] {
  const rest = buttons.filter((b) => !b.primary);
  const primary = buttons.find((b) => b.primary);
  if (!primary) return rest.map((button, i) => ({ button, angle: rest.length === 1 ? 90 : 150 - (i * 120) / (rest.length - 1) }));
  const left = rest.slice(0, Math.ceil(rest.length / 2));
  const right = rest.slice(left.length);
  // Offsets from the top: one button sits at 45°; several spread from 28° to 60°.
  const offsets = (k: number) => (k === 1 ? [45] : Array.from({ length: k }, (_, j) => 28 + (j * 32) / (k - 1)));
  const lo = offsets(left.length).reverse();
  const ro = offsets(right.length);
  return [
    ...left.map((button, j) => ({ button, angle: 90 + lo[j] })),
    { button: primary, angle: 90 },
    ...right.map((button, j) => ({ button, angle: 90 - ro[j] })),
  ];
}

/**
 * The holographic console: a curved, see-through dashboard along the bottom of the screen.
 * The readout sits in the middle, like a car's instrument cluster; the buttons follow the arc.
 */
export function Console({
  readout,
  buttons,
  className,
}: {
  readout: ReactNode;
  buttons: ConsoleButton[];
  className?: string;
}) {
  return (
    <nav className={`vy-console ${className ?? ""}`} aria-label="Ship console">
      <div className="vy-readout" aria-live="polite">
        {readout}
      </div>
      <div className="vy-console-buttons">
        {arcLayout(buttons.filter((b) => !b.hidden)).map(
          ({ button: b, angle }) => (
            <button
              key={b.label}
              type="button"
              style={{ "--a": `${angle}deg` } as CSSProperties}
              className={`vy-btn ${b.primary ? "primary" : ""}`}
              aria-pressed={b.pressed}
              onClick={b.onClick}
            >
              <span className="vy-btn-icon" aria-hidden>
                {b.icon}
              </span>
              <span className="vy-btn-label">{b.label}</span>
            </button>
          ),
        )}
      </div>
    </nav>
  );
}

const icon = (d: string) => (
  <svg
    width="18"
    height="18"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <path d={d} />
  </svg>
);

export const ICONS = {
  launch: icon(
    "M12 2c3 3 4 7 3 12h-6C8 9 9 5 12 2Z M9 14l-3 4h4 M15 14l3 4h-4 M12 18v4",
  ),
  map: icon("M3 6l6-3 6 3 6-3v15l-6 3-6-3-6 3Z M9 3v15 M15 6v15"),
  ask: icon("M4 5h16v11H9l-5 4Z M9 10h.01 M12 10h.01 M15 10h.01"),
  musicOn: icon(
    "M9 18V5l11-2v13 M9 18a3 3 0 1 1-3-3 3 3 0 0 1 3 3Z M20 16a3 3 0 1 1-3-3 3 3 0 0 1 3 3Z",
  ),
  musicOff: icon(
    "M9 18V5l11-2v13 M9 18a3 3 0 1 1-3-3 3 3 0 0 1 3 3Z M3 3l18 18",
  ),
  ship: icon("M4 13l8-9 8 9 M6 11v9h12v-9 M10 20v-5h4v5"),
  exit: icon("M10 4H5v16h5 M14 8l4 4-4 4 M18 12H9"),
  skip: icon("M5 5l8 7-8 7Z M13 5l8 7-8 7Z"),
};
