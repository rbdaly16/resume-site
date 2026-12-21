import { useProfile } from "../../app/ProfileContext";
import { chronological } from "../../shared/dates";
import { formatRange } from "../../shared/dates";
import type { Entry } from "../../shared/schema";
import "./resume.css";

function EntryCard({ entry }: { entry: Entry }) {
  return (
    <article className="card entry">
      <div className="entry-head">
        <div>
          <h3>{entry.title}</h3>
          <p className="org">
            {entry.org} · {entry.location.label}
          </p>
        </div>
        <span className="pill">{formatRange(entry, true)}</span>
      </div>
      {entry.summary && <p className="muted entry-summary">{entry.summary}</p>}
      {entry.bullets.length > 0 && (
        <ul>{entry.bullets.map((b) => <li key={b.id}>{b.text}</li>)}</ul>
      )}
    </article>
  );
}

/** The clean, professional one-pager. Prints on a light background. */
export default function ResumeView() {
  const { profile, mediaUrl } = useProfile();
  const newestFirst = chronological(profile.entries).reverse();
  const education = newestFirst.filter((e) => e.kind === "education");
  const experience = newestFirst.filter((e) => e.kind !== "education");

  return (
    <main className="resume">
      <section className="hero">
        {(profile.headline || profile.location) && (
          <p className="eyebrow">{[profile.headline, profile.location].filter(Boolean).join(" · ")}</p>
        )}
        <h1>{profile.name}</h1>
        {profile.tagline && <p className="tagline">{profile.tagline}</p>}
        <div className="links">
          {profile.email && <a className="button" href={`mailto:${profile.email}`}>Email</a>}
          {profile.phone && <a className="button ghost" href={`tel:${profile.phone.replace(/[^\d+]/g, "")}`}>{profile.phone}</a>}
          {profile.links.map((l) => (
            <a key={l.url} className="button ghost" href={l.url} target="_blank" rel="noopener noreferrer">{l.label}</a>
          ))}
          {profile.resumePdf && <a className="button ghost" href={mediaUrl(profile.resumePdf)} download>Download PDF</a>}
        </div>
      </section>

      {profile.summary && (
        <section className="section">
          <h2 className="section-label">Summary</h2>
          <div className="card"><p>{profile.summary}</p></div>
        </section>
      )}

      {profile.projects.length > 0 && (
        <section className="section">
          <h2 className="section-label">{profile.projectsLabel ?? "Projects"}</h2>
          {profile.projects.map((p) => (
            <article key={p.title} className="card project">
              <h3>{p.url ? <a href={p.url} target="_blank" rel="noopener noreferrer">{p.title}</a> : p.title}</h3>
              <p>{p.description}</p>
              {p.tools.length > 0 && <ul className="tags">{p.tools.map((t) => <li key={t}>{t}</li>)}</ul>}
            </article>
          ))}
        </section>
      )}

      {experience.length > 0 && (
        <section className="section">
          <h2 className="section-label">Experience</h2>
          {experience.map((e) => <EntryCard key={e.id} entry={e} />)}
        </section>
      )}

      {education.length > 0 && (
        <section className="section">
          <h2 className="section-label">Education</h2>
          {education.map((e) => <EntryCard key={e.id} entry={e} />)}
        </section>
      )}

      {profile.skills.length > 0 && (
        <section className="section">
          <h2 className="section-label">Skills</h2>
          <div className="card skills">
            {profile.skills.map((g) => (
              <div key={g.label}>
                <h3>{g.label}</h3>
                <ul className="tags">{g.items.map((s) => <li key={s}>{s}</li>)}</ul>
              </div>
            ))}
          </div>
        </section>
      )}

      <footer className="footer">© {new Date().getFullYear()} {profile.name}</footer>
    </main>
  );
}
