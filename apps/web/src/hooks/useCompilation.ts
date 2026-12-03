import { useEffect, useRef, useState } from "react";
import {
  CompilerClient,
  describeError,
  type CompileOutcome,
  type Diagnostic,
} from "@typst-collab/compiler-worker";
import { MAIN_FILE_ID, MAIN_FILE_PATH, SEED_FILES } from "../seedFiles";

const DEBOUNCE_MS: number = 150;
const MAX_DURATION_HISTORY: number = 30;

export interface CompilationState {
  readonly isReady: boolean;
  /** Last successfully compiled artifact. Kept while the document has errors. */
  readonly vectorData: Uint8Array | undefined;
  readonly diagnostics: readonly Diagnostic[];
  /** Compiler time per compile. Index 0 is the cold compile. */
  readonly durationsMs: readonly number[];
  readonly errorMessage: string | undefined;
}

const INITIAL_STATE: CompilationState = {
  isReady: false,
  vectorData: undefined,
  diagnostics: [],
  durationsMs: [],
  errorMessage: undefined,
};

export function useCompilation(mainContent: string): CompilationState {
  const clientRef = useRef<CompilerClient | null>(null);
  const [state, setState] = useState<CompilationState>(INITIAL_STATE);

  useEffect((): (() => void) => {
    const client: CompilerClient = new CompilerClient();
    let isDisposed: boolean = false;
    clientRef.current = client;

    startClient(client)
      .then((): void => {
        if (isDisposed === false) {
          setState((previous: CompilationState): CompilationState => ({ ...previous, isReady: true }));
        }
      })
      .catch((error: unknown): void => {
        if (isDisposed === false) {
          setState((previous: CompilationState): CompilationState => withError(previous, error));
        }
      });

    return (): void => {
      isDisposed = true;
      clientRef.current = null;
      client.dispose();
    };
  }, []);

  useEffect((): (() => void) | undefined => {
    const client: CompilerClient | null = clientRef.current;
    if (client === null || state.isReady === false) {
      return undefined;
    }

    const timer: number = window.setTimeout((): void => {
      compileMain(client, mainContent)
        .then((outcome: CompileOutcome): void => {
          setState((previous: CompilationState): CompilationState => applyOutcome(previous, outcome));
        })
        .catch((error: unknown): void => {
          setState((previous: CompilationState): CompilationState => withError(previous, error));
        });
    }, DEBOUNCE_MS);

    return (): void => {
      window.clearTimeout(timer);
    };
  }, [mainContent, state.isReady]);

  return state;
}

async function startClient(client: CompilerClient): Promise<void> {
  await client.init();
  await client.syncFiles(SEED_FILES, []);
}

async function compileMain(client: CompilerClient, content: string): Promise<CompileOutcome> {
  await client.syncFiles([{ kind: "text", id: MAIN_FILE_ID, path: MAIN_FILE_PATH, content }], []);
  return client.compile(MAIN_FILE_PATH);
}

function applyOutcome(previous: CompilationState, outcome: CompileOutcome): CompilationState {
  if (outcome.status === "superseded") {
    return previous;
  }
  return {
    ...previous,
    vectorData: outcome.vectorData ?? previous.vectorData,
    diagnostics: outcome.diagnostics,
    durationsMs: [...previous.durationsMs, outcome.durationMs].slice(-MAX_DURATION_HISTORY),
    errorMessage: undefined,
  };
}

function withError(previous: CompilationState, error: unknown): CompilationState {
  return { ...previous, errorMessage: describeError(error) };
}
