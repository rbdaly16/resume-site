import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { listHandles, loadProfile } from "./profiles";
import type { Profile } from "../shared/schema";
import { displayName } from "../shared/names";

/** The home page: a list of everyone with a profile folder. */
export function Directory() {
  const [profiles, setProfiles] = useState<Profile[] | null>(null);

  useEffect(() => {
    document.title = "Resumes";
    Promise.all(listHandles().map(loadProfile)).then((results) =>
      setProfiles(results.flatMap((r) => (r.status === "ok" ? [r.profile] : []))),
    );
  }, []);

  return (
    <main className="directory">
      <h1>Resumes</h1>
      {!profiles ? (
        <p className="muted">Loading…</p>
      ) : (
        <ul className="directory-list">
          {profiles.map((p) => (
            <li key={p.handle}>
              <Link className="card directory-card" to={`/${p.handle}`}>
                <strong>{displayName(p)}</strong>
                <span className="muted">{p.headline}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
