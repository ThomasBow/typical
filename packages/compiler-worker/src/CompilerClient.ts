import type { Diagnostic, ProjectFile, WorkerRequest, WorkerResponse } from "./protocol";

export type CompileOutcome =
  | {
      readonly status: "compiled";
      readonly vectorData: Uint8Array | undefined;
      readonly diagnostics: readonly Diagnostic[];
      readonly durationMs: number;
    }
  | { readonly status: "superseded" };

interface PendingRequest {
  readonly resolve: (response: WorkerResponse) => void;
  readonly reject: (error: Error) => void;
}

export class CompilerClient {
  private readonly worker: Worker;
  private readonly pending: Map<number, PendingRequest> = new Map<number, PendingRequest>();
  private nextRequestId: number = 1;
  private latestCompileRequestId: number = 0;

  public constructor() {
    this.worker = new Worker(new URL("./compiler.worker.ts", import.meta.url), { type: "module" });
    this.worker.onmessage = (event: MessageEvent<WorkerResponse>): void => {
      this.handleResponse(event.data);
    };
    this.worker.onerror = (event: ErrorEvent): void => {
      this.rejectAll(new Error(event.message));
    };
  }

  public async init(): Promise<void> {
    const response: WorkerResponse = await this.send({ type: "init", requestId: this.allocateRequestId() });
    this.expectResponse(response, "ready");
  }

  public async syncFiles(upserts: readonly ProjectFile[], removedIds: readonly string[]): Promise<void> {
    const response: WorkerResponse = await this.send({
      type: "syncFiles",
      requestId: this.allocateRequestId(),
      upserts,
      removedIds,
    });
    this.expectResponse(response, "synced");
  }

  /**
   * Resolves as "superseded" when a newer compile was requested while this one
   * was running, so callers never render a stale result.
   */
  public async compile(mainFilePath: string): Promise<CompileOutcome> {
    const requestId: number = this.allocateRequestId();
    this.latestCompileRequestId = requestId;

    const response: WorkerResponse = await this.send({ type: "compile", requestId, mainFilePath });
    const compiled = this.expectResponse(response, "compiled");

    if (compiled.requestId < this.latestCompileRequestId) {
      return { status: "superseded" };
    }
    return {
      status: "compiled",
      vectorData: compiled.vectorData,
      diagnostics: compiled.diagnostics,
      durationMs: compiled.durationMs,
    };
  }

  public dispose(): void {
    this.worker.terminate();
    this.rejectAll(new Error("Compiler client disposed"));
  }

  private allocateRequestId(): number {
    const requestId: number = this.nextRequestId;
    this.nextRequestId += 1;
    return requestId;
  }

  private send(request: WorkerRequest): Promise<WorkerResponse> {
    return new Promise<WorkerResponse>((resolve, reject): void => {
      this.pending.set(request.requestId, { resolve, reject });
      this.worker.postMessage(request);
    });
  }

  private handleResponse(response: WorkerResponse): void {
    const pending: PendingRequest | undefined = this.pending.get(response.requestId);
    if (pending === undefined) {
      return;
    }
    this.pending.delete(response.requestId);
    pending.resolve(response);
  }

  private rejectAll(error: Error): void {
    for (const pending of this.pending.values()) {
      pending.reject(error);
    }
    this.pending.clear();
  }

  private expectResponse<T extends WorkerResponse["type"]>(
    response: WorkerResponse,
    expectedType: T,
  ): Extract<WorkerResponse, { type: T }> {
    if (response.type === "failed") {
      throw new Error(response.message);
    }
    if (response.type === expectedType) {
      return response as Extract<WorkerResponse, { type: T }>;
    }
    throw new Error(`Unexpected response "${response.type}", expected "${expectedType}"`);
  }
}
