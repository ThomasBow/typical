import { EditorState } from "@codemirror/state";
import { EditorView } from "@codemirror/view";
import { basicSetup } from "codemirror";
import { useEffect, useRef, type ReactElement } from "react";

interface EditorProps {
  readonly initialContent: string;
  readonly onChange: (content: string) => void;
}

export function Editor({ initialContent, onChange }: EditorProps): ReactElement {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const onChangeRef = useRef<(content: string) => void>(onChange);

  useEffect((): void => {
    onChangeRef.current = onChange;
  }, [onChange]);

  useEffect((): (() => void) | undefined => {
    const container: HTMLDivElement | null = containerRef.current;
    if (container === null) {
      return undefined;
    }

    const view: EditorView = new EditorView({
      parent: container,
      state: EditorState.create({
        doc: initialContent,
        extensions: [
          basicSetup,
          EditorView.updateListener.of((update): void => {
            if (update.docChanged) {
              onChangeRef.current(update.state.doc.toString());
            }
          }),
        ],
      }),
    });

    return (): void => {
      view.destroy();
    };
    // The editor owns its document after creation. Re-running this effect
    // would discard the user's edits.
  }, []);

  return <div className="editor" ref={containerRef} />;
}
