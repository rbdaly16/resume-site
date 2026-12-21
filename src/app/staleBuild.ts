/**
 * After a deploy, the old build's code files are gone. A tab (or a cached page, which GitHub
 * Pages keeps for 10 minutes) still running the old build then fails to load the next view's
 * file. Reloading once fetches the new build.
 */
const KEY = "reloaded-for-new-build";

/** Is this the error a browser gives when a lazily loaded file is missing? */
export const isStaleBuildError = (e: unknown) =>
  /dynamically imported module|Importing a module script failed|error loading dynamically imported module|Unable to preload CSS/i.test(
    e instanceof Error ? e.message : String(e),
  );

/** Reload the page, at most once a minute per tab so a real outage can't loop. True if it reloaded. */
export function reloadForNewBuild(): boolean {
  try {
    const last = Number(sessionStorage.getItem(KEY) ?? 0);
    if (Date.now() - last < 60_000) return false;
    sessionStorage.setItem(KEY, String(Date.now()));
  } catch {
    return false;
  }
  window.location.reload();
  return true;
}
