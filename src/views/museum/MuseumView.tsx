import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useProfile } from "../../app/ProfileContext";
import { TopBar } from "../../components/TopBar";
import { firstName } from "../../shared/names";
import { learnedTitleFor } from "../book/pages";
import { AGENT_URL, askGuide, GuideError, type ChatTurn } from "../book/journey/askGuide";
import { explain } from "../book/journey/GuideChat";
import { RobotHead } from "../voyage/art";
import { newSkillsAt } from "../voyage/voyage";
import { supportsWebGL2 } from "../world/map/svgGlobe";
import { Joystick } from "./Joystick";
import { SkillsBar } from "./SkillsBar";
import { StepArrows } from "./StepArrows";
import { guideSpotFor, guideStops, museumLayout, tourStops, type ExhibitSpot } from "./layout";
import { displayLines, Lightbox, plaqueLines, ReadingCard, wallPhotos } from "./ReadingCard";
import { MAP_FOCUS, MuseumScene, NEAR_MAP, type ExhibitMedia, type SceneEvents } from "./Scene";
import { useRobotVoice } from "./voice";
import { createWorld, guideTo, walkTo } from "./world";
import "../book/journey/journey.css";
import "./museum.css";

const reducedMotion = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
const coarsePointer = () => window.matchMedia?.("(pointer: coarse)").matches ?? false;
/** The museum's guide: Robot Bobby, the owner in robot form, telling his own story in the first person. */
const GUIDE = { id: "docent", name: "Guide" };
const MUTE_KEY = "museum-guide-muted";
/** He starts muted; once a visitor unmutes him (M), that choice is remembered. */
const readMuted = () => {
  try {
    return localStorage.getItem(MUTE_KEY) !== "0";
  } catch {
    return true;
  }
};
const IDLE_LINE = "Have a look around! Walk up to any exhibit and I'll tell you about it.";
/** How he leads into each stop's fun fact, taking turns so it sounds like conversation. */
const TIDBIT_LEADS = [
  "One thing I remember from here:",
  "One fun tidbit about this place:",
  "Here's something I still think about:",
  "A fun little tidbit:",
  "One thing that stuck with me:",
];

type GuideMode = "greeting" | "tour" | "idle";

/**
 * The future door: a museum to walk around. A foyer with the big map, then the
 * "Education & Career" hall with an exhibit for every entry. A robot guide offers a tour.
 */
