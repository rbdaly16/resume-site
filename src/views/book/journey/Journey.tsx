import { useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { formatRange } from "../../../shared/dates";
import type { Entry } from "../../../shared/schema";
import { BookMap } from "../BookMap";
import { MapExpandButton, MapOverlay } from "../CornerMap";
import { MAP_H, MAP_W, layoutMap, legPoints } from "../mapLayout";
import { OrgBadge } from "../OrgBadge";
import { Page, learnedTitleFor, storyText } from "../pages";
import { ReaderGuide } from "./ReadAloud";
import { ExperienceFinder } from "./ExperienceFinder";
import { GUIDES, GuideMonster, savedGuide, type Guide, type GuideId } from "./guides";
import { AGENT_URL, type ChatTurn } from "./askGuide";
import { GuideChat } from "./GuideChat";
import { useProfile } from "../../../app/ProfileContext";
import { firstName } from "../../../shared/names";
import "./journey.css";

type MediaUrl = (src: string) => string;
type Pt = [number, number];

const GROW_MS = 650; // map growing to the middle / shrinking to the corner (matches journey.css)
const WALKER = 46; // the monster's size in map units (the map is 400 wide)
const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/* ───────────── Picking a guide ───────────── */

/** "Hobby one, hobby two, and hobby three" */
function listOf(items: string[]): string {
  return items.length < 3 ? items.join(" and ") : `${items.slice(0, -1).join(", ")}, and ${items[items.length - 1]}`;
}

/**
 * Turning the page past the map: the monsters pop up and say hello, and the visitor picks one
 * to walk them through the journey (or skips straight to chapter 1).
 */
export function GuidePicker({
  first,
  entries,
  mediaUrl,
  onPick,
  onSkip,
  onCancel,
  onOpenChapter,
}: {
  first: string;
  entries: Entry[];
  mediaUrl: MediaUrl;
  onPick: (id: GuideId) => void;
  onSkip: () => void;
  onCancel: () => void;
  /** From "Does he have experience with…?": go straight to a chapter. */
  onOpenChapter: (entry: Entry) => void;
}) {
  const last = savedGuide();
  const reader = useContext(ReaderGuide);
  const firstButton = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    firstButton.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onCancel();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onCancel]);

  return (
    <div className="guide-picker" role="dialog" aria-modal="true" aria-labelledby="guide-picker-title" onClick={onCancel}>
      <div className="guide-picker-card" onClick={(e) => e.stopPropagation()}>
        <p id="guide-picker-title" className="guide-hello">
          Hi! I'm {first} and I enjoy {listOf(GUIDES.map((g) => g.hobby))}. Choose one of my avatars to show you around!
        </p>
        <div className="guide-options">
          {GUIDES.map((g, i) => (
            <button
              key={g.id}
              ref={i === 0 ? firstButton : undefined}
              className={`guide-option${last === g.id ? " last" : ""}`}
              style={{ animationDelay: `${120 + i * 110}ms` }}
              onClick={() => onPick(g.id)}
            >
              <GuideMonster guide={g} size={112} />
              <strong>{g.name}</strong>
              <span>{g.blurb}</span>
            </button>
          ))}
        </div>
        <ExperienceFinder entries={entries} guide={reader} mediaUrl={mediaUrl} onOpen={onOpenChapter} />
        <button className="guide-cancel" onClick={onSkip}>
          Skip the tour and start reading
        </button>
      </div>
    </div>
  );
}

/* ───────────── The journey ───────────── */

function pathLength(pts: Pt[]) {
  let n = 0;
  for (let i = 1; i < pts.length; i++) n += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
  return n;
}

/**
 * The monster walks the route to each stop. On arrival the map shrinks to the corner and the book
 * opens across the screen: what happened there on the left, photos on the right, and always
 * "Something I learned" at the bottom right.
 */
