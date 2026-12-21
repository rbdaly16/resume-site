import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useProfile } from "../../app/ProfileContext";
import { firstName } from "../../shared/names";
import { EntryStory } from "../../components/EntryStory";
import { CharacterPicker } from "./CharacterPicker";
import { findCharacter, Monster, type Character } from "./characters";
import { StoryBook } from "./StoryBook";
import { WorldConsole } from "./WorldConsole";
import { buildStops, overviewOf } from "./tour";
import { createMapLibreWorld } from "./map/maplibre";
import { createSvgWorld, supportsWebGL2 } from "./map/svgGlobe";
import type { WorldMap } from "./map/types";
import "./world.css";

/** pick a character → float down → choose a mode → tour (step by step) or explore (free). */
type Stage = "pick" | "descending" | "choose" | "tour" | "explore";

const CHARACTER_KEY = "world.character";
const STOP_ZOOM = 6;
const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const ms = (n: number) => (reducedMotion() ? 0 : n);
const DESCENT_MS = 2600;

export default function WorldView() {
  const { profile } = useProfile();
  const stops = useMemo(() => buildStops(profile), [profile]);
  const overview = useMemo(() => overviewOf(stops), [stops]);

  const [character, setCharacter] = useState<Character | undefined>(() =>
    findCharacter(localStorage.getItem(CHARACTER_KEY)),
  );
  const [stage, setStage] = useState<Stage>("pick");
  const [active, setActive] = useState<number | null>(null);
  // Browsers without WebGL2 (or with graphics acceleration off) get a simpler SVG globe instead of map tiles.
  const [simpleGlobe, setSimpleGlobe] = useState(false);
  // "Read the full story": the monster opens a book with the stop's résumé bullets.
  const [bookOpen, setBookOpen] = useState(false);

  const mapEl = useRef<HTMLDivElement>(null);
  const mapRef = useRef<WorldMap | null>(null);
  const panelRef = useRef<HTMLElement>(null);

  // Create the globe once, far out in space.
  useEffect(() => {
    if (!mapEl.current) return;
    const start = { lng: overview.lng, lat: overview.lat, zoom: 0.2 };
    let map: WorldMap;
    let simple = !supportsWebGL2();
    try {
      map = simple ? createSvgWorld(mapEl.current, start) : createMapLibreWorld(mapEl.current, start);
    } catch (error) {
      console.warn("3D map unavailable, using the simple globe instead:", error);
      simple = true;
      map = createSvgWorld(mapEl.current, start);
    }
    setSimpleGlobe(simple);
    mapRef.current = map;
    return () => {
      map.destroy();
      mapRef.current = null;
    };
  }, [overview]);

  const goTo = useCallback(
    (index: number) => {
      const stop = stops[index];
      if (!stop) return;
      setActive(index);
      mapRef.current?.flyTo({ lng: stop.lng, lat: stop.lat, zoom: STOP_ZOOM }, ms(2200));
    },
    [stops],
  );

  // Pins are clickable once the visitor has landed.
  useEffect(() => {
    mapRef.current?.setPins(
      stops.map((s) => ({ number: s.number, lng: s.lng, lat: s.lat, kind: s.entry.kind, title: s.entry.title })),
      (i) => {
        setStage((s) => (s === "tour" ? "tour" : "explore"));
        goTo(i);
      },
    );
  }, [stops, goTo, overview]);

  useEffect(() => mapRef.current?.setActive(active), [active]);
  useEffect(() => setBookOpen(false), [active]);
  const closeBook = useCallback(() => setBookOpen(false), []);

  function readStories() {
    setBookOpen(false);
    panelRef.current?.scrollIntoView({ behavior: reducedMotion() ? "auto" : "smooth", block: "start" });
  }

  function pick(c: Character) {
    localStorage.setItem(CHARACTER_KEY, c.id);
    setCharacter(c);
    setStage("descending");
    mapRef.current?.flyTo(overview, ms(DESCENT_MS));
    window.setTimeout(() => setStage("choose"), ms(DESCENT_MS));
  }

  function backToOverview() {
    setActive(null);
    mapRef.current?.flyTo(overview, ms(1800));
  }

  function startTour() {
    setStage("tour");
    goTo(0);
  }

  function explore() {
    setStage("explore");
    backToOverview();
  }

  // Arrow keys step through the stops once the visitor has landed.
  useEffect(() => {
    if (stage !== "tour" && stage !== "explore" && stage !== "choose") return;
    const onKey = (e: KeyboardEvent) => {
      if (e.altKey || e.ctrlKey || e.metaKey || (e.target instanceof Element && e.target.closest("input, textarea, select, [contenteditable]"))) return;
      if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
      e.preventDefault();
      if (stage === "choose") setStage("tour");
      const step = e.key === "ArrowRight" ? 1 : -1;
      goTo(active === null ? (step > 0 ? 0 : stops.length - 1) : Math.min(stops.length - 1, Math.max(0, active + step)));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [stage, active, stops.length, goTo]);

  function selectFromConsole(i: number) {
    if (stage === "choose") setStage("explore");
    goTo(i);
  }

  // Keep the story in view when it changes on small screens, where it sits under the map.
  useEffect(() => {
    if (active !== null && window.innerWidth < 900) panelRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [active]);

  const landed = stage === "choose" || stage === "tour" || stage === "explore";
  const stop = active !== null ? stops[active] : null;

  return (
    <main className={`world stage-${stage}`}>
      <div className="world-stage">
        <div className="world-viewport">
          <div ref={mapEl} className="world-map" />
          {simpleGlobe && (
            <p className="world-flat-note">Simplified globe: turn on graphics acceleration in your browser for the detailed map.</p>
          )}

          {stage === "pick" && (
            <CharacterPicker
              name={firstName(profile)}
              onPick={pick}
            />
          )}

          {character && stage !== "pick" && !bookOpen && (
            <div className={`world-avatar ${stage === "descending" ? "descending" : "hovering"}`} style={{ animationDuration: `${ms(DESCENT_MS)}ms` }}>
              <Monster character={character} size={72} />
              <span className="world-avatar-shadow" />
            </div>
          )}

          {bookOpen && stop && (
            <StoryBook entry={stop.entry} character={character} onClose={closeBook} onReadStories={readStories} />
          )}

          {stage === "choose" && (
            <div className="world-overlay world-modes">
              <h2>You've arrived above {firstName(profile)}'s world</h2>
              <p className="muted">{stops.length} stops, oldest first. How do you want to see them?</p>
              <div className="world-mode-buttons">
                <button className="button" onClick={startTour}>▶ Run chronological mode</button>
                <button className="button ghost" onClick={explore}>🧭 Explore at my own pace</button>
              </div>
            </div>
          )}

        </div>

        {landed && (
          <WorldConsole
            character={character}
            personName={profile.name}
            headline={profile.headline}
            stops={stops}
            active={active}
            mode={stage as "choose" | "tour" | "explore"}
            onSelect={selectFromConsole}
            onTour={startTour}
            onExplore={explore}
            onOverview={backToOverview}
            onChangeCharacter={() => { setActive(null); setStage("pick"); }}
            onReadStory={() => setBookOpen((open) => !open)}
          />
        )}
      </div>

      <section ref={panelRef} className="world-panel" aria-live="polite">
        {stop ? (
          <>
            <div className="world-panel-nav">
              <span className="pill">Stop {stop.number} of {stops.length}</span>
              <div>
                <button className="button ghost" disabled={active === 0} onClick={() => goTo(active! - 1)}>← Previous</button>
                {active! < stops.length - 1 ? (
                  <button className="button" onClick={() => goTo(active! + 1)}>Next →</button>
                ) : (
                  <button className="button" onClick={explore}>Finish tour ✓</button>
                )}
              </div>
            </div>
            <EntryStory entry={stop.entry} />
          </>
        ) : (
          landed && (
            <p className="world-panel-empty muted">
              {stage === "explore" ? "Click any pin, or a stop on the mini map, to read its story." : "Choose a mode above to start."}
            </p>
          )
        )}
      </section>
    </main>
  );
}
