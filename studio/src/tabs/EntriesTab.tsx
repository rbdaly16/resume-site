import { useState } from "react";
import type { TabProps } from "../tabs";
import type { Entry, Media, Profile } from "../../../src/shared/schema";
import { chronological, formatRange } from "../../../src/shared/dates";
import { ENTRY_KINDS, ENTRY_KIND_IDS, kindInfo } from "../../../src/shared/entryKinds";
import { slugify } from "../../../src/shared/slug";
import { api, studioMediaUrl } from "../api";
import { Field, TextArea, TextInput, newId, opt } from "../components/fields";
import { LocationPicker } from "../components/LocationPicker";

type Update = (fn: (e: Entry) => Entry) => void;

export function EntriesTab({ handle, profile, draft, ai }: TabProps) {
  const [open, setOpen] = useState<string | null>(null);
  const entries = chronological(profile.entries).reverse();

  const updateEntry = (id: string): Update => (fn) =>
    draft.update((p) => ({ ...p, entries: p.entries.map((e) => (e.id === id ? fn(e) : e)) }));

  function addEntry() {
    const id = uniqueEntryId(profile, "new-entry");
    const year = String(new Date().getFullYear());
    draft.update((p) => ({
      ...p,
      entries: [...p.entries, { id, kind: "job", title: "New role", org: "Organization", location: { label: "City, ST", lat: 40.7128, lng: -74.006 }, start: year, end: null, bullets: [], media: [] }],
    }));
    setOpen(id);
  }

  function removeEntry(entry: Entry) {
    if (!confirm(`Delete “${entry.title} at ${entry.org}” and its stories? Media files stay in the media folder.`)) return;
    draft.update((p) => ({ ...p, entries: p.entries.filter((e) => e.id !== entry.id) }));
  }

  return (
    <div className="studio-stack">
      <div className="studio-row">
        <p className="muted grow">Newest first. Click an entry to edit it. Its place on the globe comes from its location pin.</p>
        <button className="button" onClick={addEntry}>+ Add entry</button>
      </div>
      {entries.map((entry) => (
        <section key={entry.id} className={`card entry-card${open === entry.id ? " open" : ""}`}>
          <button className="entry-card-head" onClick={() => setOpen(open === entry.id ? null : entry.id)} aria-expanded={open === entry.id}>
            <span className="entry-card-emoji" aria-hidden>{kindInfo(entry.kind).emoji}</span>
            <span className="grow">
              <strong>{entry.title}</strong> <span className="muted">· {entry.org}</span>
              <small className="muted">{formatRange(entry)} · {entry.location.label} · {entry.bullets.length} bullets · {entry.media.length} media</small>
            </span>
            <span aria-hidden>{open === entry.id ? "▾" : "▸"}</span>
          </button>
          {open === entry.id && (
            <EntryEditor handle={handle} entry={entry} update={updateEntry(entry.id)} onDelete={() => removeEntry(entry)} ai={ai} />
          )}
        </section>
      ))}
    </div>
  );
}

function uniqueEntryId(profile: Profile, base: string) {
  let id = slugify(base) || "entry";
  for (let i = 2; profile.entries.some((e) => e.id === id); i++) id = `${slugify(base)}-${i}`;
  return id;
}

/** <input type="month"> wants YYYY-MM; the profile also allows a bare year. */
const toMonth = (v: string | null | undefined) => (v ? (v.length === 4 ? `${v}-01` : v) : "");

