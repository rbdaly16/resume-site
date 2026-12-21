import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useProfile } from "../../app/ProfileContext";
import { CONTACT_ICONS, contactItems } from "../../components/contactLinks";
import { chronological } from "../../shared/dates";
import { displayName, firstName } from "../../shared/names";
import type { Entry } from "../../shared/schema";
import { ContentsMenu } from "./ContentsMenu";
import { CornerMap } from "./CornerMap";
import { GuidePicker, Journey } from "./journey/Journey";
import { guideById, saveGuide, savedGuide, type GuideId } from "./journey/guides";
import { ReaderGuide } from "./journey/ReadAloud";
import { layoutMap } from "./mapLayout";
import {
  AboutPage,
  BlankPage,
  ChapterInfoPage,
  ChapterPhotosPage,
  ChapterStoryPage,
  Cover,
  MapPage,
  MapSpreadPage,
  NextGoalsPage,
  NextStepsPage,
  PassionPage,
  SPREAD_MAP,
  learnedTitleFor,
} from "./pages";
import "./book.css";

type ChapterPage = { kind: "info" | "photos" | "story1" | "story2"; entry: Entry; chapter: number };

/*
 * The book is one list of pages:
 *   0 = cover, then the map ("The Journey": pages 1–2 as one spread on wide screens, just page 1
 *   on phones), then four pages per chapter: the logo and highlights, photos with the one thing
 *   learned, and the story across two pages. Four pages means every chapter opens on a left page.
 * Turning past the map greets the visitor and offers a guided tour (GuidePicker → Journey).
 * The table of contents lives in a side menu (ContentsMenu) rather than on a page.
 * On wide screens it shows two pages at a time ("spreads"): spread 0 is the closed cover,
 * spread s ≥ 1 is pages 2s-1 (left) and 2s (right). On phones it shows one page at a time.
 * A turn is drawn as a "leaf" with the old page on its front and the new one on its back.
 */

type Flip = { from: number; to: number; dir: 1 | -1 };

