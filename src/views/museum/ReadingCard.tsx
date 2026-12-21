import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { formatRange } from "../../shared/dates";
import type { Entry } from "../../shared/schema";
import { Credit } from "../../components/Credit";
import { withBoldNumbers } from "../voyage/Landed";
import { drawChart } from "./draw";

/** One line per photo that needs crediting, for the plaque on the wall. */
export function plaqueLines(entry: Entry): string[] {
  return entry.media
    .filter((m) => m.type === "image" && (m.license || m.credit))
    .map((m) => [m.caption, [m.credit, m.license].filter(Boolean).join(", "), m.sourceUrl?.includes("wikimedia.org") ? "Wikimedia Commons" : null].filter(Boolean).join(" — "));
}

type Media = Entry["media"][number];

/** A photo shown big over everything, with its caption and credit. Escape or a click closes it. */
export function Lightbox({ photo, mediaUrl, onClose }: { photo: Media; mediaUrl: (src: string) => string; onClose: () => void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.stopPropagation();
      onClose();
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [onClose]);
  return createPortal(
    <div className="museum-lightbox" role="dialog" aria-label={photo.caption ?? "Photo"} onClick={onClose}>
      <figure onClick={(e) => e.stopPropagation()}>
        <img src={mediaUrl(photo.full ?? photo.src)} alt={photo.caption ?? ""} />
        <figcaption>
          {photo.caption}
          <Credit photo={photo} />
        </figcaption>
      </figure>
      <button type="button" className="museum-btn museum-lightbox-close" onClick={onClose}>
        Close
      </button>
    </div>,
    document.body,
  );
}

/** The "What I did" lines for an exhibit: the site-only `voyage.lines` if set, else the highlights then the bullets. */
export function displayLines(entry: Entry): string[] {
  return entry.voyage?.lines ?? [...(entry.voyage?.highlights ?? []), ...entry.bullets.map((b) => b.text)];
}

/** Most photos an exhibit's wall shows; the rest are in its full card. */
export const WALL_PHOTOS = 5;

/** Photos for an exhibit's wall: the owner's first, keeping one credited landmark photo. */
export function wallPhotos(entry: Entry): Media[] {
  const photos = entry.media.filter((m) => m.type === "image");
  if (photos.length <= WALL_PHOTOS) return photos;
  const own = photos.filter((m) => !m.license && !m.credit);
  const credited = photos.filter((m) => m.license || m.credit);
  return credited.length ? [...own.slice(0, WALL_PHOTOS - 1), credited[0]] : photos.slice(0, WALL_PHOTOS);
}

/** Photos in a row; click one to see it big. */
function Gallery({ entry, mediaUrl }: { entry: Entry; mediaUrl: (src: string) => string }) {
  const photos = entry.media.filter((m) => m.type === "image");
  const [big, setBig] = useState<number | null>(null);
  if (!photos.length) return null;
  return (
    <>
      <div className="card-photos">
        {photos.map((p, i) => (
          <figure key={p.id}>
            <button type="button" onClick={() => setBig(i)} aria-label={`Enlarge photo: ${p.caption ?? "photo"}`}>
              <img src={mediaUrl(p.src)} alt={p.caption ?? ""} loading="lazy" />
            </button>
            {(p.caption || p.license) && (
              <figcaption>
                {p.caption}
                <Credit photo={p} />
              </figcaption>
            )}
          </figure>
        ))}
      </div>
      {big !== null && <Lightbox photo={photos[big]} mediaUrl={mediaUrl} onClose={() => setBig(null)} />}
    </>
  );
}

/** The full story of one exhibit, as readable HTML beside the 3D wall. */
export function ReadingCard({
  entry,
  number,
  side,
  skills,
  learnedTitle,
  mediaUrl,
  onClose,
}: {
  entry: Entry;
  number: number;
  side: "left" | "right";
  skills: string[];
  learnedTitle: string;
  mediaUrl: (src: string) => string;
  onClose?: () => void;
}) {
  return (
    <article className="reading-card" aria-label={`${entry.title}, ${entry.org}`}>
      {onClose && (
        <button type="button" className="reading-close" onClick={onClose} aria-label="Close">
          ×
        </button>
      )}
      <p className="card-kicker">
        <span className="card-num">{number}</span> {side === "left" ? "Education" : "Career"} · {entry.location.label}
      </p>
      <h2>{entry.title}</h2>
      <p className="card-org">
        {entry.logo && <img src={mediaUrl(entry.logo)} alt="" />}
        <span>{entry.org}</span>
      </p>
      <p className="card-dates">{formatRange(entry)}</p>
      {skills.length > 0 && (
        <>
          <h3>Skills gained</h3>
          <ul className="card-skills">
            {skills.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ul>
        </>
      )}
      <h3>What I did</h3>
      <ul className="card-bullets">
        {displayLines(entry).map((line) => (
          <li key={line}>{withBoldNumbers(line)}</li>
        ))}
      </ul>
      <Gallery entry={entry} mediaUrl={mediaUrl} />
      {entry.voyage?.projects?.length ? (
        <>
          <h3>{entry.voyage.projectsLabel ?? "Projects"}</h3>
          <ul className="card-projects">
            {entry.voyage.projects.map((p) => (
              <li key={p.url}>
                <a href={p.url} target="_blank" rel="noopener noreferrer">
                  {p.title} ↗
                </a>
                {p.note ? ` · ${p.note}` : ""}
              </li>
            ))}
          </ul>
        </>
      ) : null}
      {entry.voyage?.chart && <ChartImage chart={entry.voyage.chart} />}
      {entry.learned && (
        <>
          <h3>{learnedTitle}</h3>
          <p className="card-learned">{entry.learned}</p>
        </>
      )}
    </article>
  );
}

/** The wall's chart, drawn once as an image for the card. */
function ChartImage({ chart }: { chart: NonNullable<NonNullable<Entry["voyage"]>["chart"]> }) {
  const [src, setSrc] = useState<string | null>(null);
  const key = JSON.stringify(chart);
  useEffect(() => {
    setSrc(drawChart(chart).toDataURL("image/png"));
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  return src ? <img className="card-chart" src={src} alt={`${chart.title}: ${chart.stats.map((s) => `${s.value} ${s.label}`).join(", ")}`} /> : null;
}
