import { Component } from 'react';
import type { ErrorInfo, ReactNode } from 'react';

interface Props {
  children: ReactNode;
}
interface State {
  hasError: boolean;
}

export class ErrorBoundary extends Component<Props, State> {
  override state: State = { hasError: false };

  static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  override componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Pocket Calendar render failed:', error, info.componentStack);
  }

  override render() {
    if (this.state.hasError) {
      return (
        <main className="app-shell load-error">
          <h1>Pocket Calendar could not open</h1>
          <p role="alert">
            An unexpected error interrupted the interface. Your saved events
            have not been cleared.
          </p>
          <button
            type="button"
            className="primary"
            onClick={() => window.location.reload()}
          >
            Reload calendar
          </button>
        </main>
      );
    }
    return this.props.children;
  }
}
