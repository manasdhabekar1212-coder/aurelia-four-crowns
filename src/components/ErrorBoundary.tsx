import { Component, ErrorInfo, ReactNode } from 'react';

interface ErrorBoundaryProps {
  children: ReactNode;
  fallbackTitle?: string;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export default class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'Unexpected rendering error.',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('3D View Error:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0b0d11] p-6 text-center">
          <div className="max-w-md rounded-xl bg-[#131822] border border-white/15 p-6 space-y-4">
            <h2 className="font-display text-2xl text-[#f2ca63]">
              {this.props.fallbackTitle ?? '3D World Paused'}
            </h2>
            <p className="text-sm text-neutral-300 leading-relaxed">
              Your device could not start the 3D view. Please enable hardware acceleration or try opening the game in Chrome or Safari.
            </p>
            <p className="text-xs text-neutral-500 font-mono break-words">{this.state.message}</p>
            <div className="flex items-center justify-center gap-3 pt-2">
              <button
                onClick={() => this.setState({ hasError: false, message: '' })}
                className="px-5 py-2 rounded-lg bg-white/10 hover:bg-white/20 text-white text-sm font-medium transition-colors"
              >
                Try Again
              </button>
              <button
                onClick={() => window.location.reload()}
                className="px-5 py-2 rounded-lg bg-[#d9a94e] hover:bg-[#e7bd68] text-[#111216] text-sm font-semibold transition-colors"
              >
                Reload Game
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
