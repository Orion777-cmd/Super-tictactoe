import { Component, ReactNode } from "react";

interface State {
  error: Error | null;
}

// Catches render errors so a bug shows a recoverable screen instead of a
// blank page.
export default class ErrorBoundary extends Component<{ children: ReactNode }, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="void" style={{ padding: "0 16px" }}>
        <p className="eyebrow">Fatal exception</p>
        <h1>SYSTEM FAULT</h1>
        <p>Something broke while drawing this screen.</p>
        {import.meta.env.DEV && (
          <pre style={{ fontSize: 12, whiteSpace: "pre-wrap", textAlign: "left" }}>
            {this.state.error.message}
          </pre>
        )}
        <button className="btn btn-primary" onClick={() => window.location.assign("/")}>
          ↻ Reboot
        </button>
      </div>
    );
  }
}
