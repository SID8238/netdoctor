import React from 'react';
import {
  ExclamationTriangleIcon,
  ArrowPathIcon,
  HomeIcon,
  ChevronDownIcon,
  ChevronUpIcon,
} from '@heroicons/react/24/outline';

export default class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = {
      hasError: false,
      error: null,
      errorInfo: null,
      showDetails: false,
    };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    console.error('ErrorBoundary caught an error:', error, errorInfo);
    this.setState({ errorInfo });
  }

  handleReset = () => {
    this.setState({
      hasError: false,
      error: null,
      errorInfo: null,
      showDetails: false,
    });
    if (this.props.onReset) {
      this.props.onReset();
    }
  };

  handleReload = () => {
    window.location.reload();
  };

  toggleDetails = () => {
    this.setState((prev) => ({ showDetails: !prev.showDetails }));
  };

  getErrorMessage() {
    const { error } = this.state;
    if (!error) return 'An unexpected error occurred while rendering this module.';
    if (typeof error === 'string') return error;
    if (typeof error.message === 'string') return error.message;
    try {
      return JSON.stringify(error);
    } catch {
      return 'An unhandled exception occurred in the component hierarchy.';
    }
  }

  render() {
    if (this.state.hasError) {
      const errorMessage = this.getErrorMessage();
      const stack = this.state.error?.stack;
      const componentStack = this.state.errorInfo?.componentStack;

      return (
        <div className="min-h-[420px] flex items-center justify-center p-6">
          <div className="max-w-xl w-full bg-navy-900 border border-rose-500/40 rounded-2xl p-6 shadow-2xl text-center animate-fade-in">
            <div className="mx-auto w-14 h-14 rounded-full bg-rose-500/20 border border-rose-500/40 flex items-center justify-center mb-4">
              <ExclamationTriangleIcon className="w-7 h-7 text-rose-400" />
            </div>

            <h3 className="text-lg font-bold text-white tracking-tight mb-2">
              Application Error Encountered
            </h3>

            <p className="text-xs text-gray-400 mb-4 leading-relaxed">
              NetDoctor encountered an unexpected error while executing this module. You can try recovering the view, reloading the application, or returning to the central command dashboard.
            </p>

            {errorMessage && (
              <div className="bg-navy-950 p-3.5 rounded-xl border border-navy-800 text-[11px] font-mono text-rose-300 text-left mb-4 overflow-x-auto max-h-28 whitespace-pre-wrap break-words">
                {errorMessage}
              </div>
            )}

            {(stack || componentStack) && (
              <div className="mb-5 text-left">
                <button
                  type="button"
                  onClick={this.toggleDetails}
                  className="inline-flex items-center gap-1.5 text-[11px] font-mono text-cyan-400 hover:text-cyan-300 transition-colors"
                >
                  {this.state.showDetails ? (
                    <>
                      <ChevronUpIcon className="w-3.5 h-3.5" />
                      Hide Technical Stack Trace
                    </>
                  ) : (
                    <>
                      <ChevronDownIcon className="w-3.5 h-3.5" />
                      Show Technical Stack Trace
                    </>
                  )}
                </button>

                {this.state.showDetails && (
                  <div className="mt-2 bg-navy-950/90 border border-navy-800 rounded-xl p-3 text-[10px] font-mono text-gray-300 overflow-x-auto max-h-48 whitespace-pre leading-relaxed">
                    {stack && (
                      <div className="mb-2">
                        <span className="text-rose-400 font-bold block mb-1">Stack Trace:</span>
                        {stack}
                      </div>
                    )}
                    {componentStack && (
                      <div>
                        <span className="text-cyan-400 font-bold block mb-1">Component Stack:</span>
                        {componentStack}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={this.handleReset}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-navy-800 hover:bg-navy-700 text-xs font-semibold text-white border border-navy-700 transition-colors cursor-pointer"
              >
                <ArrowPathIcon className="w-3.5 h-3.5 text-cyan-400" />
                Try Again
              </button>

              <button
                type="button"
                onClick={this.handleReload}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-navy-800 hover:bg-navy-700 text-xs font-semibold text-gray-200 border border-navy-700 transition-colors cursor-pointer"
              >
                <ArrowPathIcon className="w-3.5 h-3.5 text-amber-400" />
                Reload Application
              </button>

              <a
                href="/"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-xs font-semibold text-white transition-colors cursor-pointer"
              >
                <HomeIcon className="w-3.5 h-3.5" />
                Home Dashboard
              </a>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

