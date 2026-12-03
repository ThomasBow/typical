import { useEffect, useRef, type ReactElement } from "react";
import { renderToContainer } from "../preview/renderer";

interface PreviewProps {
  readonly vectorData: Uint8Array | undefined;
}

export function Preview({ vectorData }: PreviewProps): ReactElement {
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect((): void => {
    const container: HTMLDivElement | null = containerRef.current;
    if (container === null || vectorData === undefined) {
      return;
    }
    renderToContainer(container, vectorData).catch((error: unknown): void => {
      console.error("Preview render failed", error);
    });
  }, [vectorData]);

  return <div ref={containerRef} />;
}
