import React, { ErrorInfo, ReactNode } from 'react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
}

export class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = {
      hasError: false,
      error: null,
    };
  }

  public static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, error };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('Uncaught error in TV Box App:', error, errorInfo);
  }

  public render() {
    if (this.state.hasError) {
      return (
        <div className="w-full h-screen bg-neutral-950 flex flex-col items-center justify-center p-6 text-center text-white">
          <div className="max-w-md p-6 bg-neutral-900 border border-neutral-800 rounded-2xl shadow-2xl space-y-4">
            <h2 className="text-xl font-bold text-amber-400">Sistema TV Box Ody</h2>
            <p className="text-sm text-neutral-300">
              Se ha producido un aviso en la interfaz. Puedes recuperar la vista del menú sin perder tus configuraciones.
            </p>
            <button
              type="button"
              onClick={() => {
                this.setState({ hasError: false, error: null });
                window.location.reload();
              }}
              className="px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-neutral-950 font-bold text-sm transition-colors shadow-lg"
            >
              Recuperar Menú Principal
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
