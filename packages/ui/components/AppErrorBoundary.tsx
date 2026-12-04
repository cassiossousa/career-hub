import {
  Component,
  type CSSProperties,
  type ErrorInfo,
  type ReactNode,
} from 'react';

// Last-resort fallback must render even when the theme/MUI tree is broken -
// plain elements + inline styles, deliberately sx-free.
const fallbackStyles: CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  gap: '1rem',
  padding: '2rem',
  fontFamily: 'system-ui, sans-serif',
};

interface AppErrorBoundaryProps {
  children: ReactNode;
  fallback?: ReactNode;
}

interface AppErrorBoundaryState {
  hasError: boolean;
}

export class AppErrorBoundary extends Component<
  AppErrorBoundaryProps,
  AppErrorBoundaryState
> {
  override state: AppErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): AppErrorBoundaryState {
    return { hasError: true };
  }

  override componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Unhandled render error', error, info.componentStack);
  }

  override render() {
    if (this.state.hasError) {
      return (
        this.props.fallback ?? (
          <div role="alert" style={fallbackStyles}>
            <p>Something went wrong. Please reload the page.</p>
            <button
              type="button"
              onClick={() => {
                window.location.reload();
              }}
              data-agent-id="button-reload"
            >
              Reload
            </button>
          </div>
        )
      );
    }
    return this.props.children;
  }
}
