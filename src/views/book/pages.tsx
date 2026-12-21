import type { ReactNode } from "react";
import { formatRange } from "../../shared/dates";
import type { Entry, Profile } from "../../shared/schema";
import { storyFor } from "../../shared/story";
import { BookMap } from "./BookMap";
import type { MapLayout } from "./mapLayout";
import { OrgBadge } from "./OrgBadge";
import { ReadAloud } from "./journey/ReadAloud";

type MediaUrl = (src: string) => string;
type Side = "left" | "right";

/**
 * A page of the book: paper, content, and its page number at the foot.
 * `story` adds the guide's "Hear the story" button, which reads that text aloud.
 */
export function Page({
  side,
  folio,
  children,
  className = "",
  story,
}: {
  side: "left" | "right";
  folio?: number;
  children: ReactNode;
  className?: string;
  story?: string;
}) {
  return (
    <div className={`book-page ${side} ${className}`}>
      <div className="book-page-inner">{children}</div>
      {story && <ReadAloud text={story} />}
      {folio !== undefined && <div className="book-folio">{folio}</div>}
    </div>
  );
}

export function Cover({ title, subtitle, photo }: { title: string; subtitle?: string; photo?: string }) {
  return (
    <div className="book-cover">
      <div className="book-cover-frame">
        <h1 className="book-cover-title">{title}</h1>
        <span className="book-cover-rule" aria-hidden />
        {photo && (
          <div className="book-cover-photo">
            <img src={photo} alt={title} />
          </div>
        )}
        {subtitle && <p className="book-cover-subtitle">{subtitle}</p>}
      </div>
    </div>
  );
}

/** "2012–2016", "2025–Present", "2014–2015" — just the years, for the contents. */
export function yearsOf(entry: Entry): string {
  const start = entry.start.slice(0, 4);
  const end = entry.end ? entry.end.slice(0, 4) : "Present";
  return start === end ? start : `${start}–${end}`;
}

type MapProps = {
  entries: Entry[];
  hoverId: string | null;
  onHover: (id: string | null) => void;
  onOpen: (entry: Entry) => void;
  mediaUrl: MediaUrl;
};

/**
 * "2012 – 2028": the first start year to the last end year. Ongoing entries count as this year,
 * so it reads "Present" only when nothing ends later than now.
 */
export function spanOf(entries: Entry[], now = new Date()): string {
  if (!entries.length) return "";
  const start = Math.min(...entries.map((e) => Number(e.start.slice(0, 4))));
  const lastEnd = Math.max(...entries.filter((e) => e.end).map((e) => Number(e.end!.slice(0, 4))), -Infinity);
  const ongoing = entries.some((e) => !e.end);
  const end = ongoing && lastEnd <= now.getFullYear() ? "Present" : String(lastEnd);
  return `${start} – ${end}`;
}

/** The map's heading: "The Journey", then "Education & Career", then the years it covers. */
function JourneyHeading({ entries }: { entries: Entry[] }) {
  return (
    <header className="book-journey-head">
      <h2 className="book-page-title">The Journey</h2>
      <p className="book-journey-kicker">Education &amp; Career</p>
      <p className="book-journey-years">{spanOf(entries)}</p>
    </header>
  );
}

/** Phones: the map on a single page. */
export function MapPage({ folio, ...props }: MapProps & { folio: number }) {
  return (
    <Page side="right" folio={folio} className="book-map-page">
      <JourneyHeading entries={props.entries} />
      <BookMap {...props} />
    </Page>
  );
}

/** The wide map's shape: two pages side by side, less the title. */
export const SPREAD_MAP = { width: 760, height: 400 };

/**
 * Wide screens: one map across both pages of the first spread. Each page draws the whole spread
 * and shows its own half (see .book-spread), so the map turns with the page like the others.
 */
export function MapSpreadPage({ side, layout, ...props }: MapProps & { side: Side; layout: MapLayout }) {
  return (
    <Page side={side} className="book-spread-page">
      <div className="book-spread">
        {/* The heading is read once, from the left page. */}
        <div aria-hidden={side === "right" || undefined}>
          <JourneyHeading entries={props.entries} />
        </div>
        <BookMap {...props} layout={layout} half={side} />
      </div>
    </Page>
  );
}

/* ───────────── A chapter: four pages ─────────────
 * 1 (left)  the logo, where and when, and the highlights
 * 2 (right) photos, with the one thing learned at the bottom
 * 3, 4      the story, told as prose across both pages
 */

