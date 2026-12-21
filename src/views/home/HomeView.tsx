import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useProfile } from "../../app/ProfileContext";
import { displayName, firstName as firstNameOf } from "../../shared/names";
import { chronological, experienceGroup, formatRange, type ExperienceGroup } from "../../shared/dates";
import { kindInfo } from "../../shared/entryKinds";
import type { Entry } from "../../shared/schema";
import { EntryStory } from "../../components/EntryStory";
import { CONTACT_ICONS, contactItems } from "../../components/contactLinks";
import { Showcase } from "./Showcase";
import "./home.css";

const ROTATE_MS = 2600;

/** The landing page: who the person is in one line, the showcase carousel, and ways to dig deeper. */
export default function HomeView() {
  const { profile, mediaUrl } = useProfile();
  const home = profile.home;
  const firstName = firstNameOf(profile);
  const name = displayName(profile);
  const [storyEntry, setStoryEntry] = useState<Entry | null>(null);

  const newestFirst = chronological(profile.entries).reverse();
  const current = newestFirst.filter((e) => !e.end || e.endLabel).map((e) => e.org);
  const previously = newestFirst
    .filter((e) => e.end && !e.endLabel && e.kind !== "education" && e.kind !== "course")
    .slice(0, 3)
    .map((e) => e.org);

  /** "Read the story": slide down to the first section after the hero. */
  function readTheStory() {
    const next = document.querySelector(".home-hero + .home-section");
    next?.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" });
  }

  return (
    <main className="home">
      <section className="home-hero">
        <div className="home-hero-inner">
          <p className="home-eyebrow">
            {name}
            {profile.headline && <span> · {profile.headline}</span>}
          </p>
          <h1 className="home-statement">
            {home?.statement ?? profile.tagline ?? profile.headline}
            {home?.focusAreas.length ? (
              <>
                {" "}
                <RotatingWord words={home.focusAreas} />
              </>
            ) : null}
          </h1>
          {(home?.intro ?? profile.summary) && <p className="home-intro">{home?.intro ?? profile.summary}</p>}
          <div className="home-ctas">
            <button className="button" onClick={readTheStory}>Read the story</button>
            <Link className="button ghost" to="?view=world">Explore the story</Link>
          </div>
        </div>

        <dl className="home-facts">
          {current.length > 0 && (
            <div>
              <dt>Now</dt>
              <dd>{current.join(" · ")}</dd>
            </div>
          )}
          {profile.location && (
            <div>
              <dt>Based in</dt>
              <dd>{profile.location}</dd>
            </div>
          )}
          {previously.length > 0 && (
            <div>
              <dt>Previously</dt>
              <dd>{previously.join(" · ")}</dd>
            </div>
          )}
        </dl>
      </section>

      {home?.about.length ? (
        <section className="home-section" id="about" aria-labelledby="about-heading">
          <div className="home-about">
            <div className={`home-portrait${home.portrait ? "" : " empty"}`}>
              {home.portrait ? (
                <img src={mediaUrl(home.portrait)} alt={name} />
              ) : (
                <span aria-hidden>{initials(name)}</span>
              )}
            </div>
            <div>
              <p className="home-kicker">About me</p>
              <h2 id="about-heading">Hi, I'm {profile.preferredName ?? firstName}.</h2>
              {home.about.map((para, i) => <p key={i} className="home-about-text">{para}</p>)}
              {profile.resumePdf && (
                <div className="home-ctas home-about-ctas">
                  <a className="button" href={mediaUrl(profile.resumePdf)} target="_blank" rel="noreferrer">Download résumé (PDF)</a>
                </div>
              )}
            </div>
          </div>
        </section>
      ) : null}

      {home?.showcase.length ? (
        <section className="home-section home-work" aria-labelledby="work-heading">
          <header className="home-section-head">
            <p className="home-kicker">Selected work</p>
            <h2 id="work-heading">What I bring, and where I've proven it</h2>
          </header>
          <Showcase items={home.showcase} entries={profile.entries} mediaUrl={mediaUrl} onReadStory={setStoryEntry} />
        </section>
      ) : null}

      <Experience entries={newestFirst} />


      {(profile.email || profile.phone || profile.links.length > 0) && (
        <footer className="home-footer" id="contact" aria-labelledby="contact-heading">
          <h2 id="contact-heading" className="home-contact-title">Contact</h2>
          <div className={`home-contact${profile.resumePdf ? "" : " no-resume"}`}>
            {profile.resumePdf && (
              <a className="home-resume-card" href={mediaUrl(profile.resumePdf)} target="_blank" rel="noreferrer">
                {profile.resumePreview ? (
                  <img src={mediaUrl(profile.resumePreview)} alt={`${name}'s résumé, first page`} loading="lazy" />
                ) : (
                  <span className="home-resume-blank" aria-hidden>📄</span>
                )}
                <span className="home-resume-open">Open resume</span>
              </a>
            )}
            <ul className="home-contact-links">
              {contactItems(profile).map((item) => (
                <li key={item.href}>
                  <a href={item.href} {...(item.external ? { target: "_blank", rel: "noreferrer" } : {})}>
                    <span className="home-contact-icon">{CONTACT_ICONS[item.kind]()}</span>
                    <span className="home-contact-words">
                      <strong>{item.label}</strong>
                      <span>{item.description}</span>
                    </span>
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </footer>
      )}
      <StoryDialog entry={storyEntry} onClose={() => setStoryEntry(null)} />
    </main>
  );
}

/** The full SPAR stories for one entry, over the page. Uses the native <dialog> for focus and Esc handling. */
function StoryDialog({ entry, onClose }: { entry: Entry | null; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (entry && !d.open) d.showModal();
    if (!entry && d.open) d.close();
  }, [entry]);
  return (
    <dialog
      ref={ref}
      className="home-story-dialog"
      onClose={onClose}
      onClick={(e) => e.target === e.currentTarget && onClose()}
      aria-label={entry ? `${entry.title}, ${entry.org}` : undefined}
    >
      {entry && (
        <div className="home-story-body">
          <button className="home-story-close" onClick={onClose} aria-label="Close">×</button>
          <EntryStory entry={entry} />
        </div>
      )}
    </dialog>
  );
}

/** Cycles through the focus areas in the headline. Screen readers get the whole list as plain text instead. */
function RotatingWord({ words }: { words: string[] }) {
  const [i, setI] = useState(0);
  useEffect(() => {
    if (words.length < 2 || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = window.setInterval(() => setI((n) => (n + 1) % words.length), ROTATE_MS);
    return () => window.clearInterval(t);
  }, [words.length]);
  return (
    <>
      <span className="home-rotator" aria-hidden>
        <span key={i} className="home-rotator-word">{words[i]}</span>
        <span className="home-rotator-sizer">{words.reduce((a, b) => (b.length > a.length ? b : a))}</span>
      </span>
      <span className="sr-only">{listOf(words)}</span>
    </>
  );
}

/** ["a", "b", "c"] → "a, b, and c" */
function listOf(words: string[]): string {
  return words.length < 3 ? words.join(" and ") : `${words.slice(0, -1).join(", ")}, and ${words.at(-1)}`;
}

/** "Robert B. Daly, Jr." → "RD": first and last names, skipping middle initials and suffixes. */
function initials(name: string): string {
  const words = name
    .split(/\s+/)
    .map((w) => w.replace(/[^\p{L}'-]/gu, ""))
    .filter((w) => w.length > 1 && !/^(jr|sr|ii|iii|iv)$/i.test(w));
  return words.length ? (words[0][0] + (words.length > 1 ? words.at(-1)![0] : "")).toUpperCase() : "";
}

const GROUPS: { id: ExperienceGroup; label: string }[] = [
  { id: "present", label: "Present" },
  { id: "ongoing", label: "Ongoing" },
  { id: "prior", label: "Prior" },
];

/** Experience grouped into Present / Ongoing / Prior, worked out from the dates. */
function Experience({ entries }: { entries: Entry[] }) {
  const groups = GROUPS.map((g) => ({ ...g, entries: entries.filter((e) => experienceGroup(e) === g.id) })).filter((g) => g.entries.length);
  if (!groups.length) return null;
  return (
    <section className="home-section" aria-labelledby="experience-heading">
      <header className="home-section-head">
        <p className="home-kicker">Experience</p>
        <h2 id="experience-heading">Where I've been, and where I am now</h2>
      </header>
      <div className="home-experience">
        {groups.map((g) => (
          <div key={g.id} className={`home-xp-group xp-${g.id}`}>
            <h3>
              <span className="home-xp-dot" aria-hidden /> {g.label}
            </h3>
            <ul>
              {g.entries.map((e) => {
                const kind = kindInfo(e.kind);
                return (
                  <li key={e.id}>
                    <div className="home-xp-item">
                      <span className="home-xp-icon" style={{ borderColor: kind.color }} aria-hidden>{kind.emoji}</span>
                      <span className="home-xp-text">
                        <strong>{e.org}</strong>
                        <span>{e.title}</span>
                      </span>
                      <span className="home-xp-meta">
                        <span>{formatRange(e, true)}</span>
                        <span>{e.location.label}</span>
                      </span>
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </div>
    </section>
  );
}

