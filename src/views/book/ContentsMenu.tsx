import { useContext, useEffect } from "react";
import { ExperienceFinder } from "./journey/ExperienceFinder";
import { ReaderGuide } from "./journey/ReadAloud";
import type { Entry } from "../../shared/schema";
import { OrgBadge } from "./OrgBadge";
import { yearsOf } from "./pages";

/**
 * The table of contents as a side menu on the left, shown once the book is open.
 * On wide screens it sits beside the book; on narrower ones it slides over it.
 */
export function ContentsMenu({
  open,
  onToggle,
  entries,
  currentId,
  onMap,
  onMapHere,
  onAbout,
  onAboutHere,
  onNext,
  onNextHere,
  nextTitle,
  hoverId,
  onHover,
  onOpen,
  mediaUrl,
}: {
  open: boolean;
  onToggle: (open: boolean) => void;
  entries: Entry[];
  currentId: string | null;
  onMap: () => void;
  onMapHere: boolean;
  onAbout?: () => void;
  onAboutHere: boolean;
  onNext?: () => void;
  onNextHere: boolean;
  nextTitle?: string;
  hoverId: string | null;
  onHover: (id: string | null) => void;
  onOpen: (entry: Entry) => void;
  mediaUrl: (src: string) => string;
}) {
  const guide = useContext(ReaderGuide);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onToggle(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onToggle]);

  // Where the menu slides over the book, picking a chapter also closes it.
  const closeIfOverlay = () => {
    if (!window.matchMedia(WIDE_QUERY).matches) onToggle(false);
  };

  return (
    <>
      <button
        className={`contents-tab${open ? " hidden" : ""}`}
        onClick={() => onToggle(true)}
        aria-expanded={open}
        aria-controls="contents-menu"
        tabIndex={open ? -1 : 0}
      >
        <MenuIcon /> Contents
      </button>
      {open && <div className="contents-scrim" onClick={() => onToggle(false)} aria-hidden />}
      <aside id="contents-menu" className={`contents-menu${open ? " open" : ""}`} aria-label="Table of contents" inert={!open || undefined}>
        <header className="contents-head">
          <h2>Contents</h2>
          <button className="contents-close" onClick={() => onToggle(false)} aria-label="Hide contents">
            Hide
          </button>
        </header>
        <ExperienceFinder
          compact
          entries={entries}
          guide={guide}
          mediaUrl={mediaUrl}
          onOpen={(e) => {
            onOpen(e);
            closeIfOverlay();
          }}
        />
        {onAbout && (
          <button
            className={`contents-map contents-about${onAboutHere ? " current" : ""}`}
            onClick={() => {
              onAbout();
              closeIfOverlay();
            }}
            aria-current={onAboutHere ? "page" : undefined}
          >
            <span className="contents-map-title">About Me</span>
            <span className="contents-map-sub">My passion and focus</span>
          </button>
        )}
        <button
          className={`contents-map${onMapHere ? " current" : ""}`}
          onClick={() => {
            onMap();
            closeIfOverlay();
          }}
          aria-current={onMapHere ? "page" : undefined}
        >
          <span className="contents-map-title">The Journey</span>
          <span className="contents-map-sub">A map of every stop</span>
        </button>
        <ol className="book-toc contents-list">
          {entries.map((entry, i) => (
            <li key={entry.id}>
              <button
                className={`book-toc-row${hoverId === entry.id ? " hover" : ""}${currentId === entry.id ? " current" : ""}`}
                aria-current={currentId === entry.id ? "page" : undefined}
                onClick={() => {
                  onOpen(entry);
                  closeIfOverlay();
                }}
                onMouseEnter={() => onHover(entry.id)}
                onMouseLeave={() => onHover(null)}
                onFocus={() => onHover(entry.id)}
                onBlur={() => onHover(null)}
              >
                <OrgBadge entry={entry} size={34} mediaUrl={mediaUrl} />
                <span className="book-toc-text">
                  <span className="book-toc-org">
                    <span className="book-toc-num">{i + 1}.</span> {entry.org}
                  </span>
                  <span className="book-toc-sub">{entry.title}</span>
                  <span className="contents-when">
                    {yearsOf(entry)} · {entry.location.label}
                  </span>
                </span>
              </button>
            </li>
          ))}
          {onNext && (
            <li>
              <button
                className={`book-toc-row contents-next${onNextHere ? " current" : ""}`}
                aria-current={onNextHere ? "page" : undefined}
                onClick={() => {
                  onNext();
                  closeIfOverlay();
                }}
              >
                <span className="contents-next-seal" aria-hidden>
                  ✦
                </span>
                <span className="book-toc-text">
                  <span className="book-toc-org">
                    <span className="book-toc-num">{entries.length + 1}.</span> {nextTitle ?? "Next Steps"}
                  </span>
                  <span className="book-toc-sub">Where I hope to go</span>
                </span>
              </button>
            </li>
          )}
        </ol>
      </aside>
    </>
  );
}

/** Wide enough to keep the menu beside the book rather than over it. */
export const WIDE_QUERY = "(min-width: 1280px)";

function MenuIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden>
      <path d="M2 4h12M2 8h12M2 12h12" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}
