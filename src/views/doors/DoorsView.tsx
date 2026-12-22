import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { TopBar } from "../../components/TopBar";
import "./doors.css";

type Choice = "pdf" | "museum";

const OPEN_MS = 1100;

function reducedMotion() {
  return typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
}

/** The plain, old, slightly tired office door. Worn, but nothing mysterious about it. */
function PlainDoor() {
  return (
    <svg className="door-svg" viewBox="0 0 200 340" aria-hidden>
      <defs>
        <linearGradient id="plain-paint" x1="0" x2="1">
          <stop offset="0" stopColor="#cbbf9f" />
          <stop offset="0.5" stopColor="#d6cbad" />
          <stop offset="1" stopColor="#c2b593" />
        </linearGradient>
      </defs>
      <rect x="0" y="0" width="200" height="340" fill="url(#plain-paint)" />
      {/* Panels */}
      <rect x="22" y="22" width="156" height="120" rx="2" fill="none" stroke="#a99c7a" strokeWidth="4" />
      <rect x="22" y="166" width="156" height="152" rx="2" fill="none" stroke="#a99c7a" strokeWidth="4" />
      {/* Wear: scuffs near the bottom, a faded patch where hands push */}
      <ellipse cx="160" cy="176" rx="22" ry="34" fill="#b9ab88" opacity="0.45" />
      <path d="M30 318 q20 -6 40 0 M110 320 q18 -5 34 -1" stroke="#9c8f6d" strokeWidth="3" fill="none" opacity="0.6" />
      <path d="M48 250 l26 3 M120 210 l18 -2" stroke="#a99c7a" strokeWidth="1.5" opacity="0.6" />
      {/* Knob */}
      <circle cx="170" cy="182" r="9" fill="#a68a43" stroke="#7d6630" strokeWidth="2" />
      <circle cx="167" cy="179" r="3" fill="#d9c27f" opacity="0.8" />
      <rect x="164" y="194" width="12" height="16" rx="2" fill="#8d7436" />
    </svg>
  );
}

/** The future door: dark glass, neon seams and a hologram badge. Splits open. */
function FutureHalf({ side }: { side: "left" | "right" }) {
  const left = side === "left";
  return (
    <svg className="door-svg" viewBox="0 0 100 340" preserveAspectRatio="none" aria-hidden>
      <defs>
        <linearGradient id={`glass-${side}`} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#0f1d33" />
          <stop offset="1" stopColor="#060b16" />
        </linearGradient>
      </defs>
      <rect x="0" y="0" width="100" height="340" fill={`url(#glass-${side})`} />
      {[60, 130, 200, 270].map((y) => (
        <line key={y} x1={left ? 10 : 0} x2={left ? 100 : 90} y1={y} y2={y} stroke="#1f3a5e" strokeWidth="1" />
      ))}
      <path
        className="future-seam"
        d={left ? "M100 0 V340" : "M0 0 V340"}
        stroke="#4ff0ff"
        strokeWidth="3"
      />
      <path
        d={left ? "M14 30 V310 M14 30 H40 M14 310 H40" : "M86 30 V310 M86 30 H60 M86 310 H60"}
        stroke="#3fb7ff"
        strokeWidth="1.5"
        fill="none"
        opacity="0.8"
      />
      <circle cx={left ? 82 : 18} cy="180" r="4" fill="#ff4fd8" className="future-led" />
    </svg>
  );
}

export default function DoorsView() {
  const [, setParams] = useSearchParams();
  const [opening, setOpening] = useState<Choice | null>(null);

  function enter(choice: Choice) {
    if (opening) return;
    if (reducedMotion()) return setParams({ view: choice });
    setOpening(choice);
    window.setTimeout(() => setParams({ view: choice }), OPEN_MS);
  }

  return (
    <main className={`doors ${opening ? `doors-opening-${opening}` : ""}`}>
      <TopBar />
      <header className="doors-statement">
        <h1>
          <span className="doors-line">
            Times are changing.
          </span>
          <span className="doors-line">
            The way we tell our stories should too.
          </span>
        </h1>
      </header>

      <div className="doors-row">
        <section className="door-col door-col-plain">
          <p className="door-caption">
            If you want to read another resume like usual, go here.
          </p>
          <button type="button" className="door-sign door-sign-plain" onClick={() => enter("pdf")} aria-label="Résumé: read the résumé">
            Résumé
          </button>
          <button
            type="button"
            className={`door door-plain ${opening === "pdf" ? "open" : ""}`}
            onClick={() => enter("pdf")}
            aria-label="Open the plain door: read the résumé"
          >
            <span className="door-frame door-frame-plain">
              <span className="door-behind door-behind-plain" />
              <span className="door-leaf">
                <PlainDoor />
              </span>
            </span>
          </button>
        </section>

        <section className="door-col door-col-future">
          <p className="door-caption">
            If you want to see the stories behind the resume, go here.
          </p>
          <button type="button" className="door-sign door-sign-future" onClick={() => enter("museum")} aria-label="Story: see the stories behind the résumé">
            Story
          </button>
          <button
            type="button"
            className={`door door-future ${opening === "museum" ? "open" : ""}`}
            onClick={() => enter("museum")}
            aria-label="Open the future door: see the stories behind the résumé"
          >
            <span className="door-frame door-frame-future">
              <span className="door-behind door-behind-future" />
              <span className="future-half future-half-left">
                <FutureHalf side="left" />
              </span>
              <span className="future-half future-half-right">
                <FutureHalf side="right" />
              </span>
            </span>
          </button>
        </section>
      </div>
    </main>
  );
}
