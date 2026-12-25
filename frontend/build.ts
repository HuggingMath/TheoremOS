#!/usr/bin/env bun
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';

const [harnessPath, outputPath, action = 'all', ...command] = process.argv.slice(2);
const buildScripts = {
  web: ['build-web.ts'],
  site: ['build-site.ts'],
  all: ['build-web.ts', 'build-site.ts'],
} as const;
if (
  !harnessPath ||
  !outputPath ||
  (action === 'run' ? !command.length : !Object.hasOwn(buildScripts, action) || command.length)
)
  throw new Error('Usage: bun frontend/build.ts HARNESS OUTPUT [web|site|all|run COMMAND [ARGS...]]');

const frontend = import.meta.dirname;
const product = path.dirname(frontend);
const harness = fs.realpathSync(harnessPath);
const output = path.resolve(outputPath);
const dependencies = fs.realpathSync(path.join(harness, 'node_modules'));
const git = (root: string, ...args: string[]) =>
  execFileSync('git', ['-C', root, ...args], { encoding: 'utf8' }).trim();
const harnessCommit = git(harness, 'rev-parse', 'HEAD');
const frontendCommit = git(product, 'rev-parse', 'HEAD');
const modified = !!git(product, 'status', '--porcelain', '--', 'frontend');
const sourceRoots = new Set([
  '.github',
  'accepted',
  'apps',
  'bin',
  'docs',
  'examples',
  'in-progress',
  'LICENSES',
  'ops',
  'research',
  'resources',
  'rust',
  'scripts',
  'skills',
  'src',
  'submitted',
  'tests',
  'third_party',
]);
// Custom commands may inspect historical experiments. Web and site builds use the curated proof records.
if (action === 'run') sourceRoots.add('results');
const rootFiles = new Set([
  '.prettierignore',
  '.prettierrc.json',
  'AGENTS.md',
  'bun.lock',
  'Cargo.lock',
  'Cargo.toml',
  'CITATION.cff',
  'CONTRIBUTING.md',
  'CONTRIBUTING.zh-CN.md',
  'extraction.json',
  'LICENSE',
  'NOTICE',
  'package.json',
  'README.md',
  'README.zh-CN.md',
  'SECURITY.md',
  'tsconfig.json',
  'vitest.config.ts',
]);

fs.mkdirSync(output, { recursive: true });
const stage = fs.mkdtempSync(path.join(path.dirname(output), '.theoremos-frontend-'));
try {
  // The build reads the runtime contracts and public proof records from the selected checkout.
  // Copy tracked files only. In particular, a product checkout nested in the harness is never staged.
  const tracked = execFileSync('git', ['-C', harness, 'ls-files', '-z'], { encoding: 'utf8' });
  for (const file of new Set(tracked.split('\0'))) {
    const [top, child] = file.split('/');
    if (!(child ? sourceRoots.has(top) : rootFiles.has(file))) continue;
    const from = path.join(harness, file);
    if (!fs.existsSync(from)) continue;
    const to = path.join(stage, file);
    fs.mkdirSync(path.dirname(to), { recursive: true });
    fs.copyFileSync(from, to);
  }
  for (const directory of ['apps', 'docs', 'scripts', 'tests']) {
    const source = path.join(frontend, directory);
    if (fs.existsSync(source)) fs.cpSync(source, path.join(stage, directory), { recursive: true });
  }
  fs.symlinkSync(dependencies, path.join(stage, 'node_modules'), 'dir');
  if (action === 'run') fs.symlinkSync(fs.realpathSync(output), path.join(stage, 'out'), 'dir');

  const run = (executable: string, args: readonly string[]) => {
    const result = spawnSync(executable, args, {
      cwd: stage,
      stdio: 'inherit',
      env: {
        ...process.env,
        CARGO_TARGET_DIR: path.resolve(process.env.CARGO_TARGET_DIR || path.join(harness, 'target')),
        THEOREMOS_FRONTEND_STAGE: '1',
        THEOREMOS_SOURCE_COMMIT: frontendCommit,
        THEOREMOS_HARNESS_COMMIT: harnessCommit,
        THEOREMOS_FRONTEND_MODIFIED: modified ? '1' : '',
      },
    });
    if (result.error) throw result.error;
    return result.status ?? 1;
  };
  if (action === 'run') process.exitCode = run(command[0], command.slice(1));
  else {
    for (const script of buildScripts[action as keyof typeof buildScripts]) {
      const status = run(process.execPath, [path.join('scripts', script)]);
      if (status !== 0) throw new Error(`${script} exited with status ${status}`);
    }
    const built = path.join(stage, 'out');
    for (const name of fs.readdirSync(built)) {
      const target = path.join(output, name);
      fs.rmSync(target, { recursive: true, force: true });
      fs.renameSync(path.join(built, name), target);
    }
  }
} finally {
  fs.rmSync(stage, { recursive: true, force: true });
}