function EntryEditor({ handle, entry, update, onDelete, ai }: { handle: string; entry: Entry; update: Update; onDelete: () => void; ai: boolean }) {
  const set = (patch: Partial<Entry>) => update((e) => ({ ...e, ...patch }));
  const [showMap, setShowMap] = useState(false);

  return (
    <div className="entry-editor">
      <div className="studio-grid">
        <Field label="Type">
          <select value={entry.kind} onChange={(e) => set({ kind: e.target.value as Entry["kind"] })}>
            {ENTRY_KIND_IDS.map((k) => <option key={k} value={k}>{ENTRY_KINDS[k].emoji} {ENTRY_KINDS[k].label}</option>)}
          </select>
        </Field>
        <Field label="Title"><TextInput value={entry.title} onChange={(title) => set({ title })} /></Field>
        <Field label="Organization"><TextInput value={entry.org} onChange={(org) => set({ org })} /></Field>
        <Field label="Started"><input type="month" value={toMonth(entry.start)} onChange={(e) => e.target.value && set({ start: e.target.value })} /></Field>
        <Field label="Ended" hint="Leave empty for “Present”.">
          <input type="month" value={toMonth(entry.end)} onChange={(e) => set({ end: e.target.value || null })} />
        </Field>
        <Field label="End label" hint="Optional, e.g. “Expected”."><TextInput value={entry.endLabel} onChange={(v) => set({ endLabel: opt(v) })} /></Field>
        <div className="span-2">
          <Field label="Short description" hint="Shown under the title and in the timeline highlight.">
            <TextInput value={entry.summary} onChange={(v) => set({ summary: opt(v) })} />
          </Field>
        </div>
      </div>

      <h3 className="section-label">Location</h3>
      <div className="studio-row">
        <TextInput placeholder="City, ST" value={entry.location.label} onChange={(label) => set({ location: { ...entry.location, label } })} />
        <input className="narrow" type="number" step="0.0001" title="Latitude" value={entry.location.lat} onChange={(e) => set({ location: { ...entry.location, lat: Number(e.target.value) } })} />
        <input className="narrow" type="number" step="0.0001" title="Longitude" value={entry.location.lng} onChange={(e) => set({ location: { ...entry.location, lng: Number(e.target.value) } })} />
        <button className="button ghost" onClick={() => setShowMap(!showMap)}>{showMap ? "Hide map" : "📍 Set on map"}</button>
      </div>
      {showMap && (
        <LocationPicker lat={entry.location.lat} lng={entry.location.lng} onPick={(lat, lng) => set({ location: { ...entry.location, lat, lng } })} />
      )}

      <h3 className="section-label">Bullets</h3>
      <BulletsEditor entry={entry} update={update} />

      <h3 className="section-label">Photos, videos, articles and links</h3>
      <MediaEditor handle={handle} entry={entry} update={update} ai={ai} />

      <div className="studio-row end">
        <button className="button ghost danger" onClick={onDelete}>Delete entry</button>
      </div>
    </div>
  );
}

function BulletsEditor({ entry, update }: { entry: Entry; update: Update }) {
  const setBullets = (fn: (b: Entry["bullets"]) => Entry["bullets"]) => update((e) => ({ ...e, bullets: fn(e.bullets) }));
  const move = (i: number, d: -1 | 1) =>
    setBullets((bs) => {
      const next = [...bs];
      [next[i], next[i + d]] = [next[i + d], next[i]];
      return next;
    });

  return (
    <div className="studio-stack tight">
      {entry.bullets.map((b, i) => (
        <div className="studio-row" key={b.id}>
          <TextArea rows={2} value={b.text} onChange={(text) => setBullets((bs) => bs.map((x) => (x.id === b.id ? { ...x, text } : x)))} />
          <div className="bullet-tools">
            <button className="icon-button" title="Move up" disabled={i === 0} onClick={() => move(i, -1)}>↑</button>
            <button className="icon-button" title="Move down" disabled={i === entry.bullets.length - 1} onClick={() => move(i, 1)}>↓</button>
            <button
              className="icon-button"
              title="Remove"
              onClick={() => (!b.story || confirm("Remove this bullet and its story?")) && setBullets((bs) => bs.filter((x) => x.id !== b.id))}
            >
              ✕
            </button>
          </div>
        </div>
      ))}
      <button className="button ghost" onClick={() => setBullets((bs) => [...bs, { id: newId(entry.id), text: "New accomplishment" }])}>+ Add bullet</button>
    </div>
  );
}

const isVideoUrl = (url: string) => /youtube\.com|youtu\.be|vimeo\.com|\.(mp4|webm|mov)(\?|$)/i.test(url);

