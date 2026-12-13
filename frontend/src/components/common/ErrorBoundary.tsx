import React, { Component, ErrorInfo, ReactNode } from 'react';
import { AlertTriangle, RotateCw, RefreshCw } from 'lucide-react';

interface ErrorBoundaryProps {
  children: ReactNode;
  fallback?: ReactNode | ((props: { error: Error | null; resetError: () => void }) => ReactNode);
  onError?: (error: Error, errorInfo: ErrorInfo) => void;
  title?: string;
}

interface ErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
  errorInfo: ErrorInfo | null;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  public state: ErrorBoundaryState = {
    hasError: false,
    error: null,
    errorInfo: null,
  };

  public static getDerivedStateFromError(error: Error): Partial<ErrorBoundaryState> {
    return { hasError: true, error };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    this.setState({ errorInfo });
    if (this.props.onError) {
      this.props.onError(error, errorInfo);
    }
    // Log to console for debugging
    console.error('ErrorBoundary caught an unhandled runtime error:', error, errorInfo);
  }

  public resetError = () => {
    this.setState({ hasError: false, error: null, errorInfo: null });
  };

  public render() {
    if (this.state.hasError) {
      if (typeof this.props.fallback === 'function') {
        return this.props.fallback({
          error: this.state.error,
          resetError: this.resetError,
        });
      }

      if (this.props.fallback) {
        return this.props.fallback;
      }

      return (
        <div className="w-full h-full min-h-[300px] flex flex-col items-center justify-center p-6 bg-navy-950/90 border border-navy-800 rounded-xl text-center select-none">
          <div className="w-14 h-14 rounded-2xl bg-rose-500/10 border border-rose-500/30 flex items-center justify-center text-rose-400 mb-4 shadow-lg shadow-rose-500/10">
            <AlertTriangle className="w-7 h-7" />
          </div>

          <h3 className="text-base font-bold text-white mb-1.5">
            {this.props.title || 'حدث استثناء غير متوقع في واجهة العرض'}
          </h3>

          <p className="text-xs text-gray-400 max-w-md mb-4 leading-relaxed">
            تم اعتراض خطأ في شجرة المكونات وتفادي انهيار الصفحة. يمكنك إعادة محاولة العرض أو تحديث الصفحة.
          </p>

          {this.state.error && (
            <div className="w-full max-w-lg mb-5 p-3 rounded-lg bg-navy-900 border border-navy-800 text-left overflow-x-auto text-[11px] font-mono text-rose-300">
              <span className="text-gray-500 select-none">$ error: </span>
              {this.state.error.message || String(this.state.error)}
            </div>
          )}

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={this.resetError}
              className="px-4 py-2 rounded-lg bg-gold-500 hover:bg-gold-600 text-navy-950 font-bold text-xs flex items-center gap-1.5 transition-colors shadow-md shadow-gold-500/20"
            >
              <RotateCw className="w-3.5 h-3.5" />
              <span>إعادة تحميل المكوّن</span>
            </button>

            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-4 py-2 rounded-lg bg-navy-900 hover:bg-navy-800 border border-navy-750 text-gray-300 font-medium text-xs flex items-center gap-1.5 transition-colors"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>تحديث الصفحة بالكامل</span>
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

export default ErrorBoundary;
