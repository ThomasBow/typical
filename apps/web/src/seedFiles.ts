import type { TextFile } from "@typst-collab/compiler-worker";

export const MAIN_FILE_ID: string = "file-main";
export const MAIN_FILE_PATH: string = "/main.typ";

export const MAIN_SEED_CONTENT: string = `#import "lib.typ": greet

= Phase 0 spike

#greet("collaborators")

#lorem(120)
`;

export const SEED_FILES: readonly TextFile[] = [
  { kind: "text", id: MAIN_FILE_ID, path: MAIN_FILE_PATH, content: MAIN_SEED_CONTENT },
  { kind: "text", id: "file-lib", path: "/lib.typ", content: "#let greet(name) = [Hello, #name!]\n" },
];