function MediaEditor({ handle, entry, update, ai }: { handle: string; entry: Entry; update: Update; ai: boolean }) {
  const [url, setUrl] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState("");
  const setMedia = (fn: (m: Media[]) => Media[]) => update((e) => ({ ...e, media: fn(e.media) }));
  const add = (item: Omit<Media, "id">) => setMedia((m) => [...m, { id: newId("m"), ...item }]);

  async function upload(files: FileList) {
    setError("");
    for (const file of Array.from(files)) {
      setBusy(`Uploading ${file.name}…`);
      try {
        const { src } = await api.upload(handle, file);
        const type = file.type.startsWith("video/") ? "video" : file.type === "application/pdf" ? "article" : "image";
        add({ type, src, caption: file.name.replace(/\.[^.]+$/, "") });
      } catch (e) {
        setError((e as Error).message);
      }
    }
    setBusy(null);
  }

  async function addUrl(withSummary: boolean) {
    setError("");
    const href = url.trim();
    if (!/^https?:\/\//.test(href)) return setError("Start the link with https://");
    if (isVideoUrl(href)) {
      add({ type: "video", src: href });
    } else if (withSummary) {
      setBusy("Reading the page and summarizing it…");
      try {
        const page = await api.captureLink(handle, href);
        add({ type: page.type, src: href, caption: page.title, summary: page.summary });
      } catch (e) {
        setError(`${(e as Error).message}`);
        setBusy(null);
        return;
      }
    } else {
      add({ type: "link", src: href, caption: href.replace(/^https?:\/\/(www\.)?/, "") });
    }
    setUrl("");
    setBusy(null);
  }

  return (
    <div className="studio-stack tight">
      {entry.media.map((m) => (
        <div className="media-row" key={m.id}>
          <MediaThumb handle={handle} media={m} />
          <div className="grow studio-stack tight">
            <div className="studio-row">
              <select className="narrow" value={m.type} onChange={(e) => setMedia((ms) => ms.map((x) => (x.id === m.id ? { ...x, type: e.target.value as Media["type"] } : x)))}>
                <option value="image">Image</option>
                <option value="video">Video</option>
                <option value="article">Article</option>
                <option value="link">Link</option>
              </select>
              <TextInput placeholder="Caption" value={m.caption} onChange={(v) => setMedia((ms) => ms.map((x) => (x.id === m.id ? { ...x, caption: opt(v) } : x)))} />
              <button className="icon-button" title="Remove" onClick={() => setMedia((ms) => ms.filter((x) => x.id !== m.id))}>✕</button>
            </div>
            {(m.type === "article" || m.type === "link") && (
              <TextArea
                rows={2}
                placeholder="Summary (used when writing stories)"
                value={m.summary}
                onChange={(v) => setMedia((ms) => ms.map((x) => (x.id === m.id ? { ...x, summary: opt(v) } : x)))}
              />
            )}
          </div>
        </div>
      ))}
      <div className="studio-row">
        <label className="button ghost">
          ⬆ Upload photos or videos
          <input hidden type="file" multiple accept="image/*,video/mp4,video/webm,video/quicktime,application/pdf" onChange={(e) => e.target.files && upload(e.target.files)} />
        </label>
        <input className="grow" placeholder="Paste a link: article, project, YouTube…" value={url} onChange={(e) => setUrl(e.target.value)} />
        {ai && <button className="button" disabled={!url || !!busy} onClick={() => addUrl(true)}>Add with summary</button>}
        <button className="button ghost" disabled={!url || !!busy} onClick={() => addUrl(false)}>Add link</button>
      </div>
      {busy && <p className="muted">{busy}</p>}
      {error && <p className="studio-error">{error}</p>}
    </div>
  );
}

function MediaThumb({ handle, media }: { handle: string; media: Media }) {
  const src = studioMediaUrl(handle, media.src);
  if (media.type === "image") return <img className="media-thumb" src={src} alt="" />;
  if (media.type === "video" && !/^https?:/.test(media.src)) return <video className="media-thumb" src={src} muted />;
  return (
    <a className="media-thumb media-thumb-icon" href={src} target="_blank" rel="noreferrer" title={media.src}>
      {media.type === "video" ? "▶" : media.type === "article" ? "📰" : "🔗"}
    </a>
  );
}
