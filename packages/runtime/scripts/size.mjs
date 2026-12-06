// Prints the minified + gzipped size of the visitor runtime as shipped (without the lazy editor).
import { build } from 'esbuild';
import { gzipSync } from 'node:zlib';
const r = await build({
  stdin: { contents: "import { startRuntime } from './dist/index.js'; startRuntime();", resolveDir: process.cwd() },
  bundle: true, minify: true, format: 'esm', write: false, target: 'es2020',
});
const code = r.outputFiles[0].contents;
console.log(`runtime: ${(code.length / 1024).toFixed(1)} KB min, ${(gzipSync(code).length / 1024).toFixed(1)} KB gzip`);
