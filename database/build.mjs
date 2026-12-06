import { build } from 'esbuild';
import fs from 'node:fs';

const options = {
  platform: 'node',
  sourcemap: true,
  ignoreAnnotations: true,
  format: 'cjs',
  target: 'es2022',
  outdir: 'lib',
  outbase: 'src',
};

fs.rmSync('lib', { recursive: true, force: true });

await build({ ...options, entryPoints: fs.globSync('src/**/*.{ts,tsx}') });
await build({
  ...options,
  entryPoints: ['src/index.ts'],
  banner: { js: 'require("module-alias").addAlias("@", __dirname);' },
});

fs.mkdirSync('lib/schema/extensions', { recursive: true });
