import { Component, type ReactNode } from 'react';
import { ErrorState } from './ErrorState';

type Props = { children: ReactNode };
type State = { error: unknown };

/** Catches a page that throws while rendering, so the app shows an error
 * with Retry instead of a blank screen. */
export class PageErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: unknown): State {
    return { error };
  }

  componentDidCatch(error: unknown) {
    // Kept in the console for whoever is debugging.
    console.info('Page failed to render', error);
  }

  render() {
    if (this.state.error) {
      return <ErrorState error={this.state.error} onRetry={() => this.setState({ error: null })} />;
    }
    return this.props.children;
  }
}