export function Journey({
  entries,
  guide,
  mediaUrl,
  onClose,
  onOpenChapter,
}: {
  entries: Entry[];
  guide: Guide;
  mediaUrl: MediaUrl;
  /** Leaving the tour; the book opens at the stop the visitor was on. */
  onClose: (at: Entry) => void;
  onOpenChapter: (entry: Entry) => void;
}) {
  const layout = useMemo(() => layoutMap(entries), [entries]);
  const [stop, setStop] = useState(0);
  const [heading, setHeading] = useState<number | null>(0); // where the monster is walking to, if it's walking
  const [started, setStarted] = useState(false); // false until the first stop is reached
  const [bigMap, setBigMap] = useState(false);
  // "Ask the guide" chat; the conversation carries over from stop to stop.
  const { profile } = useProfile();
  const [chatOpen, setChatOpen] = useState(false);
  const [chat, setChat] = useState<ChatTurn[]>([]);

  const walker = useRef<SVGGElement>(null);
  const facing = useRef<SVGGElement>(null);
  const pos = useRef<Pt>([MAP_W / 2, MAP_H - 14]);
  const at = useRef<number | null>(null); // the stop the monster is standing on
  const alive = useRef(true);
  const busy = useRef(false);

  const place = useCallback((p: Pt, dx = 0) => {
    pos.current = p;
    walker.current?.setAttribute("transform", `translate(${p[0] - WALKER / 2} ${p[1] - WALKER * 0.95}) scale(${WALKER / 100})`);
    if (dx) facing.current?.setAttribute("transform", dx < 0 ? "translate(100 0) scale(-1 1)" : "");
  }, []);

  const animate = useCallback(
    (pts: Pt[]) =>
      new Promise<void>((resolve) => {
        if (reducedMotion() || pts.length < 2) {
          place(pts[pts.length - 1]);
          resolve();
          return;
        }
        const total = pathLength(pts);
        const ms = Math.min(3400, Math.max(1100, total * 9));
        const t0 = performance.now();
        let seg = 1;
        let walked = 0;
        const tick = (now: number) => {
          if (!alive.current) return resolve();
          const want = Math.min(1, (now - t0) / ms) * total;
          while (seg < pts.length - 1 && walked + Math.hypot(pts[seg][0] - pts[seg - 1][0], pts[seg][1] - pts[seg - 1][1]) < want) {
            walked += Math.hypot(pts[seg][0] - pts[seg - 1][0], pts[seg][1] - pts[seg - 1][1]);
            seg++;
          }
          const [a, b] = [pts[seg - 1], pts[seg]];
          const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
          const t = Math.min(1, (want - walked) / len);
          place([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], b[0] - a[0]);
          if (want >= total) resolve();
          else requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      }),
    [place],
  );

  const sleep = (ms: number) => new Promise((r) => setTimeout(r, reducedMotion() ? 0 : ms));

  /** Walk to stop `to`, following the route through every stop in between. */
  const walkTo = useCallback(
    async (to: number, growFirst: boolean) => {
      if (busy.current || to < 0 || to >= entries.length) return;
      busy.current = true;
      setHeading(to);
      if (growFirst) await sleep(GROW_MS);
      const from = at.current;
      let pts: Pt[];
      if (from === null) {
        const target = layout.projection([entries[to].location.lng, entries[to].location.lat]) ?? [MAP_W / 2, MAP_H / 2];
        pts = [pos.current, [target[0], target[1]]];
      } else {
        pts = [];
        const step = to > from ? 1 : -1;
        for (let i = from; i !== to; i += step) pts.push(...legPoints(layout.projection, entries[i], entries[i + step]));
      }
      await animate(pts);
      if (!alive.current) return;
      at.current = to;
      await sleep(250);
      setStop(to);
      setStarted(true);
      setHeading(null);
      await sleep(GROW_MS);
      busy.current = false;
    },
    [animate, entries, layout],
  );

  // Arrive: drop in and head for the first stop.
  useEffect(() => {
    alive.current = true;
    place(pos.current, 1);
    const t = setTimeout(() => walkTo(0, false), reducedMotion() ? 0 : 500);
    return () => {
      alive.current = false;
      clearTimeout(t);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const walking = heading !== null;
  const last = entries.length - 1;
  const close = useCallback(() => onClose(entries[stop]), [onClose, entries, stop]);
  const next = useCallback(() => (stop >= last ? close() : walkTo(stop + 1, true)), [stop, last, close, walkTo]);
  const prev = useCallback(() => walkTo(stop - 1, true), [stop, walkTo]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (bigMap || chatOpen) return; // the map and the chat handle their own keys
      if (e.target instanceof Element && e.target.closest("input, textarea")) return;
      if (e.key === "Escape") close();
      else if (busy.current) return;
      else if (e.key === "ArrowRight") next();
      else if (e.key === "ArrowLeft") prev();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [next, prev, close, bigMap, chatOpen]);

  // A new stop starts at the top of its pages.
  const bookRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    bookRef.current?.querySelectorAll(".book-page-inner").forEach((el) => (el.scrollTop = 0));
    bookRef.current?.scrollTo?.({ top: 0 });
  }, [stop]);

  const entry = entries[stop];
  const target = heading !== null ? entries[heading] : null;

  return (
    <ReaderGuide.Provider value={guide}>
    <div className={`journey${walking ? " walking" : " reading"}${started ? " started" : ""}`}>
      <button className="journey-back" onClick={close} aria-label="Back to the book">
        Back<span className="journey-back-long"> to the book</span>
      </button>

      <div className="journey-book" ref={bookRef} aria-live="polite" aria-hidden={walking}>
        <div className="journey-slot left">
          <StopInfoPage
            entry={entry}
            n={stop + 1}
            total={entries.length}
            mediaUrl={mediaUrl}
            onOpenChapter={onOpenChapter}
            onAsk={AGENT_URL ? () => setChatOpen(true) : undefined}
            guide={guide}
            first={firstName(profile)}
          />
        </div>
        <div className="journey-slot right">
          <StopPhotosPage entry={entry} mediaUrl={mediaUrl} learnedTitle={learnedTitleFor(profile, entry)} />
        </div>
      </div>

      <div className="journey-map" aria-label="Journey map">
        <BookMap
          entries={entries}
          layout={layout}
          activeId={(target ?? entry).id}
          mediaUrl={mediaUrl}
          onOpen={(e) => !busy.current && walkTo(entries.indexOf(e), true)}
          overlay={
            <g ref={walker} className="journey-walker">
              <g ref={facing}>
                <ellipse cx="50" cy="97" rx="26" ry="5" fill="rgba(0,0,0,0.25)" />
                <g className="journey-hop">
                  <GuideMonster guide={guide} asGroup />
                </g>
              </g>
            </g>
          }
        />
        {!walking && <MapExpandButton onClick={() => setBigMap(true)} />}
      </div>

      {chatOpen && !walking && (
        <GuideChat
          handle={profile.handle}
          guide={guide}
          entry={entry}
          first={firstName(profile)}
          email={profile.email}
          turns={chat}
          setTurns={setChat}
          onClose={() => setChatOpen(false)}
        />
      )}

      {bigMap && (
        <MapOverlay
          entries={entries}
          layout={layout}
          activeId={entry.id}
          mediaUrl={mediaUrl}
          onPick={(e) => walkTo(entries.indexOf(e), true)}
          onClose={() => setBigMap(false)}
        />
      )}

      {walking && target && (
        <p className="journey-status">
          {guide.name} is heading to <strong>{target.location.label}</strong>
        </p>
      )}

      <nav className="journey-controls" aria-label="Journey">
        <button onClick={prev} disabled={walking || stop === 0}>
          Previous stop
        </button>
        <span className="journey-count">
          Stop {stop + 1} of {entries.length}
        </span>
        <button onClick={next} disabled={walking}>
          {stop >= last ? "Finish" : "Next stop"}
        </button>
      </nav>
    </div>
    </ReaderGuide.Provider>
  );
}

/* ───────────── The two pages of a stop ───────────── */

function StopInfoPage({
  entry,
  n,
  total,
  mediaUrl,
  onOpenChapter,
  onAsk,
  guide,
  first,
}: {
  entry: Entry;
  n: number;
  total: number;
  mediaUrl: MediaUrl;
  onOpenChapter: (e: Entry) => void;
  onAsk?: () => void;
  guide: Guide;
  first: string;
}) {
  const links = entry.media.filter((m) => m.type !== "image");
  return (
    <Page side="left" className="journey-page journey-info" story={storyText(entry)}>
      <p className="book-chapter-num">
        Stop {n} of {total}
      </p>
      <div className="journey-head">
        <OrgBadge entry={entry} size={64} mediaUrl={mediaUrl} />
        <div>
          <h2 className="book-chapter-org">{entry.org}</h2>
          <p className="book-chapter-role">{entry.title}</p>
          <p className="book-chapter-meta">
            {entry.location.label} · {formatRange(entry)}
          </p>
        </div>
      </div>
      {entry.summary && <p className="book-chapter-summary">{entry.summary}</p>}
      {entry.bullets.length > 0 && (
        <>
          <h3 className="book-subhead">Highlights</h3>
          <ul className="book-bullets">
            {entry.bullets.map((b) => (
              <li key={b.id}>{b.text}</li>
            ))}
          </ul>
        </>
      )}
      {links.length > 0 && (
        <>
          <h3 className="book-subhead">Read more</h3>
          <ul className="journey-links">
            {links.map((m) => (
              <li key={m.id}>
                <a href={mediaUrl(m.src)} target="_blank" rel="noopener noreferrer">
                  {m.caption ?? m.src}
                </a>
              </li>
            ))}
          </ul>
        </>
      )}
      <div className="journey-actions">
        {onAsk && (
          <button className="journey-ask" onClick={onAsk}>
            <GuideMonster guide={guide} size={30} />
            Ask {first}
          </button>
        )}
        <button className="journey-chapter-link" onClick={() => onOpenChapter(entry)}>
          Read the full chapter
        </button>
      </div>
    </Page>
  );
}

function StopPhotosPage({ entry, mediaUrl, learnedTitle }: { entry: Entry; mediaUrl: MediaUrl; learnedTitle: string }) {
  const photos = entry.media.filter((m) => m.type === "image");
  return (
    <Page side="right" className="journey-page journey-photos-page">
      {photos.length > 0 ? (
        <div className={`journey-photos n-${Math.min(photos.length, 4)}`}>
          {photos.map((m) => (
            <a key={m.id} className="journey-photo" href={mediaUrl(m.src)} target="_blank" rel="noopener noreferrer">
              <img src={mediaUrl(m.src)} alt={m.caption ?? ""} />
              {m.caption && <span>{m.caption}</span>}
            </a>
          ))}
        </div>
      ) : (
        <div className="journey-postcard">
          <span className="journey-postcard-greeting">Greetings from</span>
          <strong>{entry.location.label}</strong>
          <span className="journey-postcard-years">{formatRange(entry, true)}</span>
        </div>
      )}
      {entry.learned && (
        <div className="journey-learned-row">
          <div className="journey-learned">
            <h3>{learnedTitle}</h3>
            <p>{entry.learned}</p>
          </div>
          <span className="journey-map-spacer" aria-hidden />
        </div>
      )}
    </Page>
  );
}
