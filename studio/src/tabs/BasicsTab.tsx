import { useState } from "react";
import type { TabProps } from "../tabs";
import { api } from "../api";
import { Field, TextArea, TextInput, opt } from "../components/fields";

export function BasicsTab({ handle, profile, draft }: TabProps) {
  const set = (patch: Partial<typeof profile>) => draft.update((p) => ({ ...p, ...patch }));
  const [uploading, setUploading] = useState(false);

  async function uploadPdf(file: File) {
    setUploading(true);
    try {
      const { src } = await api.upload(handle, file);
      set({ resumePdf: src });
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="studio-stack">
      <section className="card studio-grid">
        <Field label="Full name"><TextInput value={profile.name} onChange={(name) => set({ name })} /></Field>
        <Field label="Headline" hint="Shown above your name, e.g. “MBA candidate · Product strategy”">
          <TextInput value={profile.headline} onChange={(headline) => set({ headline })} />
        </Field>
        <Field label="Where you're based"><TextInput value={profile.location} onChange={(v) => set({ location: opt(v) })} /></Field>
        <Field label="Email"><TextInput type="email" value={profile.email} onChange={(v) => set({ email: opt(v) })} /></Field>
        <Field label="Phone (shown publicly)"><TextInput value={profile.phone} onChange={(v) => set({ phone: opt(v) })} /></Field>
        <Field label="Preferred name (for “Hi, I'm …”)"><TextInput value={profile.preferredName} onChange={(v) => set({ preferredName: opt(v) })} /></Field>
        <Field label="One-line tagline" hint="The role you want and the value you bring.">
          <TextInput value={profile.tagline} onChange={(v) => set({ tagline: opt(v) })} />
        </Field>
        <Field label="Accent color">
          <input type="color" value={profile.theme.accent ?? "#5b9dff"} onChange={(e) => set({ theme: { ...profile.theme, accent: e.target.value } })} />
        </Field>
        <div className="span-2">
          <Field label="Summary"><TextArea rows={4} value={profile.summary} onChange={(v) => set({ summary: opt(v) })} /></Field>
        </div>
      </section>

      <section className="card">
        <h2 className="section-label">Links</h2>
        {profile.links.map((l, i) => (
          <div className="studio-row" key={i}>
            <TextInput placeholder="Label" value={l.label} onChange={(label) => set({ links: profile.links.map((x, j) => (j === i ? { ...x, label } : x)) })} />
            <TextInput placeholder="https://…" value={l.url} onChange={(url) => set({ links: profile.links.map((x, j) => (j === i ? { ...x, url } : x)) })} />
            <button className="icon-button" title="Remove" onClick={() => set({ links: profile.links.filter((_, j) => j !== i) })}>✕</button>
          </div>
        ))}
        <button className="button ghost" onClick={() => set({ links: [...profile.links, { label: "Website", url: "https://" }] })}>+ Add link</button>
      </section>

      <section className="card">
        <h2 className="section-label">Resume PDF</h2>
        <p className="muted">Powers the “Download PDF” button on the resume page.</p>
        <div className="studio-row">
          {profile.resumePdf ? <code>{profile.resumePdf}</code> : <span className="muted">None yet</span>}
          <label className="button ghost">
            {uploading ? "Uploading…" : profile.resumePdf ? "Replace" : "Upload PDF"}
            <input hidden type="file" accept="application/pdf" onChange={(e) => e.target.files?.[0] && uploadPdf(e.target.files[0])} />
          </label>
          {profile.resumePdf && <button className="icon-button" title="Remove" onClick={() => set({ resumePdf: undefined })}>✕</button>}
        </div>
      </section>

      <section className="card">
        <h2 className="section-label">Skills</h2>
        {profile.skills.map((g, i) => (
          <div className="studio-row" key={i}>
            <TextInput className="narrow" placeholder="Group" value={g.label} onChange={(label) => set({ skills: profile.skills.map((x, j) => (j === i ? { ...x, label } : x)) })} />
            <TextInput
              placeholder="Comma-separated skills"
              value={g.items.join(", ")}
              onChange={(v) => set({ skills: profile.skills.map((x, j) => (j === i ? { ...x, items: v.split(",").map((s) => s.trim()).filter(Boolean) } : x)) })}
            />
            <button className="icon-button" title="Remove" onClick={() => set({ skills: profile.skills.filter((_, j) => j !== i) })}>✕</button>
          </div>
        ))}
        <button className="button ghost" onClick={() => set({ skills: [...profile.skills, { label: "Skills", items: [] }] })}>+ Add group</button>
      </section>
    </div>
  );
}
