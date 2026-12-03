import { useState, type ReactElement } from "react";
import { Editor } from "./components/Editor";
import { Preview } from "./components/Preview";
import { StatusBar } from "./components/StatusBar";
import { useCompilation, type CompilationState } from "./hooks/useCompilation";
import { MAIN_SEED_CONTENT } from "./seedFiles";

export function App(): ReactElement {
  const [mainContent, setMainContent] = useState<string>(MAIN_SEED_CONTENT);
  const compilation: CompilationState = useCompilation(mainContent);

  return (
    <div className="layout">
      <section className="pane">
        <Editor initialContent={MAIN_SEED_CONTENT} onChange={setMainContent} />
      </section>
      <section className="pane">
        <Preview vectorData={compilation.vectorData} />
      </section>
      <StatusBar compilation={compilation} />
    </div>
  );
}
