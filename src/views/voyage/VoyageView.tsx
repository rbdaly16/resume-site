import { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useProfile } from "../../app/ProfileContext";
import { CONTACT_ICONS, contactItems } from "../../components/contactLinks";
import { formatRange } from "../../shared/dates";
import { firstName } from "../../shared/names";
import type { Entry } from "../../shared/schema";
import { MapOverlay } from "../book/CornerMap";
import { learnedTitleFor } from "../book/pages";
import type { ChatTurn } from "../book/journey/askGuide";
import { TopBar } from "../../components/TopBar";
import type { MapPin } from "../world/map/types";
import { RobotHead } from "./art";
import { Cockpit } from "./Cockpit";
import { CornerGuide } from "./CornerGuide";
import { Console, ICONS, type ConsoleButton } from "./Console";
import { Landed } from "./Landed";
import { music, musicWanted } from "./music";
import { Travel } from "./Travel";
import {
  newSkillsAt,
  stopDate,
  stopDateLabel,
  upgradeName,
  upgradesAt,
  voyageStops,
} from "./voyage";
import "../book/book.css";
import "../book/journey/journey.css";
import "./voyage.css";

type Phase = "cockpit" | "travel" | "landed";
type Overlay = null | "map" | "future";

const reducedMotion = () =>
  window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

/**
 * The future door: a space voyage through the profile, hosted by Robot Bobby.
 * The future door opens straight into the cockpit → (trip → landing)… with the console always offering the next destination.
 */