export default function MuseumView() {
  const { profile, mediaUrl } = useProfile();
  const [, setParams] = useSearchParams();
  const first = firstName(profile);
  const layout = useMemo(() => museumLayout(profile.entries), [profile.entries]);
  const stops = useMemo(() => layout.exhibits.map((e) => e.entry), [layout]);
  const skills = useMemo(() => stops.map((_, i) => newSkillsAt(stops, i)), [stops]);
  const media = useMemo<ExhibitMedia[]>(
    () =>
      layout.exhibits.map(({ entry }, i) => ({
        logo: entry.logo ? mediaUrl(entry.logo) : null,
        photos: wallPhotos(entry).map((m) => mediaUrl(m.src)),
        skills: skills[i],
        bullets: displayLines(entry),
        learned: entry.learned,
        projects: entry.voyage?.projects ?? [],
        projectsLabel: entry.voyage?.projectsLabel ?? "Projects",
        chart: entry.voyage?.chart,
        plaque: plaqueLines(entry),
      })),
    [layout, mediaUrl, skills],
  );
  const [webgl] = useState(supportsWebGL2);
  const world = useMemo(() => createWorld(layout, reducedMotion()), [layout]);
  const voice = useRobotVoice((speaking) => (world.speaking = speaking));
  const [muted, setMuted] = useState(readMuted);
  const mutedRef = useRef(muted);
  // Handy when debugging in the browser console during development.
  if (import.meta.env.DEV) (window as unknown as { __museum?: unknown }).__museum = world;

  const [near, setNear] = useState(-1);
  const [closed, setClosed] = useState<number | null>(null);
  const [mode, setMode] = useState<GuideMode>("greeting");
  const [tour, setTour] = useState(0);
  const [chat, setChat] = useState(false);
  const [turns, setTurns] = useState<ChatTurn[]>([]);
  // Replying to the guide: the text box sits in the bottom bar, and his answer comes back in his bubble.
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [answer, setAnswer] = useState<{ q: string; a: string | null; notice?: string } | null>(null);
  const [walkedOnce, setWalkedOnce] = useState(false);
  const [hidden, setHidden] = useState(false);
  /** The exhibit whose display fills the screen, after a click on its "Full screen" badge. */
  const [full, setFull] = useState<number | null>(null);
  const [bigPhoto, setBigPhoto] = useState<{
    exhibit: number;
    photo: number;
  } | null>(null);
  const stopsForTour = useMemo(() => tourStops(layout), [layout]);
  const guideForTour = useMemo(() => guideStops(layout), [layout]);

  useEffect(() => {
    document.title = `${profile.name} — The Museum of Journeys`;
  }, [profile.name]);

  // Keys drive the visitor, unless the visitor is typing (the chat).
  useEffect(() => {
    const typing = (e: KeyboardEvent) => e.target instanceof HTMLElement && e.target.closest("input, textarea, select, [contenteditable]");
    const down = (e: KeyboardEvent) => {
      if (typing(e) || e.metaKey || e.ctrlKey || e.altKey) return;
      if (/^(Arrow|Key[WASD]$|Shift)/.test(e.code)) {
        e.preventDefault();
        world.keys.add(e.code);
      }
    };
    const up = (e: KeyboardEvent) => world.keys.delete(e.code);
    const clear = () => world.keys.clear();
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", clear);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", clear);
    };
  }, [world]);

  const goToStop = useCallback(
    (step: number) => {
      walkTo(world, layout, stopsForTour[step]);
      guideTo(world, layout, guideForTour[step]);
      setClosed(null);
    },
    [layout, stopsForTour, guideForTour, world],
  );

  const startTour = () => {
    setMode("tour");
    setTour(0);
    setChat(false);
    goToStop(0);
  };
  /** Jump the tour straight to an exhibit (from a stop picked on the wall map): walk there, guide alongside. */
  const tourFrom = (i: number) => {
    exitFull();
    setMode("tour");
    setChat(false);
    setHidden(false);
    setTour(i + 1);
    goToStop(i + 1);
    world.focus = { index: i, zoom: false, hold: 1.5 };
  };
  /** The tour's steps: the map, each exhibit, then a closing word (where nobody moves). */
  const finale = stopsForTour.length;
  const stepTour = (d: number) => {
    const next = Math.max(0, Math.min(finale, tour + d));
    setTour(next);
    exitFull();
    if (next < finale) {
      goToStop(next);
      // Lock the view onto the display for a moment after arriving, then hand it back to the cursor.
      if (next > 0) world.focus = { index: next - 1, zoom: false, hold: 1.5 };
    }
  };
  /** "Full screen": lock the view onto a display, zoomed in to fill the screen. Clicking it again, Esc or walking leaves. */
  const toggleFull = (i: number) => {
    if (world.focus?.zoom && world.focus.index === i) return exitFull();
    world.focus = { index: i, zoom: true, hold: 0 };
    setFull(i);
  };
  const exitFull = () => {
    if (world.focus?.zoom) world.focus = null;
    setFull(null);
  };
  const endTour = () => setMode("idle");
  /** A Street View arrow was clicked: walk to that stop (on the tour, it's that tour step). */
  const goStep = (target: number) => {
    exitFull();
    if (mode === "tour") {
      const step = Math.max(0, Math.min(finale - 1, target + 1));
      setTour(step);
      goToStop(step);
      if (step > 0) world.focus = { index: step - 1, zoom: false, hold: 1.5 };
      return;
    }
    if (mode === "greeting") setMode("idle");
    walkTo(world, layout, target < 0 ? layout.map.stand : layout.exhibits[target].stand);
    // Face the display on arrival, the way a tour step does.
    if (target >= 0) world.focus = { index: target, zoom: false, hold: 1.5 };
    if (!manualRef.current) {
      manualRef.current = true;
      setWalkedOnce(true);
    }
  };

  // Letter keys answer the guide's buttons: Y yes, E explore / end tour, N next, B back, T tour, R reply.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.target instanceof HTMLElement && e.target.closest("input, textarea, select, [contenteditable]")) return;
      if (document.querySelector(".museum-lightbox")) return;
      const k = e.key.toLowerCase();
      if (full !== null && k === "escape") {
        e.preventDefault();
        exitFull();
        return;
      }
      if (k === "m" && voice.supported) {
        e.preventDefault();
        toggleVoice();
        return;
      }
      if (hidden) return;
      const act =
        mode === "greeting"
          ? { y: startTour, e: () => setMode("idle") }[k]
          : mode === "tour"
            ? { n: atFinale ? undefined : () => stepTour(1), b: tour > 0 ? () => stepTour(-1) : undefined, e: endTour }[k]
            : { t: startTour }[k];
      const reply = k === "r" && AGENT_URL && !chat ? () => setChat(true) : undefined;
      const run = act ?? reply;
      if (run) {
        e.preventDefault();
        run();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  // Callbacks for the 3D scene, kept stable so the scene never re-renders for them.
  const latest = useRef({ setNear, layout, world, mode, toggleFull, tourFrom });
  latest.current = { setNear, layout, world, mode, toggleFull, tourFrom };
  const manualRef = useRef(false);
  const events = useMemo<SceneEvents>(
    () => ({
      onNear: (n) => {
        latest.current.setNear(n);
        setClosed((c) => (c === n ? c : null));
        // Exploring on your own, the guide comes over to whichever exhibit you stop at.
        const { mode, world, layout } = latest.current;
        if (mode !== "tour" && n >= 0) guideTo(world, layout, guideSpotFor(layout.exhibits[n].stand));
      },
      // Picking a stop (even with the map full screen) starts the tour there: you walk over,
      // the guide comes along and tells that stop's story, with Next / Back to carry on.
      onMapPick: (i) => latest.current.tourFrom(i),
      onMapExpand: () => latest.current.toggleFull(MAP_FOCUS),
      onExhibitClick: (i) => {
        // Clicking a display fills the screen with it (like its Full screen badge) and walks you
        // over, so you're standing at it when you leave full screen. Clicking it again leaves.
        const { world, layout, toggleFull } = latest.current;
        if (!world.focus?.zoom || world.focus.index !== i) walkTo(world, layout, layout.exhibits[i].stand);
        toggleFull(i);
        setClosed(null);
      },
      onPhotoClick: (exhibit, photo) => setBigPhoto({ exhibit, photo }),
      onExpand: (exhibit) => latest.current.toggleFull(exhibit),
      onFocusEnd: () => setFull(null),
      onGuideClick: () => {
        setHidden(false);
        setMode((m) => (m === "tour" ? m : "greeting"));
      },
      onFloorClick: (p) => {
        walkTo(latest.current.world, latest.current.layout, p);
        if (!manualRef.current) {
          manualRef.current = true;
          setWalkedOnce(true);
        }
      },
      onManual: () => {
        if (!manualRef.current) {
          manualRef.current = true;
          setWalkedOnce(true);
        }
      },
    }),
    [],
  );

  const exhibit = near >= 0 ? layout.exhibits[near] : null;
  const tourExhibit = mode === "tour" && tour > 0 && tour < finale ? layout.exhibits[tour - 1] : null;
  const atFinale = mode === "tour" && tour === finale;
  /** The exhibit the guide is talking about: the tour's stop, or the one you're standing at. */
  const spotlight = atFinale ? null : (tourExhibit ?? (exhibit && closed !== near ? exhibit : null));

  /** Robot Bobby tells his story in the first person: "This is X." then a fun tidbit from there, then how it led to the next stop. */
  const storyOf = (ex: ExhibitSpot) => {
    const v = ex.entry.voyage;
    const lead = v?.funFactLead ?? TIDBIT_LEADS[(ex.number - 1) % TIDBIT_LEADS.length];
    return [`This is ${ex.entry.org}.`, v?.funFact && (lead ? `${lead} ${v.funFact}` : v.funFact), v?.bridge].filter(Boolean).join(" ");
  };

  const line = (() => {
    if (mode === "greeting") return `Welcome to the Museum of Journeys! I'm Robot ${first}, your guide. Want a tour?`;
    if (mode === "tour" && tour === 0)
      return `This map shows every stop on my journey, numbered in order. Next to it is the Education & Career hall: education on the left, career on the right. Let's walk it!`;
    if (atFinale) return "That's every stop so far!";
    if (spotlight) return storyOf(spotlight);
    return IDLE_LINE;
  })();
  const finaleLine = `Do you want to get your journey added!? Reach out to me${profile.email ? ` at ${profile.email}` : ""} to get a hallway created for you!`;
  /** What he says out loud: whatever his bubble says (not the links or the AI note). Empty while he's thinking. */
  const spoken = answer ? (answer.a ?? answer.notice ?? "") : atFinale ? `${line} ${finaleLine}` : line;
  // He reads each new line aloud and keeps going through full screen; a new stop or answer
  // cuts in, but walking off (back to the idle line) doesn't. Muted (M), he stays quiet
  // everywhere until M is pressed again, and the choice is remembered on this device.
  useEffect(() => {
    if (mutedRef.current) return;
    if (!spoken) return voice.stop();
    if (spoken === IDLE_LINE && voice.speakingRef.current) return;
    voice.say(spoken);
  }, [spoken]); // eslint-disable-line react-hooks/exhaustive-deps
  const toggleVoice = () => {
    const next = !mutedRef.current;
    mutedRef.current = next;
    setMuted(next);
    try {
      localStorage.setItem(MUTE_KEY, next ? "1" : "0");
    } catch {
      /* private mode: just this visit */
    }
    if (next) voice.stop();
    else if (spoken) voice.say(spoken);
  };
  const showBubble = !hidden && full === null;

  // Moving on (another stop, the tour, walking away) puts the guide back on his story.
  const storyKey = `${mode}|${tour}|${spotlight?.entry.id ?? ""}`;
  useEffect(() => setAnswer(null), [storyKey]);

  const ask = async () => {
    const q = draft.trim().slice(0, 600);
    if (!q || busy) return;
    const next: ChatTurn[] = [...turns, { role: "user", content: q }];
    setTurns(next);
    setDraft("");
    setBusy(true);
    setAnswer({ q, a: null });
    try {
      const reply = await askGuide({ handle: profile.handle, guide: GUIDE.id, stopId: chatEntry.id, turns: next });
      setTurns((t) => [...t, { role: "assistant", content: reply }]);
      setAnswer({ q, a: reply });
    } catch (e) {
      // Drop the unanswered question so the conversation stays question/answer pairs.
      setTurns((t) => t.slice(0, -1));
      setDraft(q);
      setAnswer({ q, a: null, notice: explain(e instanceof GuideError ? e.code : "unavailable", first, profile.email) });
    } finally {
      setBusy(false);
    }
  };

  const chatEntry = spotlight?.entry ?? exhibit?.entry ?? stops[stops.length - 1];
  const phone = coarsePointer();
  const big = bigPhoto ? wallPhotos(layout.exhibits[bigPhoto.exhibit].entry)[bigPhoto.photo] : null;

  // Drag the scene to look around (Street View style); just moving the mouse leaves the view alone.
  // A drag never counts as a click, so letting go over a display or the floor doesn't walk you there.
  const dragRef = useRef<{ id: number; x: number; y: number; sx: number; sy: number; moved: boolean } | null>(null);
  const swallowClick = useRef(false);
  const stageRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const onClick = (e: MouseEvent) => {
      if (!swallowClick.current) return;
      swallowClick.current = false;
      e.stopPropagation();
      e.preventDefault();
    };
    el.addEventListener("click", onClick, true);
    return () => el.removeEventListener("click", onClick, true);
  }, [webgl]);
  const onStageDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    swallowClick.current = false;
    dragRef.current = { id: e.pointerId, x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, moved: false };
  };
  const onStageMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = dragRef.current;
    if (!d || d.id !== e.pointerId) return;
    if (!d.moved && Math.hypot(e.clientX - d.sx, e.clientY - d.sy) < 6) return;
    if (!d.moved) {
      d.moved = true;
      e.currentTarget.classList.add("is-dragging");
    }
    world.drag.yaw += (e.clientX - d.x) * 0.0045;
    world.drag.pitch += (e.clientY - d.y) * 0.0035;
    d.x = e.clientX;
    d.y = e.clientY;
  };
  const onStageUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = dragRef.current;
    if (!d || d.id !== e.pointerId) return;
    if (d.moved) {
      swallowClick.current = true;
      // A click only follows a pointerup over the same spot; don't let the flag linger.
      window.setTimeout(() => (swallowClick.current = false), 0);
    }
    dragRef.current = null;
    e.currentTarget.classList.remove("is-dragging");
  };

  if (!webgl) return renderFallback();

  return (
    <main className={`museum ${showBubble ? "has-bubble" : ""}`}>
      <TopBar
        left={
          <>
            <button type="button" className="topbar-btn" onClick={() => setParams({ view: "doors" })}>
              ← Doors
            </button>
            <span className="museum-name">The Museum of Journeys</span>
          </>
        }
      />
      <div className="museum-stage" ref={stageRef} onPointerDown={onStageDown} onPointerMove={onStageMove} onPointerUp={onStageUp} onPointerCancel={onStageUp} onPointerLeave={onStageUp}>
        <MuseumScene
          layout={layout}
          world={world}
          media={media}
          events={events}
          mapTitle={`${first}'s journey`}
          guideTalking={mode === "greeting"}
        />
      </div>

      {/* The guide's speech bubble. The scene keeps it over his head (or at the screen's edge, pointing his way). */}
      {showBubble ? (
        <div className="museum-overlay">
          <aside className="guide-bubble" aria-live="polite" ref={(el) => void (world.bubble = el)}>
            <button
              type="button"
              className="guide-close"
              aria-label="Hide the guide"
              onClick={() => {
                if (exhibit && mode !== "tour") setClosed(near);
                else setHidden(true);
                if (mode === "greeting") setMode("idle");
              }}
            >
              ×
            </button>
            {voice.supported && (
              <button
                type="button"
                className="guide-voice"
                aria-pressed={muted}
                aria-label={muted ? "Turn the guide's voice on" : "Mute the guide"}
                title={muted ? "Turn his voice back on (M)" : "Mute him until you turn it back on (M)"}
                onClick={toggleVoice}
              >
                {muted ? "🔊 Unmute" : "🔇 Mute"}
                <kbd>M</kbd>
              </button>
            )}
            <RobotHead size={30} talking />
            {mode === "tour" && spotlight && (
              <p className="guide-stop">
                Stop {spotlight.number} of {layout.exhibits.length}
              </p>
            )}
            {answer ? (
              <>
                <p className="guide-asked">You: {answer.q}</p>
                {answer.a ? (
                  <p className="guide-line">{answer.a}</p>
                ) : answer.notice ? (
                  <p className="guide-line">{answer.notice}</p>
                ) : (
                  <p className="guide-line guide-typing" aria-label="Thinking">
                    <span />
                    <span />
                    <span />
                  </p>
                )}
                <p className="guide-ai-note">AI guide · answers from {first}'s story · can make mistakes</p>
              </>
            ) : (
              <p className="guide-line">{line}</p>
            )}
            {!answer && spotlight?.entry.voyage?.projects?.length ? (
              <div className="guide-links">
                <h3>{spotlight.entry.voyage.projectsLabel ?? "Projects"}</h3>
                <ul>
                  {spotlight.entry.voyage.projects.map((p) => (
                    <li key={p.url}>
                      <a href={p.url} target="_blank" rel="noopener noreferrer">
                        {p.title} ↗
                      </a>
                      {p.note ? ` · ${p.note}` : ""}
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
            {atFinale && !answer && (
              <p className="guide-finale">
                Do you want to get your journey added!? Reach out to me
                {profile.email ? (
                  <>
                    {" "}
                    at <a href={`mailto:${profile.email}`}>{profile.email}</a>
                  </>
                ) : null}{" "}
                to get a hallway created for you!
              </p>
            )}
            {chat && AGENT_URL ? (
              <form
                className="guide-reply"
                onSubmit={(e) => {
                  e.preventDefault();
                  void ask();
                }}
              >
                <input
                  autoFocus
                  value={draft}
                  maxLength={600}
                  placeholder={`Ask about my time at ${chatEntry.org.split(",")[0]}, or anything on the walls`}
                  aria-label="Reply to the guide"
                  onChange={(e) => setDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Escape") setChat(false);
                  }}
                />
                <button type="submit" className="museum-btn primary" disabled={busy || !draft.trim()}>
                  Send
                </button>
                <button type="button" className="museum-btn" onClick={() => setChat(false)} aria-label="Close the reply box">
                  ×
                </button>
              </form>
            ) : (
              <div className="guide-actions">
                {mode === "greeting" && (
                  <>
                    <button type="button" className="museum-btn primary" onClick={startTour}>
                      Yes, show me around <kbd>Y</kbd>
                    </button>
                    <button type="button" className="museum-btn" onClick={() => setMode("idle")}>
                      I'll explore <kbd>E</kbd>
                    </button>
                  </>
                )}
                {mode === "tour" && (
                  <>
                    <button type="button" className="museum-btn" onClick={() => stepTour(-1)} disabled={tour === 0}>
                      ‹ Back <kbd>B</kbd>
                    </button>
                    {!atFinale && (
                      <button type="button" className="museum-btn primary" onClick={() => stepTour(1)}>
                        Next › <kbd>N</kbd>
                      </button>
                    )}
                    <button type="button" className="museum-btn" onClick={endTour}>
                      End tour <kbd>E</kbd>
                    </button>
                  </>
                )}
                {mode === "idle" && (
                  <button type="button" className="museum-btn" onClick={startTour}>
                    Take the tour <kbd>T</kbd>
                  </button>
                )}
                {AGENT_URL && (
                  <button type="button" className="museum-btn ghost" onClick={() => setChat(true)}>
                    💬 Reply <kbd>R</kbd>
                  </button>
                )}
              </div>
            )}
          </aside>
        </div>
      ) : full !== null ? null : (
        <button
          type="button"
          className="guide-pill"
          onClick={() => {
            setHidden(false);
            if (exhibit) setClosed(null);
            else if (mode === "idle") setMode("greeting");
          }}
        >
          <RobotHead size={30} /> Robot {first}
        </button>
      )}

      {full !== null && (
        <div className="museum-full-bar">
          <button type="button" className="museum-btn museum-exit-full" onClick={exitFull}>
            Exit full screen <kbd>Esc</kbd>
          </button>
          {voice.supported && (
            <button type="button" className="museum-btn museum-exit-full" aria-pressed={muted} onClick={toggleVoice}>
              {muted ? "🔊 Unmute" : "🔇 Mute"} <kbd>M</kbd>
            </button>
          )}
        </div>
      )}
      <StepArrows layout={layout} world={world} hidden={full !== null || chat} onStep={goStep} />
      <SkillsBar layout={layout} skills={skills} near={near} world={world} hidden={full !== null} />
      {big && <Lightbox photo={big} mediaUrl={mediaUrl} onClose={() => setBigPhoto(null)} />}
      {near === NEAR_MAP && mode !== "tour" && !chat && full === null && <p className="museum-hint">Click a stop on the map to walk to its exhibit, or anywhere else on it to see it full screen.</p>}
      {!walkedOnce && mode === "idle" && !chat && near !== NEAR_MAP && full === null && (
        <p className="museum-hint controls">
          {phone
            ? "Drag to look around. Tap an arrow or the floor to walk, or use the joystick."
            : "Drag to look around. Click an arrow at the bottom (or the floor) to walk, or use the arrow keys / W A S D."}
        </p>
      )}
      {phone && <Joystick joy={world.joy} />}
    </main>
  );

  /** No WebGL: the same exhibits as a page of cards, in order. */
  function renderFallback() {
    return (
      <main className="museum museum-flat">
        <TopBar
          left={
            <button type="button" className="topbar-btn" onClick={() => setParams({ view: "doors" })}>
              ← Doors
            </button>
          }
        />
        <header className="flat-head">
          <h1>The Museum of Journeys</h1>
          <p>This browser can't show the 3D museum, so here are its exhibits, in order.</p>
        </header>
        <div className="flat-list">
          {layout.exhibits.map((ex, i) => (
            <ReadingCard
              key={ex.entry.id}
              entry={ex.entry}
              number={ex.number}
              side={ex.side}
              skills={skills[i]}
              learnedTitle={learnedTitleFor(profile, ex.entry)}
              mediaUrl={mediaUrl}
            />
          ))}
        </div>
      </main>
    );
  }
}
