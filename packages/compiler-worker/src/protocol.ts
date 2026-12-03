/**
 * Messages exchanged between the main thread and the compiler worker.
 *
 * Files are identified by a stable id. The path is a mutable property, so a
 * rename is an upsert with the same id and a new path.
 */

export interface TextFile {
  readonly kind: "text";
  readonly id: string;
  readonly path: string;
  readonly content: string;
}

export interface BinaryFile {
  readonly kind: "binary";
  readonly id: string;
  readonly path: string;
  readonly bytes: Uint8Array;
}

export type ProjectFile = TextFile | BinaryFile;

export interface Diagnostic {
  readonly package: string;
  readonly path: string;
  readonly severity: string;
  readonly range: string;
  readonly message: string;
}

export interface InitRequest {
  readonly type: "init";
  readonly requestId: number;
}

export interface SyncFilesRequest {
  readonly type: "syncFiles";
  readonly requestId: number;
  readonly upserts: readonly ProjectFile[];
  readonly removedIds: readonly string[];
}

export interface CompileRequest {
  readonly type: "compile";
  readonly requestId: number;
  readonly mainFilePath: string;
}

export type WorkerRequest = InitRequest | SyncFilesRequest | CompileRequest;

export interface ReadyResponse {
  readonly type: "ready";
  readonly requestId: number;
}

export interface SyncedResponse {
  readonly type: "synced";
  readonly requestId: number;
}

export interface CompiledResponse {
  readonly type: "compiled";
  readonly requestId: number;
  /** Undefined when the document has errors. Keep rendering the last good one. */
  readonly vectorData: Uint8Array | undefined;
  readonly diagnostics: readonly Diagnostic[];
  /** Time spent inside the compiler, excluding message passing. */
  readonly durationMs: number;
}

export interface FailedResponse {
  readonly type: "failed";
  readonly requestId: number;
  readonly message: string;
}

export type WorkerResponse = ReadyResponse | SyncedResponse | CompiledResponse | FailedResponse;
