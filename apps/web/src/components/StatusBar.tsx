import type { ReactElement } from "react";
import type { CompilationState } from "../hooks/useCompilation";

interface StatusBarProps {
  readonly compilation: CompilationState;
}

export function StatusBar({ compilation }: StatusBarProps): ReactElement {
  const { isReady, durationsMs, diagnostics, errorMessage } = compilation;
  const coldMs: number | undefined = durationsMs[0];
  const lastMs: number | undefined = durationsMs[durationsMs.length - 1];

  return (
    <footer className="status-bar">
      <div>
        {isReady ? "ready" : "loading compiler"} | compiles: {durationsMs.length} | cold: {formatMs(coldMs)} | last:{" "}
        {formatMs(lastMs)}
      </div>
      <div>recent: {durationsMs.map(formatMs).join(", ")}</div>
      {errorMessage === undefined ? null : <div className="error">{errorMessage}</div>}
      {diagnostics.map(
        (diagnostic, index): ReactElement => (
          <div className="error" key={index}>
            {diagnostic.severity} {diagnostic.path}:{diagnostic.range} {diagnostic.message}
          </div>
        ),
      )}
    </footer>
  );
}

function formatMs(value: number | undefined): string {
  if (value === undefined) {
    return "-";
  }
  return `${value.toFixed(0)} ms`;
}
