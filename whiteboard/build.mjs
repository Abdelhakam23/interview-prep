import { build } from "esbuild";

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
