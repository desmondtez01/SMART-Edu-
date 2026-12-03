import React from "react";
import { ErrorScreen } from "./layout/ScreenStates";

/* Last line of defence: a render error in any view shows a recoverable screen
   instead of unmounting the whole app to a blank page. */
export class ErrorBoundary extends React.Component {
  state = { error: null };

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    console.error("Unhandled UI error", error, info?.componentStack);
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="sm-root">
        <ErrorScreen
          message="Something went wrong displaying this page."
          onRetry={() => window.location.reload()}
        />
      </div>
    );
  }
}
