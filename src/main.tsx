import { Component, ErrorInfo, ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import { APP_VERSION_LABEL, forceCheckForAppUpdate } from './version';

interface ErrorBoundaryState {
  error: Error | null;
}

class AppErrorBoundary extends Component<{ children: ReactNode }, ErrorBoundaryState> {
  state: ErrorBoundaryState = { error: null };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('T50M Studio boot/render error:', error, info);
  }

  render() {
    if (this.state.error) {
      return (
        <div className="min-h-screen bg-[#F4F5F6] text-[#111315] flex items-center justify-center p-6">
          <div className="w-full max-w-md bg-white border border-[#DFE3E8] rounded-2xl p-5 space-y-3 shadow-xs">
            <h1 className="text-base font-semibold">Something went wrong</h1>
            <p className="text-xs text-[#59626D]">
              The app hit a runtime error while loading ({APP_VERSION_LABEL}).
            </p>
            <pre className="p-2.5 rounded-xl bg-[#F4F5F6] border border-[#DFE3E8] text-[11px] font-mono text-[#9E310E] whitespace-pre-wrap break-words max-h-40 overflow-y-auto">
              {this.state.error.message || String(this.state.error)}
            </pre>
            <button
              type="button"
              onClick={() => {
                void forceCheckForAppUpdate();
              }}
              className="w-full min-h-[44px] rounded-xl bg-[#111315] text-white text-sm font-semibold"
            >
              Clear cache &amp; reload
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

if ('serviceWorker' in navigator) {
  let refreshing = false;
  const hadController = Boolean(navigator.serviceWorker.controller);
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadController || refreshing) return;
    refreshing = true;
    window.location.reload();
  });
}

createRoot(document.getElementById('root')!).render(
  <AppErrorBoundary>
    <App />
  </AppErrorBoundary>
);
