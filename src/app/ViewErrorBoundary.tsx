import { Component, type ReactNode } from "react";

/** Keeps one broken view from blanking the whole page; the other views stay usable. */
export class ViewErrorBoundary extends Component<{ viewLabel: string; children: ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null };

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  componentDidCatch(error: Error) {
    console.error(`The ${this.props.viewLabel} view failed:`, error);
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <main className="page-center">
        <h1>The {this.props.viewLabel} view couldn't load</h1>
        <p className="muted">{this.state.error.message}</p>
        <p className="muted">The other views above still work.</p>
      </main>
    );
  }
}