const DEFAULT_LEARNED_TITLE = "One thing I learned";
/** The heading over a chapter's `learned` line: the chapter's own, else the book's, else the default. */
export function learnedTitleFor(profile: Profile, entry: Entry): string {
  return entry.learnedTitle ?? profile.book?.learnedTitle ?? DEFAULT_LEARNED_TITLE;
}

export function ChapterInfoPage({ side, entry, chapter, folio, mediaUrl }: { side: Side; entry: Entry; chapter: number; folio: number; mediaUrl: MediaUrl }) {
  return (
    // "Hear the story" sits by the highlights, so visitors can follow the bullets while it plays.
    <Page side={side} folio={folio} className="book-chapter" story={storyText(entry)}>
      <p className="book-chapter-num">Chapter {chapter}</p>
      <OrgBadge entry={entry} size={72} mediaUrl={mediaUrl} />
      <h2 className="book-chapter-org">{entry.org}</h2>
      <p className="book-chapter-role">{entry.title}</p>
      <p className="book-chapter-meta">
        {entry.location.label} · {formatRange(entry)}
      </p>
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
    </Page>
  );
}

/** Photos pasted in like a scrapbook (or a postcard when there are none), then the one thing learned. */
export function ChapterPhotosPage({
  side,
  entry,
  folio,
  mediaUrl,
  learnedTitle,
}: {
  side: Side;
  entry: Entry;
  folio: number;
  mediaUrl: MediaUrl;
  learnedTitle: string;
}) {
  const pictures = entry.media.filter((m) => m.type === "image");
  return (
    <Page side={side} folio={folio} className="book-photos-page">
      {pictures.length > 0 ? (
        <div className={`book-photos count-${Math.min(pictures.length, 4)}`}>
          {pictures.map((m, i) => (
            <a key={m.id} className={`book-photo tilt-${i % 3}`} href={mediaUrl(m.src)} target="_blank" rel="noopener noreferrer">
              <img src={mediaUrl(m.src)} alt={m.caption ?? ""} />
              {m.caption && <span className="book-photo-caption">{m.caption}</span>}
            </a>
          ))}
        </div>
      ) : (
        <div className="book-postcard">
          <span className="book-postcard-greeting">Greetings from</span>
          <strong>{entry.location.label}</strong>
          <span className="book-postcard-years">{formatRange(entry, true)}</span>
        </div>
      )}
      {entry.learned && (
        <div className="book-learned">
          <h3>{learnedTitle}</h3>
          <p>{entry.learned}</p>
        </div>
      )}
    </Page>
  );
}

/** The story's paragraphs: why it started, the story behind each highlight, and why it ended. */
export function storyParagraphs(entry: Entry): string[] {
  const told = entry.bullets.map((b) => {
    const s = storyFor(entry, b);
    return [s.situation, s.problem, s.action, s.result].filter(Boolean).join(" ");
  });
  return [entry.whyStarted, ...told, entry.whyLeft].filter((t): t is string => !!t?.trim());
}

/** The whole story as one text, for reading aloud. */
export const storyText = (entry: Entry) => storyParagraphs(entry).join("\n\n");

/** Splits the paragraphs into two pages of about the same length (whole paragraphs only). */
export function splitStory(paragraphs: string[]): [string[], string[]] {
  const total = paragraphs.reduce((n, p) => n + p.length, 0);
  let run = 0;
  let cut = paragraphs.length;
  for (let i = 0; i < paragraphs.length; i++) {
    // Cut before the paragraph that would carry the first page well past halfway.
    if (i > 0 && run + paragraphs[i].length / 2 > total / 2) {
      cut = i;
      break;
    }
    run += paragraphs[i].length;
  }
  return [paragraphs.slice(0, cut), paragraphs.slice(cut)];
}

/** Pages 3 and 4 of a chapter: the story, split across both. Links to articles close page 4. */
export function ChapterStoryPage({ side, entry, folio, part, mediaUrl }: { side: Side; entry: Entry; folio: number; part: 1 | 2; mediaUrl: MediaUrl }) {
  const paragraphs = splitStory(storyParagraphs(entry))[part - 1];
  const links = part === 2 ? entry.media.filter((m) => m.type !== "image") : [];
  return (
    <Page side={side} folio={folio} className={`book-story${part === 2 ? " continued" : ""}`}>
      {part === 1 && <h3 className="book-subhead">The story</h3>}
      {paragraphs.map((text, i) => (
        <div key={i}>
          {(i > 0 || part === 2) && (
            <p className="book-fleuron" aria-hidden>
              ❦
            </p>
          )}
          <p className="book-prose">{text}</p>
        </div>
      ))}
      {links.length > 0 && (
        <>
          <h3 className="book-subhead">Read more</h3>
          <ul className="book-clippings">
            {links.map((m) => (
              <li key={m.id}>
                <a href={mediaUrl(m.src)} target="_blank" rel="noopener noreferrer">
                  <span aria-hidden>{m.type === "article" ? "📰" : m.type === "video" ? "🎬" : "🔗"}</span>
                  <span>
                    <strong>{m.caption ?? m.src}</strong>
                    <small>{new URL(mediaUrl(m.src), location.href).hostname}</small>
                  </span>
                </a>
              </li>
            ))}
          </ul>
        </>
      )}
      {paragraphs.length === 0 && links.length === 0 && (
        <p className="book-chapter-end-mark" aria-hidden>
          ❦
        </p>
      )}
    </Page>
  );
}

