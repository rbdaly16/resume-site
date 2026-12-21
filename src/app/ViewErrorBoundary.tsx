import { Component, type ReactNode } from "react";
import { isStaleBuildError, reloadForNewBuild } from "./staleBuild";

/** Keeps one broken view from blanking the whole page; the other views stay usable. */
export class ViewErrorBoundary extends Component<{ viewLabel: string; children: ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null };

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  componentDidCatch(error: Error) {
    // A newer version of the site was published since this page loaded: fetch it.
    if (isStaleBuildError(error) && reloadForNewBuild()) return;
    console.error(`The ${this.props.viewLabel} view failed:`, error);
  }

  render() {
    if (!this.state.error) return this.props.children;
    if (isStaleBuildError(this.state.error)) {
      return (
        <main className="page-center">
          <h1>The site was just updated</h1>
          <p className="muted">Reload the page to get the newest version.</p>
          <p>
            <button type="button" onClick={() => window.location.reload()}>
              Reload
            </button>
          </p>
        </main>
      );
    }
    return (
      <main className="page-center">
        <h1>The {this.props.viewLabel} view couldn't load</h1>
        <p className="muted">{this.state.error.message}</p>
        <p className="muted">The other views above still work.</p>
      </main>
    );
  }
}
