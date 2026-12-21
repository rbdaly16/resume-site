import { useEffect, useState } from "react";
import { Astronaut, Spaceship } from "./art";
import { useViewport, useWalker } from "./useWalker";

/**
 * The first scene: the ship on its pad, Robot Bobby waving from the window.
 * Clicking the ship walks the astronaut over and boards. (No free walking yet.)
 */
export function Launchpad({ first, onBoard }: { first: string; onBoard: () => void }) {
  const { w, h } = useViewport();
  const shipW = Math.min(440, w * 0.62);
  const shipLeft = w - shipW - Math.max(16, w * 0.06);
  const hatchX = shipLeft + shipW * (179 / 360);
  const [boarding, setBoarding] = useState(false);
  const [line, setLine] = useState(0);
  const walker = useWalker({ start: Math.max(40, w * 0.12), min: 24, max: w - 24, speed: 420, enabled: !boarding, keyboard: false });
  const [heading, setHeading] = useState(false);

  useEffect(() => {
    const t = window.setTimeout(() => setLine(1), 2600);
    return () => window.clearTimeout(t);
  }, []);

  const board = () => {
    if (boarding || heading) return;
    setHeading(true);
    walker.walkTo(hatchX, () => {
      setBoarding(true);
      window.setTimeout(onBoard, 900);
    });
  };

  const lines = [`You made the right choice!`, `I'm Robot ${first}. Click the ship to hop in!`];
  const groundTop = h * 0.74;
  // The ship hovers just above the pad.
  const shipTop = groundTop - shipW * (190 / 360) - 16;

  return (
    <div className={`launchpad ${boarding ? "boarding" : ""}`}>
      <div className="vy-stars" />
      <div className="launchpad-moon" />
      <div className="launchpad-city" style={{ top: groundTop - 90 }} />
      <div className="launchpad-ground" style={{ top: groundTop }} />

      <button
        type="button"
        className="launchpad-ship ready"
        style={{ left: shipLeft, width: shipW, top: shipTop }}
        onClick={board}
        aria-label="Board the spaceship"
      >
        <Spaceship flame={boarding} />
        <span className="launchpad-pad" />
      </button>

      <div
        className="vy-bubble launchpad-bubble"
        key={line}
        style={{ left: Math.min(shipLeft + shipW * (262 / 360), w - 130), top: shipTop + shipW * (40 / 360) }}
        role="status"
      >
        {lines[line]}
      </div>

      <div className="vy-walker" style={{ left: walker.x, top: groundTop }}>
        <Astronaut walking={walker.walking} facing={walker.facing} size={Math.min(64, w * 0.14)} />
      </div>

      <p className="launchpad-hint">Click the ship to climb aboard</p>
    </div>
  );
}
