import { Suspense, useEffect, useMemo, useState, type CSSProperties } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { loadProfile, resolveMediaUrl, type LoadResult } from "./profiles";
import { ProfileContext } from "./ProfileContext";
import { NotFound } from "./NotFound";
import { ViewErrorBoundary } from "./ViewErrorBoundary";
import { VIEWS, findView } from "../views";
import { displayName } from "../shared/names";

export function ProfilePage() {
  const { handle = "" } = useParams();
  const [params, setParams] = useSearchParams();
  const [result, setResult] = useState<LoadResult | null>(null);
  const view = findView(params.get("view"));

  useEffect(() => {
    let live = true;
    setResult(null);
    loadProfile(handle).then((r) => live && setResult(r));
    return () => {
      live = false;
    };
  }, [handle]);

  const ctx = useMemo(
    () =>
      result?.status === "ok"
        ? { profile: result.profile, mediaUrl: (src: string) => resolveMediaUrl(handle, src) }
        : null,
    [result, handle],
  );

  useEffect(() => {
    if (ctx) document.title = `${displayName(ctx.profile)} — ${view.label}`;
  }, [ctx, view]);

  if (!result) return <main className="page-center muted">Loading…</main>;
  if (result.status === "not-found") return <NotFound message={`No one has the handle "${handle}" yet.`} />;
  if (result.status === "invalid")
    return (
      <main className="page-center">
        <h1>This profile has errors</h1>
        <ul className="muted">{result.errors.map((e) => <li key={e}>{e}</li>)}</ul>
      </main>
    );

  const { profile } = ctx!;
  const style = profile.theme.accent ? ({ "--accent": profile.theme.accent } as CSSProperties) : undefined;

  return (
    <ProfileContext.Provider value={ctx}>
      <div className={`profile-page view-${view.id}`} style={style}>
        {!view.fullscreen && (
          <header className="site-header">
            <nav className="nav">
              <Link className="brand" to={`/${profile.handle}`}>{displayName(profile)}</Link>
              <div className="view-switcher" role="tablist" aria-label="Choose a view">
                {VIEWS.filter((v) => !v.hidden).map((v) => (
                  <button
                    key={v.id}
                    role="tab"
                    aria-selected={v.id === view.id}
                    className={v.id === view.id ? "active" : ""}
                    onClick={() => setParams(v.id === VIEWS[0].id ? {} : { view: v.id })}
                  >
                    <span aria-hidden>{v.icon}</span> {v.label}
                  </button>
                ))}
              </div>
            </nav>
          </header>
        )}
        <ViewErrorBoundary key={view.id} viewLabel={view.label}>
          <Suspense fallback={<main className="page-center muted">Loading…</main>}>
            <view.Component />
          </Suspense>
        </ViewErrorBoundary>
      </div>
    </ProfileContext.Provider>
  );
}