export default function VoyageView() {
  const { profile, mediaUrl } = useProfile();
  const [, setParams] = useSearchParams();
  const first = firstName(profile);
  const stops = useMemo(() => voyageStops(profile.entries), [profile.entries]);
  const [phase, setPhase] = useState<Phase>("cockpit");
  const [stop, setStop] = useState(-1);
  const [from, setFrom] = useState(() => new Date());
  const [prev, setPrev] = useState<{ lat: number; lng: number } | null>(null);
  const [overlay, setOverlay] = useState<Overlay>(null);
  const [musicOn, setMusicOn] = useState(false);
  const [turns, setTurns] = useState<ChatTurn[]>([]);
  const [visited, setVisited] = useState(0);
  /** Stops landed at, in the order visited: drawn on the globe as the route so far. */
  const [trail, setTrail] = useState<number[]>([]);
  const entry: Entry | undefined = stops[stop];
  const last = stops.length - 1;

  // Music comes back on if the visitor turned it on last time; it stops when they leave.
  useEffect(() => {
    if (musicWanted()) {
      music.start();
      setMusicOn(music.playing);
    }
    return () => music.stop();
  }, []);
  useEffect(() => {
    document.title = `${profile.name} — The voyage`;
  }, [profile.name]);

  const toggleMusic = () => {
    if (music.playing) music.stop();
    else music.start();
    setMusicOn(music.playing);
  };

  const travelTo = useCallback(
    (i: number) => {
      setOverlay(null);
      const here = stop >= 0 && stop !== i ? stops[stop] : null;
      setFrom(here ? stopDate(here.start) : new Date());
      setPrev(here ? { lat: here.location.lat, lng: here.location.lng } : null);
      setStop(i);
      if (reducedMotion()) {
        setPhase("landed");
        setTrail((t) => (t[t.length - 1] === i ? t : [...t, i]));
      } else setPhase("travel");
    },
    [stop, stops],
  );

  const arrive = useCallback(() => {
    setPhase("landed");
    setVisited((v) => v + 1);
    setTrail((t) => (t[t.length - 1] === stop ? t : [...t, stop]));
  }, [stop]);

  const next = () => (stop >= last ? setOverlay("future") : travelTo(stop + 1));
  const pickEntry = (e: Entry) =>
    travelTo(stops.findIndex((s) => s.id === e.id));

  const nextLabel =
    stop < 0
      ? "Start the journey"
      : stop >= last
        ? "Where I'm headed"
        : "Next destination";
  const buttons: ConsoleButton[] = [
    { label: nextLabel, icon: ICONS.launch, onClick: next, primary: true },
    { label: "Map", icon: ICONS.map, onClick: () => setOverlay("map") },
    {
      label: musicOn ? "Music on" : "Music off",
      icon: musicOn ? ICONS.musicOn : ICONS.musicOff,
      onClick: toggleMusic,
      pressed: musicOn,
    },
    {
      label: "Back to ship",
      icon: ICONS.ship,
      onClick: () => setPhase("cockpit"),
      hidden: phase !== "landed",
    },
  ];

  const upcoming = stops[Math.min(last, stop + 1)];
  const readout =
    phase === "landed" && entry ? (
      <>
        <span className="vy-readout-label">
          Stop {stop + 1} of {stops.length} · {entry.location.label}
        </span>
        <strong>{entry.org}</strong>
        <span>
          {entry.title} · {formatRange(entry)}
        </span>
      </>
    ) : stop < 0 ? (
      <>
        <span className="vy-readout-label">Course plotted</span>
        <strong>
          {stops.length} stops · {stops[0]?.start.slice(0, 4)} →{" "}
          {stops[last]?.start.slice(0, 4)}
        </strong>
        <span>First: {stops[0]?.location.label}</span>
      </>
    ) : stop >= last ? (
      <>
        <span className="vy-readout-label">
          All {stops.length} stops visited
        </span>
        <strong>Next: the future</strong>
        <span>Tap "Where I'm headed"</span>
      </>
    ) : (
      <>
        <span className="vy-readout-label">Next destination</span>
        <strong>{upcoming.location.label}</strong>
        <span>
          {stopDateLabel(upcoming)} · {upcoming.org}
        </span>
      </>
    );

  // Robot Bobby grows with every stop reached, oldest first.
  const reached = Math.max(-1, ...trail);
  const upgrades = upgradesAt(stops, reached);
  const pins: MapPin[] = [...trail.filter((i) => i !== stop), stop]
    .filter((i) => i >= 0)
    .map((i) => ({
      number: i + 1,
      lng: stops[i].location.lng,
      lat: stops[i].location.lat,
      kind: stops[i].kind,
      title: stops[i].org,
      logo: stops[i].logo ? mediaUrl(stops[i].logo!) : undefined,
    }));

  const guideLine = (() => {
    if (phase === "travel" && entry)
      return `Hold on tight! Setting course for ${entry.location.label}, ${stopDateLabel(entry)}.`;
    if (phase === "landed" && entry) {
      const skills = newSkillsAt(stops, stop).slice(0, 2);
      const gained = skills.length
        ? ` Skills gained: ${skills.join(" and ")}.`
        : "";
      return `Touchdown in ${entry.location.label}!${gained} I picked up ${upgradeName(stop + 1)}.`;
    }
    if (stop < 0)
      return "Click Start the journey to see the story behind the resume, or click Map to select a specific experience to learn more about.";
    if (stop >= last)
      return "That's every stop so far. Want to see where I'm headed next?";
    return `Back on board. Next up: ${upcoming.location.label}. Ready when you are!`;
  })();

  const contacts = contactItems(profile).filter((c) => c.kind !== "phone");
  const nextSteps = profile.book?.nextSteps;

  return (
    <main className={`voyage phase-${phase}`}>
      {phase === "cockpit" && <Cockpit />}
      {phase === "travel" && entry && (
        <Travel
          key={`${stop}-${visited}`}
          entry={entry}
          from={from}
          prev={prev}
          pins={pins}
          logo={entry.logo ? mediaUrl(entry.logo) : undefined}
          onArrive={arrive}
        />
      )}
      {phase === "landed" && entry && (
        <Landed
          key={entry.id}
          entry={entry}
          skills={newSkillsAt(stops, stop)}
          learnedTitle={learnedTitleFor(profile, entry)}
          mediaUrl={mediaUrl}
        />
      )}

      <TopBar
        tone="neon"
        left={
          <button
            type="button"
            className="topbar-btn"
            onClick={() => setParams({})}
          >
            ← Doors
          </button>
        }
      />

      <CornerGuide
        handle={profile.handle}
        first={first}
        email={profile.email}
        entry={entry ?? stops[0]}
        line={guideLine}
        upgrades={upgrades}
        turns={turns}
        setTurns={setTurns}
      />

      {phase === "travel" ? (
        <button type="button" className="vy-skip" onClick={arrive}>
          {ICONS.skip} Skip the trip
        </button>
      ) : (
        <Console readout={readout} buttons={buttons} />
      )}

      {overlay === "map" && (
        <div className="vy-map">
          <MapOverlay
            entries={stops}
            activeId={entry?.id}
            mediaUrl={mediaUrl}
            onPick={pickEntry}
            onClose={() => setOverlay(null)}
          />
        </div>
      )}

      {overlay === "future" && (
        <div
          className="vy-ask"
          role="presentation"
          onClick={() => setOverlay(null)}
        >
          <section
            className="vy-future"
            role="dialog"
            aria-label="Where I'm headed"
            onClick={(e) => e.stopPropagation()}
          >
            <RobotHead size={56} />
            <h2>{nextSteps?.title ?? "Next stop: the future"}</h2>
            {(
              nextSteps?.text ??
              "That's the journey so far. The next chapter is still being written."
            )
              .split(/\n\s*\n/)
              .map((p) => (
                <p key={p.slice(0, 24)}>{p}</p>
              ))}
            {nextSteps && nextSteps.goals.length > 0 && (
              <ul className="vy-future-goals">
                {nextSteps.goals.map((g) => (
                  <li key={g}>{g}</li>
                ))}
              </ul>
            )}
            {nextSteps?.closing && (
              <p className="vy-future-closing">{nextSteps.closing}</p>
            )}
            <ul className="vy-future-contacts">
              {contacts.map((c) => (
                <li key={c.href}>
                  <a
                    href={c.href}
                    target={c.external ? "_blank" : undefined}
                    rel={c.external ? "noopener noreferrer" : undefined}
                  >
                    {CONTACT_ICONS[c.kind](18)} {c.label}
                  </a>
                </li>
              ))}
            </ul>
            <div className="vy-future-actions">
              <button
                type="button"
                className="vy-btn"
                onClick={() => travelTo(0)}
              >
                Fly the journey again
              </button>
              <button
                type="button"
                className="vy-btn"
                onClick={() => setOverlay(null)}
              >
                Close
              </button>
            </div>
          </section>
        </div>
      )}
    </main>
  );
}
