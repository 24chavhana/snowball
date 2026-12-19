import { execFileSync } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const backendRoot = resolve(__dirname, '..');
const repoRoot = resolve(backendRoot, '..');
const esbuildBin = resolve(repoRoot, 'node_modules', '.bin', 'esbuild');
const outBase = resolve(backendRoot, 'build');

const HANDLERS = [
  'analyze',
  'plan',
  'getPlan',
  'whatif',
  'ticketUploadUrl',
  'ticketParse',
  'copilot',
  'notify',
];

rmSync(outBase, { recursive: true, force: true });

for (const name of HANDLERS) {
  const entry = resolve(backendRoot, 'src', 'handlers', `${name}.ts`);
  const outDir = resolve(outBase, name);
  mkdirSync(outDir, { recursive: true });

  execFileSync(
    esbuildBin,
    [
      entry,
      '--bundle',
      '--platform=node',
      '--target=node24',
      '--format=cjs',
      '--minify',
      `--outfile=${resolve(outDir, 'index.js')}`,
    ],
    { stdio: 'inherit', cwd: backendRoot },
  );

  // Explicit CJS package.json so Lambda treats index.js as CommonJS cleanly
  writeFileSync(
    resolve(outDir, 'package.json'),
    JSON.stringify({ name: `snowball-${name.toLowerCase()}`, version: '1.0.0', type: 'commonjs' }) + '\n',
  );
}

console.log(`Bundled ${HANDLERS.length} Lambda handlers into ${outBase}`);
