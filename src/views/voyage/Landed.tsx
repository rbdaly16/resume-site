import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Credit } from "../../components/Credit";
import { formatRange } from "../../shared/dates";
import type { Entry } from "../../shared/schema";
import { Astronaut, Spaceship } from "./art";
import { LandmarkArt } from "./landmarks";
import { landmarkFor, metricsOf } from "./voyage";

/** A bullet with its numbers in bold, the way a résumé reads. */
export function withBoldNumbers(text: string): ReactNode[] {
  const marks = metricsOf(text, 10).map((m) => m.display);
  if (!marks.length) return [text];
  const escaped = marks.map((m) => m.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  return text
    .split(new RegExp(`(${escaped.join("|")})`))
    .map((part, i) =>
      marks.includes(part) ? <strong key={i}>{part}</strong> : part,
    );
}

/** A parchment scroll with rollers top and bottom. */
function Scroll({
  className,
  label,
  children,
}: {
  className: string;
  label: string;
  children: ReactNode;
}) {
  return (
    <article className={`scroll ${className}`} aria-label={label}>
      <span className="scroll-roller top" aria-hidden />
      <div className="scroll-body">{children}</div>
      <span className="scroll-roller bottom" aria-hidden />
    </article>
  );
}

/** All of the stop's photos at once, side by side in hologram frames. Click one to see it full size. */
function Photos({
  entry,
  mediaUrl,
}: {
  entry: Entry;
  mediaUrl: (src: string) => string;
}) {
  const photos = entry.media.filter((m) => m.type === "image");
  const [big, setBig] = useState<number | null>(null);
  useEffect(() => {
    if (big === null) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setBig(null);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [big]);
  if (!photos.length) return null;
  const open = big === null ? null : photos[big];
  return (
    <>
      <div
        className={`landed-photos ${photos.length === 1 ? "one" : ""}`}
        style={{ "--n": photos.length } as CSSProperties}
      >
        {photos.map((photo, i) => (
          <figure key={photo.src} className="landed-photo">
            <button
              type="button"
              className="landed-photo-frame"
              onClick={() => setBig(i)}
              aria-label={`Enlarge photo: ${photo.caption ?? "photo"}`}
            >
              <img src={mediaUrl(photo.src)} alt={photo.caption ?? ""} />
            </button>
            {photo.caption && (
              <figcaption>
                <span className="landed-photo-caption">{photo.caption}</span>
                <Credit photo={photo} />
              </figcaption>
            )}
          </figure>
        ))}
      </div>
      {open &&
        createPortal(
          <div
            className="photo-lightbox"
            role="dialog"
            aria-label={open.caption ?? "Photo"}
            onClick={() => setBig(null)}
          >
            <figure onClick={(e) => e.stopPropagation()}>
              <img src={mediaUrl(open.src)} alt={open.caption ?? ""} />
              {open.caption && (
                <figcaption>
                  {open.caption}
                  <Credit photo={open} />
                </figcaption>
              )}
            </figure>
            <button
              type="button"
              className="topbar-btn photo-lightbox-close"
              onClick={() => setBig(null)}
            >
              Close
            </button>
          </div>,
          document.body,
        )}
    </>
  );
}

/**
 * On the ground at a stop, all on one screen: the parked ship and the place's landmark in the
 * middle, the title and skills gained on a scroll to the left, the highlights on a scroll to the right.
 */
export function Landed({
  entry,
  skills,
  learnedTitle,
  mediaUrl,
}: {
  entry: Entry;
  /** Skills first gained here (ones from earlier stops aren't repeated). */
  skills: string[];
  learnedTitle: string;
  mediaUrl: (src: string) => string;
}) {
  const landmark = landmarkFor(entry);
  const sky = entry.voyage?.sky ?? "#6d7fb8";

  return (
    <div className="landed" style={{ "--sky": sky } as CSSProperties}>
      <div className="landed-sky" />
      <div className="landed-far" />
      <div className="landed-near-hills" />
      <div className="landed-ground" />

      <div className="landed-stage">
        <Scroll className="scroll-left" label="Where and what">
          <p className="scroll-kicker">{entry.location.label}</p>
          <h2 className="scroll-title">{entry.title}</h2>
          <p className="scroll-org">
            {entry.logo && (
              <img className="scroll-logo" src={mediaUrl(entry.logo)} alt="" />
            )}
            <span>{entry.org}</span>
          </p>
          <p className="scroll-dates">{formatRange(entry)}</p>
          {skills.length > 0 && (
            <>
              <h3 className="scroll-heading">Skills gained</h3>
              <ul className="scroll-skills">
                {skills.map((s) => (
                  <li key={s}>
                    <strong>{s}</strong>
                  </li>
                ))}
              </ul>
            </>
          )}
          {entry.learned && (
            <>
              <h3 className="scroll-heading">{learnedTitle}</h3>
              <p className="scroll-learned">{entry.learned}</p>
            </>
          )}
        </Scroll>

        <div className="landed-center">
          <Photos entry={entry} mediaUrl={mediaUrl} />
          <div className="landed-scene">
            <div className="landed-ship">
              <Spaceship withPilot={false} />
            </div>
            <div className="landed-astronaut">
              <Astronaut walking={false} facing={1} size={44} />
            </div>
            <div className="landed-landmark">
              <LandmarkArt kind={landmark.kind} label={landmark.label} />
            </div>
          </div>
        </div>

        <Scroll className="scroll-right" label="Highlights">
          <h3 className="scroll-heading">What I did</h3>
          <ul className="scroll-bullets">
            {entry.voyage?.highlights?.map((h) => (
              <li key={h}>{withBoldNumbers(h)}</li>
            ))}
            {entry.bullets.map((b) => (
              <li key={b.id}>{withBoldNumbers(b.text)}</li>
            ))}
          </ul>
        </Scroll>
      </div>
    </div>
  );
}