/* ───────────── About Me: the first spread after the cover ───────────── */

type About = NonNullable<NonNullable<Profile["book"]>["about"]>;
type NextSteps = NonNullable<NonNullable<Profile["book"]>["nextSteps"]>;
const paragraphs = (text: string) => text.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);

/** Left: a photo and a quick hello. */
export function AboutPage({ about, photo, name, folio }: { about: About; photo?: string; name: string; folio: number }) {
  return (
    <Page side="left" folio={folio} className="book-about">
      <h2 className="book-page-title">{about.title}</h2>
      {photo && (
        <figure className="book-about-photo">
          <img src={photo} alt={name} />
        </figure>
      )}
      {paragraphs(about.text).map((p, i) => (
        <p key={i} className="book-prose">
          {p}
        </p>
      ))}
    </Page>
  );
}

/** Right: what drives them, and what they focus on. */
export function PassionPage({ about, folio }: { about: About; folio: number }) {
  return (
    <Page side="right" folio={folio} className="book-passion">
      {about.passion && (
        <section className="book-passion-block">
          <h3 className="book-subhead">My passion</h3>
          <p className="book-passion-text">{about.passion}</p>
        </section>
      )}
      {about.focus && (
        <section className="book-passion-block">
          <h3 className="book-subhead">My focus</h3>
          <p className="book-passion-text">{about.focus}</p>
          {about.focusTags.length > 0 && (
            <ul className="book-focus-tags">
              {about.focusTags.map((t) => (
                <li key={t}>{t}</li>
              ))}
            </ul>
          )}
        </section>
      )}
      <p className="book-passion-turn">Turn the page to see the map of the journey.</p>
    </Page>
  );
}

/* ───────────── Next Steps: the closing chapter ───────────── */

/** Left: where they hope to go, in their words. */
export function NextStepsPage({ next, chapter, folio }: { next: NextSteps; chapter: number; folio: number }) {
  const text = [...paragraphs(next.text), ...next.goals].join("\n\n");
  return (
    <Page side="left" folio={folio} className="book-chapter book-next" story={text}>
      <p className="book-chapter-num">Chapter {chapter}</p>
      <span className="book-next-seal" aria-hidden>
        ✦
      </span>
      <h2 className="book-chapter-org">{next.title}</h2>
      {paragraphs(next.text).map((p, i) => (
        <p key={i} className="book-prose book-next-prose">
          {p}
        </p>
      ))}
    </Page>
  );
}

/** Right: what they want to work on, and an invitation to get in touch. */
export function NextGoalsPage({
  next,
  folio,
  contacts,
}: {
  next: NextSteps;
  folio: number;
  contacts: { href: string; label: string; icon: ReactNode; external?: boolean }[];
}) {
  return (
    <Page side="right" folio={folio} className="book-next-goals">
      {next.goals.length > 0 && (
        <>
          <h3 className="book-subhead">Where I hope to go</h3>
          <ul className="book-goals">
            {next.goals.map((g) => (
              <li key={g}>{g}</li>
            ))}
          </ul>
        </>
      )}
      {next.closing && <p className="book-next-closing">{next.closing}</p>}
      {contacts.length > 0 && (
        <ul className="book-next-contacts">
          {contacts.map((c) => (
            <li key={c.href}>
              <a href={c.href} {...(c.external ? { target: "_blank", rel: "noreferrer" } : {})}>
                <span aria-hidden>{c.icon}</span>
                {c.label}
              </a>
            </li>
          ))}
        </ul>
      )}
      <p className="book-the-end">To be continued…</p>
    </Page>
  );
}

export function BlankPage({ side }: { side: "left" | "right" }) {
  return <Page side={side}>{null}</Page>;
}
