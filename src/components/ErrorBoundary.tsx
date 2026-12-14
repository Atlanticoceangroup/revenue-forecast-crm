import { Component, type ErrorInfo, type ReactNode } from "react";

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  error: Error | null;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { error: null };

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("Erro não tratado na interface do CRM.", error, info.componentStack);
  }

  render() {
    if (this.state.error) {
      return (
        <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-tide-100 px-4 text-center">
          <h1 className="font-display text-xl font-semibold text-ocean-950">Algo deu errado</h1>
          <p className="max-w-md text-sm text-ocean-600">
            Ocorreu um erro inesperado na interface. Seus dados já salvos não foram afetados. Recarregue a página para
            continuar.
          </p>
          <button
            onClick={() => window.location.reload()}
            className="rounded-lg bg-ocean-950 px-4 py-2 text-sm font-semibold text-white hover:bg-ocean-800"
          >
            Recarregar
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}
