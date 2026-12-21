import { useState } from "react";
import type { TabProps } from "../tabs";
import { api } from "../api";
import { TextInput } from "../components/fields";

/** Address of the public site's dev server (npm run dev). */
const SITE_URL = "http://localhost:5173";

const LINKS = [
  { label: "LinkedIn", placeholder: "https://www.linkedin.com/in/your-name", host: /(^|\.)linkedin\.com$/ },
  { label: "GitHub", placeholder: "https://github.com/your-username", host: /(^|\.)github\.com$/ },
] as const;

function checkUrl(value: string, host: RegExp): string | null {
  if (!value.trim()) return null;
  try {
    const u = new URL(value.trim());
    if (!host.test(u.hostname)) return "That doesn't look like the right site.";
    if (u.pathname.replace(/\/+$/, "").length <= 1) return "Use the link to your own page, not the site's home page.";
    return null;
  } catch {
    return "Paste the full link, starting with https://";
  }
}

/** The whole setup: upload a resume, add two links, done. */
export function SetupTab({ handle, profile, draft, ai }: TabProps) {
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ kind: "error" | "success"; text: string } | null>(null);
  const hasStories = profile.entries.some((e) => e.bullets.some((b) => b.story));

  async function upload(file: File) {
    if (hasStories && !confirm("Replace your entries and stories with this resume? Your LinkedIn and GitHub links stay.")) return;
    setResult(null);
    setBusy(true);
    try {
      await draft.flush();
      const r = await api.setup(handle, file);
      draft.replaceSaved(r.profile);
      const stories = r.written === 1 ? "1 story" : `${r.written} stories`;
      setResult(
        r.failed.length
          ? { kind: "error", text: `Imported ${r.profile.entries.length} entries and wrote ${stories}, but ${r.failed.length} failed. Try “Write missing stories” in the Stories tab.` }
          : { kind: "success", text: `Done: ${r.profile.entries.length} entries and ${stories}.` },
      );
    } catch (e) {
      setResult({ kind: "error", text: (e as Error).message });
    } finally {
      setBusy(false);
    }
  }

  const linkValue = (label: string) => profile.links.find((l) => l.label === label)?.url ?? "";
  const setLink = (label: string, url: string) =>
    draft.update((p) => {
      const others = p.links.filter((l) => l.label !== label);
      return { ...p, links: url.trim() ? [...others, { label, url: url.trim() }] : others };
    });

  return (
    <div className="setup">
      <section className="card setup-step">
        <span className="setup-num">1</span>
        <div className="studio-stack tight">
          <h2>Upload your resume</h2>
          <p className="muted">
            PDF, Word or text. Claude builds your profile from it: every role, the map locations, and a short story for each bullet.
            Takes about a minute.
          </p>
          {ai ? (
            <label className={`button${busy ? " disabled" : ""}`}>
              {busy ? "Building your site… about a minute" : hasStories ? "⬆ Upload a new resume" : "⬆ Upload resume"}
              <input hidden type="file" disabled={busy} accept=".pdf,.docx,.txt,.md" onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])} />
            </label>
          ) : (
            <p className="studio-error">This step needs Claude. See the note at the top of the page.</p>
          )}
          {result && <p className={result.kind === "error" ? "studio-error" : "studio-success"}>{result.text}</p>}
          {!busy && hasStories && !result && (
            <p className="studio-success">✓ {profile.entries.length} entries from your resume.</p>
          )}
        </div>
      </section>

      <section className="card setup-step">
        <span className="setup-num">2</span>
        <div className="studio-stack tight">
          <h2>Add your links</h2>
          <p className="muted">Both optional. They appear as buttons on your resume page.</p>
          {LINKS.map(({ label, placeholder, host }) => {
            const value = linkValue(label);
            const problem = checkUrl(value, host);
            return (
              <label className="field" key={label}>
                <span className="field-label">{label}</span>
                <TextInput type="url" placeholder={placeholder} value={value} onChange={(v) => setLink(label, v)} />
                {problem && <span className="studio-error field-hint">{problem}</span>}
              </label>
            );
          })}
        </div>
      </section>

      <section className="card setup-step">
        <span className="setup-num">3</span>
        <div className="studio-stack tight">
          <h2>See your site</h2>
          <p className="muted">
            With <code>npm run dev</code> running, open{" "}
            <a href={`${SITE_URL}/${handle}`} target="_blank" rel="noreferrer">{SITE_URL}/{handle}</a>. To publish, commit and push.
          </p>
          <p className="muted">Want to go further? The other tabs let you fix details, add photos and articles, and deepen any story.</p>
        </div>
      </section>
    </div>
  );
}
