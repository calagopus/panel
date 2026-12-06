import { build } from 'esbuild';
import fs from 'node:fs';

const options = {
  platform: 'node',
  sourcemap: true,
  ignoreAnnotations: true,
  format: 'cjs',
  target: 'es2022',
  outdir: 'lib',
  outbase: 'generator-src',
};

fs.rmSync('lib', { recursive: true, force: true });

await build({ ...options, entryPoints: fs.globSync('generator-src/**/*.{ts,tsx}') });
await build({
  ...options,
  entryPoints: ['generator-src/index.ts'],
  banner: { js: 'require("module-alias").addAlias("@", __dirname);' },
});
