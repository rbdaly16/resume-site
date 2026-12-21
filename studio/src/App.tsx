import { useEffect, useState } from "react";
import { api, type Status } from "./api";
import { useDraft, type SaveState } from "./useDraft";
import { TABS, type TabId } from "./tabs";

/** Location is "#/<handle>/<tab>", so a refresh keeps your place. */
function readHash(): { handle: string | null; tab: TabId } {
  const [, handle, tab] = location.hash.split("/");
  return { handle: handle || null, tab: (TABS.find((t) => t.id === tab)?.id ?? "setup") as TabId };
}

export function App() {
  const [status, setStatus] = useState<Status | null>(null);
  const [{ handle, tab }, setRoute] = useState(readHash);

  useEffect(() => {
    api.status().then(setStatus);
    const onHash = () => setRoute(readHash());
    addEventListener("hashchange", onHash);
    return () => removeEventListener("hashchange", onHash);
  }, []);

  const go = (h: string, t: TabId = "setup") => (location.hash = `/${h}/${t}`);

  if (!status) return <main className="page-center muted">Loading…</main>;
  if (!handle) return <ProfilePicker status={status} onOpen={go} />;
  return <Editor key={handle} handle={handle} tab={tab} ai={status.ai} onTab={(t) => go(handle, t)} />;
}

function ProfilePicker({ status, onOpen }: { status: Status; onOpen: (handle: string) => void }) {
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  async function create() {
    try {
      onOpen((await api.create(name)).handle);
    } catch (e) {
      setError((e as Error).message);
    }
  }
  return (
    <main className="studio-picker">
      <h1>Studio</h1>
      <p className="muted">Edit a profile. Changes save into this project's <code>profiles/</code> folder; commit and push to publish.</p>
      <ul className="directory-list">
        {status.profiles.map((p) => (
          <li key={p.handle}>
            <button className="card directory-card studio-pick" onClick={() => onOpen(p.handle)}>
              <strong>{p.name}</strong>
              <span className="muted">/{p.handle}{p.errors.length ? ` · ${p.errors.length} problem(s)` : ""}</span>
            </button>
          </li>
        ))}
      </ul>
      <form className="studio-row" onSubmit={(e) => { e.preventDefault(); create(); }}>
        <input placeholder="New person's full name" value={name} onChange={(e) => setName(e.target.value)} />
        <button className="button" disabled={!name.trim()}>Create profile</button>
      </form>
      {error && <p className="studio-error">{error}</p>}
    </main>
  );
}

function SaveBadge({ save }: { save: SaveState }) {
  const text = {
    saved: "✓ Saved",
    saving: "Saving…",
    dirty: "Unsaved changes…",
    invalid: "Not saved: fix the highlighted problem",
    error: "Couldn't save",
  }[save.kind];
  return (
    <span className={`save-badge save-${save.kind}`} title={save.kind === "error" ? save.message : undefined}>
      {text}
    </span>
  );
}

function Editor({ handle, tab, ai, onTab }: { handle: string; tab: TabId; ai: boolean; onTab: (t: TabId) => void }) {
  const draft = useDraft(handle);
  const Tab = TABS.find((t) => t.id === tab)!.Component;

  return (
    <div className="studio">
      <header className="studio-header">
        <a className="brand" href="#/">Studio</a>
        <span className="muted">/{handle}</span>
        <nav className="view-switcher" aria-label="Sections">
          {TABS.map((t) => (
            <button key={t.id} className={t.id === tab ? "active" : ""} onClick={() => onTab(t.id)}>
              {t.label}
            </button>
          ))}
        </nav>
        <SaveBadge save={draft.save} />
      </header>

      {!ai && (
        <p className="studio-banner">
          Claude isn't connected, so importing, link summaries and stories are turned off. Run <code>ant auth login</code>{" "}
          or put <code>ANTHROPIC_API_KEY=…</code> in a <code>.env</code> file in the project folder, then restart <code>npm run studio</code>.
        </p>
      )}
      {draft.save.kind === "invalid" && (
        <ul className="studio-errors">{draft.save.errors.map((e) => <li key={e}>{e}</li>)}</ul>
      )}
      {draft.save.kind === "error" && <p className="studio-error">{draft.save.message}</p>}

      <main className="studio-main">
        {draft.loadErrors ? (
          <div className="card">
            <h2>This profile.json has errors</h2>
            <p className="muted">Fix them in the file, then reload.</p>
            <ul>{draft.loadErrors.map((e) => <li key={e}>{e}</li>)}</ul>
          </div>
        ) : !draft.draft ? (
          <p className="muted">Loading…</p>
        ) : (
          <Tab handle={handle} profile={draft.draft} draft={draft} ai={ai} />
        )}
      </main>
    </div>
  );
}
