import { createTypstRenderer, type RenderSession, type TypstRenderer } from "@myriaddreamin/typst.ts";
import rendererWasmUrl from "@myriaddreamin/typst-ts-renderer/wasm?url";

let rendererPromise: Promise<TypstRenderer> | undefined;
let renderQueue: Promise<void> = Promise.resolve();
let latestRenderId: number = 0;

/**
 * Renders on the main thread. Jobs run one at a time and a job is skipped when
 * a newer one was queued behind it.
 */
export function renderToContainer(container: HTMLElement, vectorData: Uint8Array): Promise<void> {
  latestRenderId += 1;
  const renderId: number = latestRenderId;

  const job: Promise<void> = renderQueue.then((): Promise<void> => renderIfLatest(container, vectorData, renderId));
  renderQueue = job.catch((): void => undefined);
  return job;
}

async function renderIfLatest(container: HTMLElement, vectorData: Uint8Array, renderId: number): Promise<void> {
  if (renderId < latestRenderId) {
    return;
  }
  const renderer: TypstRenderer = await getRenderer();

  await renderer.runWithSession(async (session: RenderSession): Promise<void> => {
    renderer.manipulateData({ renderSession: session, action: "reset", data: vectorData });
    // Do not use renderToSvg here. It panics unless a global typstProcessSvg
    // hook exists, which typst.ts does not define. The string API has no such
    // dependency.
    const svg: string = await renderer.renderSvg({ renderSession: session });
    container.innerHTML = svg;
  });
}

function getRenderer(): Promise<TypstRenderer> {
  if (rendererPromise === undefined) {
    rendererPromise = createInitialisedRenderer();
  }
  return rendererPromise;
}

async function createInitialisedRenderer(): Promise<TypstRenderer> {
  const renderer: TypstRenderer = createTypstRenderer();
  await renderer.init({ getModule: (): string => rendererWasmUrl });
  return renderer;
}