const FLIP_MS = 900;
const SINGLE_QUERY = "(max-width: 760px)";
const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function useSinglePage(): boolean {
  const [single, setSingle] = useState(() => window.matchMedia(SINGLE_QUERY).matches);
  useEffect(() => {
    const mq = window.matchMedia(SINGLE_QUERY);
    const on = () => setSingle(mq.matches);
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);
  return single;
}

export default function BookView() {
  const { profile, mediaUrl } = useProfile();
  const entries = useMemo(() => chronological(profile.entries), [profile.entries]);
  const single = useSinglePage();

  const title = profile.book?.title ?? displayName(profile);
  const subtitle = profile.book?.subtitle;
  const photoSrc = profile.book?.photo ?? profile.home?.portrait;
  const photo = photoSrc ? mediaUrl(photoSrc) : undefined;

  // Pages after the map: four per chapter, so each one opens on a left page.
  const chapterPages = useMemo(
    () =>
      entries.flatMap((entry, c): ChapterPage[] =>
        (["info", "photos", "story1", "story2"] as const).map((kind) => ({ kind, entry, chapter: c + 1 })),
      ),
    [entries],
  );
  // The pages before chapter 1: the cover and the map (one page on phones, a two-page spread otherwise).
  // About Me (two pages, if the profile has it), the map, the chapters, then Next Steps (two pages).
  const about = profile.book?.about;
  const nextSteps = profile.book?.nextSteps;
  const mapPage = about ? 3 : 1;
  const front = mapPage + (single ? 1 : 2); // first page of chapter 1
  const tail = front + chapterPages.length; // first page after the last chapter
  const pageCount = tail + (nextSteps ? 2 : 0);
  const lastPage = pageCount - 1;
  const pageOf = useCallback(
    (entry: Entry) => front + chapterPages.findIndex((p) => p.kind === "info" && p.entry.id === entry.id),
    [chapterPages, front],
  );
  const spreadLayout = useMemo(() => layoutMap(entries, SPREAD_MAP), [entries]);
  const [tocOpen, setTocOpen] = useState(false);
  // The monster who guides the tour and reads pages aloud (the runner until the visitor picks).
  const [guideId, setGuideId] = useState<GuideId>(() => savedGuide() ?? "runner");

  // `page` is where the reader is. Spreads and single pages are both worked out from it.
  const [page, setPage] = useState(0);
  const [flip, setFlip] = useState<Flip | null>(null);
  const [hoverId, setHoverId] = useState<string | null>(null);
  // "See the journey": first pick a guide, then walk the map stop by stop.
  const [journey, setJourney] = useState<"picking" | GuideId | null>(null);

  // A "location" is a spread index (wide) or a page index (phone).
  const locOf = useCallback((p: number) => (single ? p : Math.ceil(p / 2)), [single]);
  const pageAt = useCallback((loc: number) => (single ? loc : Math.max(0, loc * 2 - 1)), [single]);
  const lastLoc = locOf(lastPage);
  const loc = locOf(page);

  const goTo = useCallback(
    (targetPage: number) => {
      if (flip) return;
      const to = Math.max(0, Math.min(lastLoc, locOf(targetPage)));
      const from = locOf(page);
      if (to === from) return;
      if (reducedMotion()) {
        setPage(pageAt(to));
        return;
      }
      setFlip({ from, to, dir: to > from ? 1 : -1 });
    },
    [flip, lastLoc, locOf, page, pageAt],
  );

  const finishFlip = useCallback(() => {
    setFlip((f) => {
      if (f) setPage(pageAt(f.to));
      return null;
    });
  }, [pageAt]);

  // Safety net in case the animation end event never arrives (hidden tab, etc.).
  useEffect(() => {
    if (!flip) return;
    const t = window.setTimeout(finishFlip, FLIP_MS + 300);
    return () => window.clearTimeout(t);
  }, [flip, finishFlip]);

  // Turning past the map: the monsters say hello and offer the tour first.
  const onMap = loc === locOf(mapPage);
  const next = useCallback(() => {
    if (onMap && !flip) setJourney("picking");
    else goTo(pageAt(loc + 1));
  }, [onMap, flip, goTo, pageAt, loc]);
  const prev = useCallback(() => goTo(pageAt(loc - 1)), [goTo, pageAt, loc]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (journey) return; // the journey has its own keys
      if (e.target instanceof Element && e.target.closest("input, textarea, select, [contenteditable]")) return;
      if (e.key === "ArrowRight") next();
      else if (e.key === "ArrowLeft") prev();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [next, prev, journey]);

  const renderPage = (i: number, side: "left" | "right"): ReactNode => {
    if (i < 0 || i > lastPage) return <BlankPage key={`blank-${side}`} side={side} />;
    if (i === 0)
      return (
        <div key={0} className="book-page right book-cover-page">
          <Cover title={title} subtitle={subtitle} photo={photo} />
        </div>
      );
    if (about && i < mapPage)
      return i === 1 ? (
        <AboutPage key={i} about={about} photo={photo} name={title} folio={i} />
      ) : (
        <PassionPage key={i} about={about} folio={i} />
      );
    if (nextSteps && i >= tail)
      return i === tail ? (
        <NextStepsPage key={i} next={nextSteps} chapter={entries.length + 1} folio={i} />
      ) : (
        <NextGoalsPage
          key={i}
          next={nextSteps}
          folio={i}
          contacts={contactItems(profile)
            .filter((c) => c.kind !== "phone")
            .map((c) => ({ href: c.href, label: c.label, icon: CONTACT_ICONS[c.kind](18), external: c.external }))}
        />
      );
    if (i < front) {
      const mapProps = {
        entries,
        hoverId,
        onHover: setHoverId,
        onOpen: (e: Entry) => goTo(pageOf(e)),
        mediaUrl,
      };
      return single ? (
        <MapPage key={i} folio={i} {...mapProps} />
      ) : (
        <MapSpreadPage key={i} side={i === mapPage ? "left" : "right"} layout={spreadLayout} {...mapProps} />
      );
    }
    const p = chapterPages[i - front];
    if (p.kind === "info") return <ChapterInfoPage key={i} side={side} entry={p.entry} chapter={p.chapter} folio={i} mediaUrl={mediaUrl} />;
    if (p.kind === "photos")
      return <ChapterPhotosPage key={i} side={side} entry={p.entry} folio={i} mediaUrl={mediaUrl} learnedTitle={learnedTitleFor(profile, p.entry)} />;
    return <ChapterStoryPage key={i} side={side} entry={p.entry} folio={i} part={p.kind === "story1" ? 1 : 2} mediaUrl={mediaUrl} />;
  };

  // Which pages sit in each slot, and what's on the turning leaf.
  const leftOf = (s: number) => (s === 0 ? -1 : 2 * s - 1);
  const rightOf = (s: number) => 2 * s;
  let slots: ReactNode;
  let leaf: ReactNode = null;
  const onLeafEnd = (e: React.AnimationEvent) => e.target === e.currentTarget && finishFlip();

  if (single) {
    const shown = flip ? (flip.dir === 1 ? flip.to : flip.from) : page;
    slots = <div className="book-slot single">{renderPage(shown, "right")}</div>;
    if (flip) {
      const turning = flip.dir === 1 ? flip.from : flip.to;
      leaf = (
        <div className={`book-leaf single ${flip.dir === 1 ? "turn" : "unturn"}`} onAnimationEnd={onLeafEnd}>
          <div className="leaf-face front">{renderPage(turning, "right")}</div>
          <div className="leaf-face back">
            <BlankPage side="left" />
          </div>
        </div>
      );
    }
  } else {
    const s = flip ? null : loc;
    const leftPage = flip ? (flip.dir === 1 ? leftOf(flip.from) : leftOf(flip.to)) : leftOf(s!);
    const rightPage = flip ? (flip.dir === 1 ? rightOf(flip.to) : rightOf(flip.from)) : rightOf(s!);
    slots = (
      <>
        <div className="book-slot left">{leftPage >= 1 && renderPage(leftPage, "left")}</div>
        <div className="book-slot right">{renderPage(rightPage, "right")}</div>
      </>
    );
    if (flip) {
      const forward = flip.dir === 1;
      const front = forward ? rightOf(flip.from) : leftOf(flip.from);
      const back = forward ? leftOf(flip.to) : rightOf(flip.to);
      leaf = (
        <div className={`book-leaf ${forward ? "forward" : "backward"}`} onAnimationEnd={onLeafEnd}>
          <div className="leaf-face front">{renderPage(front, forward ? "right" : "left")}</div>
          <div className="leaf-face back">{renderPage(back, forward ? "left" : "right")}</div>
        </div>
      );
    }
  }

  const targetLoc = flip ? flip.to : loc;
  const closed = targetLoc === 0;

  // The corner map shows where the open pages take place (hidden on the cover and on the big map's spread).
  const visiblePages = single ? [pageAt(targetLoc)] : [leftOf(targetLoc), rightOf(targetLoc)];
  const onMapPages = visiblePages.some((i) => i >= mapPage && i < front);
  const onAboutPages = visiblePages.some((i) => i >= 1 && i < mapPage);
  const onNextPages = !!nextSteps && visiblePages.some((i) => i >= tail);
  const showCornerMap = !closed && !onMapPages && !onAboutPages && !onNextPages && !journey;
  const chapterEntryOf = (i: number) => (i >= front && i < tail ? chapterPages[i - front]?.entry : undefined);
  const showToc = !closed && !journey;
  const currentEntry = chapterEntryOf(visiblePages[0]) ?? chapterEntryOf(visiblePages[visiblePages.length - 1]);

  return (
    <ReaderGuide.Provider value={guideById(guideId)}>
    <div className={`book-desk${closed ? "" : " is-open"}${showToc && tocOpen ? " toc-open" : ""}`}>
      <BookTopBar pdf={profile.resumePdf ? mediaUrl(profile.resumePdf) : undefined} />

      {showToc && (
        <ContentsMenu
          open={tocOpen}
          onToggle={setTocOpen}
          entries={entries}
          currentId={currentEntry?.id ?? null}
          onMap={() => goTo(mapPage)}
          onMapHere={onMapPages}
          onAbout={about ? () => goTo(1) : undefined}
          onAboutHere={onAboutPages}
          onNext={nextSteps ? () => goTo(tail) : undefined}
          onNextHere={onNextPages}
          nextTitle={nextSteps?.title}
          hoverId={hoverId}
          onHover={setHoverId}
          onOpen={(e) => goTo(pageOf(e))}
          mediaUrl={mediaUrl}
        />
      )}

      {journey === "picking" && (
        <GuidePicker
          first={firstName(profile)}
          entries={entries}
          mediaUrl={mediaUrl}
          onOpenChapter={(e) => {
            setJourney(null);
            goTo(pageOf(e));
          }}
          onPick={(id) => {
            saveGuide(id);
            setGuideId(id);
            setJourney(id);
          }}
          onSkip={() => {
            setJourney(null);
            goTo(front);
          }}
          onCancel={() => setJourney(null)}
        />
      )}
      {journey && journey !== "picking" && (
        <Journey
          entries={entries}
          guide={guideById(journey)}
          mediaUrl={mediaUrl}
          onClose={(at) => {
            setJourney(null);
            setPage(pageAt(locOf(pageOf(at))));
          }}
          onOpenChapter={(e) => {
            setJourney(null);
            setPage(pageAt(locOf(pageOf(e))));
          }}
        />
      )}

      <main className="book-stage">
        <div
          className={`book${single ? " single" : ""}${closed ? " closed" : ""}${flip ? " flipping" : ""}${
            loc === 0 && !flip ? " at-cover" : ""
          }`}
          style={{ ["--flip-ms" as string]: `${FLIP_MS}ms` }}
          aria-live="polite"
        >
          <div className="book-pages">
            {slots}
            {leaf}
          </div>
        </div>

        <nav className="book-controls" aria-label="Book navigation">
          {closed ? (
            <button className="book-read" onClick={next} disabled={!!flip}>
              Read it
            </button>
          ) : (
            <>
              <button onClick={prev} disabled={!!flip}>
                {loc === 1 ? "Close" : "Previous"}
              </button>
              <button onClick={() => goTo(mapPage)} disabled={!!flip || targetLoc === locOf(mapPage)}>
                Map
              </button>
              <button onClick={next} disabled={!!flip || loc >= lastLoc}>
                Next
              </button>
            </>
          )}
        </nav>
      </main>

      {showCornerMap && (
        <CornerMap
          entries={entries}
          activeId={currentEntry?.id ?? hoverId}
          mediaUrl={mediaUrl}
          onPick={(e) => goTo(pageOf(e))}
        />
      )}
    </div>
    </ReaderGuide.Provider>
  );
}

/** Top-right corner: a Contact menu (email, LinkedIn, GitHub) and the PDF résumé. */
function BookTopBar({ pdf }: { pdf?: string }) {
  const { profile } = useProfile();
  const items = contactItems(profile).filter((i) => i.kind !== "phone");
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div className="book-topbar">
      {items.length > 0 && (
        <div className="book-contact" ref={ref}>
          <button className="book-top-button" aria-expanded={open} aria-haspopup="menu" onClick={() => setOpen((o) => !o)}>
            Contact
          </button>
          {open && (
            <ul className="book-contact-menu" role="menu">
              {items.map((item) => (
                <li key={item.href} role="none">
                  <a
                    role="menuitem"
                    href={item.href}
                    {...(item.external ? { target: "_blank", rel: "noreferrer" } : {})}
                    onClick={() => setOpen(false)}
                  >
                    <span className="book-contact-icon">{CONTACT_ICONS[item.kind](22)}</span>
                    <span>
                      <span className="book-contact-label">{item.label}</span>
                      <span className="book-contact-desc">{item.description}</span>
                    </span>
                  </a>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
      {pdf && (
        <a className="book-top-button" href={pdf} target="_blank" rel="noreferrer">
          View PDF
        </a>
      )}
    </div>
  );
}
