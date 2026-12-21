import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import { kindInfo } from "../../shared/entryKinds";
import type { Entry, ShowcaseItem } from "../../shared/schema";

const AUTOPLAY_MS = 6500;
const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * The big sliding showcase: one slide per skill, centred with its neighbours peeking in.
 * Swipes and scrolls natively (CSS scroll-snap); autoplays until the visitor interacts.
 */
export function Showcase({
  items,
  entries,
  mediaUrl,
  onReadStory,
}: {
  items: ShowcaseItem[];
  entries: Entry[];
  mediaUrl: (src: string) => string;
  onReadStory: (entry: Entry) => void;
}) {
  const trackRef = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);
  const [stopped, setStopped] = useState(() => reducedMotion());

  const goTo = useCallback((i: number, smooth = true) => {
    const track = trackRef.current;
    const slide = track?.children[i] as HTMLElement | undefined;
    if (!track || !slide) return;
    track.scrollTo({
      left: slide.offsetLeft - (track.clientWidth - slide.clientWidth) / 2,
      behavior: smooth && !reducedMotion() ? "smooth" : "auto",
    });
  }, []);

  // Work out which slide is centred as the track scrolls (by swipe, wheel or button).
  useEffect(() => {
    const track = trackRef.current;
    if (!track) return;
    let frame = 0;
    const onScroll = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const centre = track.scrollLeft + track.clientWidth / 2;
        let best = 0;
        let bestDist = Infinity;
        Array.from(track.children).forEach((el, i) => {
          const s = el as HTMLElement;
          const dist = Math.abs(s.offsetLeft + s.clientWidth / 2 - centre);
          if (dist < bestDist) [best, bestDist] = [i, dist];
        });
        setActive(best);
      });
    };
    track.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      track.removeEventListener("scroll", onScroll);
      cancelAnimationFrame(frame);
    };
  }, []);

  // Keep the active slide centred when the window resizes.
  useEffect(() => {
    const onResize = () => goTo(active, false);
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [active, goTo]);

  // Autoplay. Stops for good once the visitor takes control; pauses while hovered or focused.
  useEffect(() => {
    if (stopped || paused || items.length < 2) return;
    const t = window.setTimeout(() => goTo((active + 1) % items.length), AUTOPLAY_MS);
    return () => window.clearTimeout(t);
  }, [active, paused, stopped, items.length, goTo]);

  const choose = (i: number) => {
    setStopped(true);
    goTo((i + items.length) % items.length);
  };

  if (!items.length) return null;

  return (
    <div
      className="showcase"
      role="region"
      aria-roledescription="carousel"
      aria-label="Selected work"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
      onKeyDown={(e) => {
        if (e.key === "ArrowRight") choose(active + 1);
        if (e.key === "ArrowLeft") choose(active - 1);
      }}
    >
      <div className="showcase-stage">
        <div className="showcase-track" ref={trackRef} onPointerDown={() => setStopped(true)} onWheel={(e) => Math.abs(e.deltaX) > 4 && setStopped(true)}>
          {items.map((item, i) => (
            <Slide
              key={item.id}
              item={item}
              index={i}
              total={items.length}
              active={i === active}
              entry={entries.find((e) => e.id === item.entryId)}
              mediaUrl={mediaUrl}
              onReadStory={onReadStory}
              onFocusSlide={() => i !== active && choose(i)}
            />
          ))}
        </div>
        <button className="showcase-arrow prev" onClick={() => choose(active - 1)} aria-label="Previous slide">‹</button>
        <button className="showcase-arrow next" onClick={() => choose(active + 1)} aria-label="Next slide">›</button>
      </div>

      <div className="showcase-tabs" role="tablist" aria-label="Choose a slide">
        {items.map((item, i) => (
          <button
            key={item.id}
            role="tab"
            aria-selected={i === active}
            className={i === active ? "active" : ""}
            onClick={() => choose(i)}
          >
            <span className="showcase-tab-num">{String(i + 1).padStart(2, "0")}</span>
            <span className="showcase-tab-label">{item.skill}</span>
            <span className="showcase-tab-bar">
              {i === active && (
                <span
                  key={`${active}-${stopped}`}
                  className={`showcase-tab-fill${stopped ? " full" : ""}${paused ? " paused" : ""}`}
                  style={{ animationDuration: `${AUTOPLAY_MS}ms` }}
                />
              )}
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}

function Slide({
  item,
  index,
  total,
  active,
  entry,
  mediaUrl,
  onReadStory,
  onFocusSlide,
}: {
  item: ShowcaseItem;
  index: number;
  total: number;
  active: boolean;
  entry: Entry | undefined;
  mediaUrl: (src: string) => string;
  onReadStory: (entry: Entry) => void;
  onFocusSlide: () => void;
}) {
  const kind = entry ? kindInfo(entry.kind) : null;
  const tint = kind?.color ?? "var(--accent)";
  return (
    <article
      className={`showcase-slide${active ? " active" : ""}`}
      role="group"
      aria-roledescription="slide"
      aria-label={`${index + 1} of ${total}: ${item.skill}`}
      style={{ "--tint": tint } as CSSProperties}
      onClick={onFocusSlide}
    >
      {item.image ? (
        <img className="showcase-img" src={mediaUrl(item.image)} alt={item.imageAlt ?? item.project} loading={index < 2 ? "eager" : "lazy"} />
      ) : (
        <div className="showcase-placeholder" aria-hidden>
          <span className="showcase-placeholder-icon">{kind?.emoji ?? "✨"}</span>
          <span className="showcase-placeholder-note">Photo coming soon</span>
        </div>
      )}
      <div className="showcase-caption">
        <p className="showcase-eyebrow">
          {String(index + 1).padStart(2, "0")} <span aria-hidden>—</span> {item.project}
        </p>
        <h3>{item.skill}</h3>
        {item.description && <p className="showcase-desc">{item.description}</p>}
        <div className="showcase-actions">
          {item.link && (
            <a className="button" href={item.link.url} target="_blank" rel="noreferrer" tabIndex={active ? 0 : -1}>
              {item.link.label}
            </a>
          )}
          {entry && (
            <button className={item.link ? "button ghost" : "button"} onClick={() => onReadStory(entry)} tabIndex={active ? 0 : -1}>
              Read the story
            </button>
          )}
        </div>
      </div>
    </article>
  );
}
