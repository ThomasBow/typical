import { createTypstCompiler, loadFonts, type TypstCompiler } from "@myriaddreamin/typst.ts";
import compilerWasmUrl from "@myriaddreamin/typst-ts-web-compiler/wasm?url";
import { describeError } from "./describeError";
import type {
  CompileRequest,
  CompiledResponse,
  Diagnostic,
  InitRequest,
  ProjectFile,
  ReadyResponse,
  SyncFilesRequest,
  SyncedResponse,
  WorkerRequest,
  WorkerResponse,
} from "./protocol";

interface WorkerScope {
  onmessage: ((event: MessageEvent<WorkerRequest>) => void) | null;
  postMessage(message: WorkerResponse, transfer: Transferable[]): void;
}

/**
 * Holds one long-lived compiler so that Typst's memoized state survives
 * between compiles. Never recreate it per edit.
 */
class CompilerService {
  private readonly compiler: TypstCompiler = createTypstCompiler();
  private readonly pathsById: Map<string, string> = new Map<string, string>();

  public async handle(request: WorkerRequest): Promise<WorkerResponse> {
    switch (request.type) {
      case "init":
        return this.handleInit(request);
      case "syncFiles":
        return this.handleSyncFiles(request);
      case "compile":
        return this.handleCompile(request);
    }
  }

  private async handleInit(request: InitRequest): Promise<ReadyResponse> {
    // Without loadFonts the compiler has no fonts and every document compiles
    // to an empty page. This fetches the default text fonts from a CDN.
    // Replace with self-hosted font URLs before collaboration work starts.
    await this.compiler.init({
    getModule: (): string => compilerWasmUrl,
      beforeBuild: [loadFonts([], { assets: ["text"] })],
    });
    return { type: "ready", requestId: request.requestId };
  }

  private handleSyncFiles(request: SyncFilesRequest): SyncedResponse {
    for (const id of request.removedIds) {
      this.removeFile(id);
    }
    for (const file of request.upserts) {
      this.upsertFile(file);
    }
    return { type: "synced", requestId: request.requestId };
  }

  private async handleCompile(request: CompileRequest): Promise<CompiledResponse> {
    const startedAt: number = performance.now();
    const outcome = await this.compiler.compile({
      mainFilePath: request.mainFilePath,
      diagnostics: "full",
    });
    const durationMs: number = performance.now() - startedAt;
    const diagnostics: readonly Diagnostic[] = outcome.diagnostics ?? [];

    return {
      type: "compiled",
      requestId: request.requestId,
      vectorData: outcome.result,
      diagnostics,
      durationMs,
    };
  }

  private upsertFile(file: ProjectFile): void {
    const previousPath: string | undefined = this.pathsById.get(file.id);
    if (previousPath !== undefined && previousPath !== file.path) {
      this.compiler.unmapShadow(previousPath);
    }
    this.pathsById.set(file.id, file.path);

    if (file.kind === "text") {
      this.compiler.addSource(file.path, file.content);
      return;
    }
    this.compiler.mapShadow(file.path, file.bytes);
  }

  private removeFile(id: string): void {
    const path: string | undefined = this.pathsById.get(id);
    if (path === undefined) {
      return;
    }
    this.compiler.unmapShadow(path);
    this.pathsById.delete(id);
  }
}

const workerScope: WorkerScope = self as unknown as WorkerScope;
const service: CompilerService = new CompilerService();

// Requests run strictly in arrival order. A compile must never overtake the
// file sync that was posted before it.
let queue: Promise<void> = Promise.resolve();

workerScope.onmessage = (event: MessageEvent<WorkerRequest>): void => {
  const request: WorkerRequest = event.data;
  queue = queue.then((): Promise<void> => respondTo(request));
};

async function respondTo(request: WorkerRequest): Promise<void> {
  try {
    postResponse(await service.handle(request));
  } catch (error: unknown) {
    postResponse({ type: "failed", requestId: request.requestId, message: describeError(error) });
  }
}

function postResponse(response: WorkerResponse): void {
  if (response.type === "compiled" && response.vectorData !== undefined) {
    // Transfer instead of copying the artifact. The cast is needed because
    // Uint8Array.buffer is typed as ArrayBufferLike.
    workerScope.postMessage(response, [response.vectorData.buffer as ArrayBuffer]);
    return;
  }
  workerScope.postMessage(response, []);
}
