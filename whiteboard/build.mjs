import { build } from "esbuild";
import { readFile, writeFile } from "node:fs/promises";

const define = { "process.env.NODE_ENV": '"production"' };
const options = { bundle: true, minify: true, format: "esm", target: "es2022", define };
const assets = "node_modules/@excalidraw/excalidraw/dist/prod";

await build({
  ...options,
  entryPoints: ["board.jsx"],
  conditions: ["production"],
  outfile: "board.js",
  loader: { ".woff2": "dataurl" },
  external: ["./subset-worker.chunk.js"],
});
await build({
  ...options,
  entryPoints: [`${assets}/subset-worker.chunk.js`],
  outfile: "subset-worker.chunk.js",
});

for (const file of ["board.js", "subset-worker.chunk.js"]) {
  const code = await readFile(file, "utf8");
  const stripped = code.replace(/(VITE_APP_FIREBASE_CONFIG:)'[^']*'/g, "$1'{}'");
  if (stripped !== code) await writeFile(file, stripped);
  if (/VITE_APP_FIREBASE_CONFIG:'(?!\{\}')/.test(stripped)) {
    throw new Error(`${file} still carries the upstream Firebase config`);
  }
}
