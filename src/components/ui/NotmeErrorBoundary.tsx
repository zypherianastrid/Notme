import { Component, type ErrorInfo, type ReactNode } from "react";
import { AlertTriangle, RotateCcw } from "lucide-react";
import { NotmeButton } from "./NotmeButton";

export interface NotmeErrorBoundaryProps {
  children: ReactNode;
  fallbackTitle?: string;
}

interface State {
  hasError: boolean;
  message: string;
}

// [OPTIMASI-#9] Global error boundary agar gangguan render modul tidak memicu layar putih total.
export class NotmeErrorBoundary extends Component<NotmeErrorBoundaryProps, State> {
  state: State = { hasError: false, message: "" };

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error.message || "Terjadi kesalahan tidak terduga." };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("[NotmeErrorBoundary]", error, info.componentStack);
  }

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className="flex h-full w-full flex-col items-center justify-center gap-3 bg-[var(--notme-bg-app)] p-8 text-center">
        <div className="flex h-11 w-11 items-center justify-center rounded-full bg-[var(--notme-danger-bg)] text-[var(--notme-danger-text)]">
          <AlertTriangle className="h-5 w-5" aria-hidden="true" />
        </div>
        <h2 className="m-0 text-base font-semibold text-[var(--notme-text-primary)]">
          {this.props.fallbackTitle ?? "Terjadi kendala saat menampilkan tampilan"}
        </h2>
        <p className="m-0 max-w-md text-xs text-[var(--notme-text-muted)]">{this.state.message}</p>
        <NotmeButton
          variant="primary"
          size="sm"
          leftIcon={<RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />}
          onClick={() => this.setState({ hasError: false, message: "" })}
        >
          Pulihkan tampilan
        </NotmeButton>
      </div>
    );
  }
}
