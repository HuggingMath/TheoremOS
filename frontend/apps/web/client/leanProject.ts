import { parse as parseToml } from 'smol-toml';
import { localModuleFile, projectImportSpans } from '../../../src/math/leanSyntax';
import { locale } from '../i18nLocale';
import { projectLimits, projectSourcePath, projectTargetPath, type WebLeanProject } from '../shared';

export type LeanProject = {
  targets: string[];
  prepare(
    target: string,
    signal: AbortSignal,
  ): Promise<{
    source: string;
    project: WebLeanProject;
    paths: Map<string, string>;
  }>;
};

type Read = (path: string, limit: number, signal: AbortSignal) => Promise<string | undefined>;
const tx = (zh: string, en: string) => (locale === 'zh' ? zh : en);
const metadata = ['lean-toolchain', 'lakefile.toml', 'lake-manifest.json', 'lakefile.lean'];
const oversized = (file: string) => new Error(`${tx('文件超过检查限制', 'File exceeds the check limit')}: ${file}`);
const decoder = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true });
const encoder = new TextEncoder();

function sourceDir(value: unknown) {
  if (value === undefined || value === '.' || value === './' || value === '') return '';
  if (typeof value !== 'string') throw new Error('lakefile.toml: invalid srcDir');
  const dir = value.replace(/^\.\//u, '').replace(/\/$/u, '');
  if (!projectSourcePath(`${dir}/Target.lean`)) throw new Error(`lakefile.toml: unsupported srcDir ${dir}`);
  return `${dir}/`;
}

function sourceRoots(lakefile?: string) {
  const config = parseToml(lakefile ?? '');
  const base = sourceDir(config.srcDir);
  const dirs = new Set([base]);
  const owners = new Map<string, string>();
  function register(name: string, dir: string, exact: boolean, children: boolean) {
    const file = localModuleFile(name);
    const keys = [exact && file, children && `${file.slice(0, -5)}/`];
    for (const key of keys) {
      if (!key) continue;
      if (owners.has(key) && owners.get(key) !== dir)
        throw new Error(`lakefile.toml: ${tx('模块根目录冲突', 'Conflicting module roots')}: ${name}`);
      owners.set(key, dir);
    }
    dirs.add(dir);
  }
  for (const lib of Array.isArray(config.lean_lib) ? config.lean_lib : []) {
    if (!lib || typeof lib !== 'object' || !('name' in lib)) continue;
    const dir = base + sourceDir('srcDir' in lib ? lib.srcDir : undefined);
    for (const name of 'roots' in lib && Array.isArray(lib.roots) ? lib.roots : [lib.name])
      if (typeof name === 'string') register(name, dir, true, true);
    for (const glob of 'globs' in lib && Array.isArray(lib.globs) ? lib.globs : []) {
      if (typeof glob !== 'string') continue;
      const children = glob.endsWith('.*') || glob.endsWith('.+');
      register(children ? glob.slice(0, -2) : glob, dir, !glob.endsWith('.+'), children);
    }
  }
  for (const exe of Array.isArray(config.lean_exe) ? config.lean_exe : []) {
    if (!exe || typeof exe !== 'object' || !('name' in exe)) continue;
    const name = 'root' in exe ? exe.root : exe.name;
    if (typeof name === 'string')
      register(name, base + sourceDir('srcDir' in exe ? exe.srcDir : undefined), true, false);
  }
  function owner(file: string) {
    if (owners.has(file)) return owners.get(file);
    for (let end = file.lastIndexOf('/'); end > 0; end = file.lastIndexOf('/', end - 1)) {
      const dir = owners.get(file.slice(0, end + 1));
      if (dir !== undefined) return dir;
    }
  }
  const paths = [...dirs].sort((left, right) => right.length - left.length);
  return {
    target(relative: string) {
      const candidates = paths.filter(dir => relative.startsWith(dir));
      const declared = candidates.find(dir => owner(relative.slice(dir.length)) === dir);
      return relative.slice((declared ?? candidates[0] ?? '').length);
    },
    forImport(file: string) {
      return owner(file) ?? base;
    },
  };
}

async function locate(read: Read, path: string, signal: AbortSignal) {
  const dirs = ancestors(path);
  for (const [index, root] of dirs.entries()) {
    const [localToolchain, lakefile, manifest, leanConfig] = await Promise.all(
      metadata.map(name => read(root + name, projectLimits.metadataBytes, signal)),
    );
    if (localToolchain === undefined && lakefile === undefined && manifest === undefined && leanConfig === undefined)
      continue;
    let toolchain = localToolchain;
    for (const parent of dirs.slice(index + 1)) {
      if (toolchain !== undefined) break;
      toolchain = await read(parent + 'lean-toolchain', projectLimits.metadataBytes, signal);
    }
    return { root, toolchain, lakefile, manifest };
  }
  return { root: '', toolchain: undefined, lakefile: undefined, manifest: undefined };
}

async function prepare(read: Read, path: string, signal: AbortSignal, requireToolchain: boolean) {
  signal.throwIfAborted();
  const { root, toolchain, lakefile, manifest } = await locate(read, path, signal);
  signal.throwIfAborted();
  if (requireToolchain && toolchain === undefined)
    throw new Error(
      tx('未找到项目的 lean-toolchain，请选择本地目录', 'No lean-toolchain found. Select a local folder.'),
    );
  const roots = sourceRoots(lakefile);
  const target = roots.target(path.slice(root.length));
  if (!projectTargetPath(target)) throw new Error(`${tx('不支持的模块路径', 'Unsupported module path')}: ${target}`);
  const sources = new Map<string, string>();
  const paths = new Map([[target, path]]);
  const pending = [target];
  const seen = new Set(pending);
  let bytes = 0;
  while (pending.length) {
    signal.throwIfAborted();
    const batch = await Promise.all(
      pending.splice(0, 6).map(async file => {
        if (file === target) return { file, text: await read(path, projectLimits.moduleBytes, signal) };
        const original = root + roots.forImport(file) + file;
        const text = await read(original, projectLimits.moduleBytes, signal);
        // Keep the expected path even for unresolved modules, including Lake srcDir.
        paths.set(file, original);
        return { file, text };
      }),
    );
    signal.throwIfAborted();
    for (const { file, text } of batch) {
      if (text === undefined) {
        if (file === target) throw new Error(`${tx('未找到目标文件', 'Target file not found')}: ${path}`);
        continue;
      }
      bytes += encoder.encode(text).length;
      if (bytes > projectLimits.bytes) throw new Error(tx('项目依赖超过 16 MiB', 'Project sources exceed 16 MiB'));
      sources.set(file, text);
      let imports: string[];
      try {
        imports = projectImportSpans(text).map(span => localModuleFile(span.name));
      } catch {
        throw new Error(`${tx('无法解析导入', 'Invalid imports')}: ${file}`);
      }
      for (const dependency of imports) {
        if (seen.has(dependency) || !projectSourcePath(dependency)) continue;
        if (seen.size >= projectLimits.modules)
          throw new Error(tx(`依赖超过 ${projectLimits.modules} 个模块`, `More than ${projectLimits.modules} modules`));
        seen.add(dependency);
        pending.push(dependency);
      }
    }
  }
  const source = sources.get(target)!;
  sources.delete(target);
  const dependencies = Array.from(sources, ([file, text]) => ({ file, source: text }));
  return { source, project: { target, dependencies, toolchain, lakefile, manifest }, paths };
}

function ancestors(path: string) {
  const parts = path.split('/');
  parts.pop();
  const roots: string[] = [];
  while (parts.length) {
    roots.push(`${parts.join('/')}/`);
    parts.pop();
  }
  return [...roots, ''];
}

export function projectSuggestions(paths: string[], query: string) {
  const matches: string[] = [];
  const search = query.toLowerCase();
  for (const path of paths) {
    if (path.toLowerCase().includes(search)) matches.push(path);
    if (matches.length === 40) break;
  }
  return matches;
}

export type LocalLeanProject = LeanProject & {
  targetFiles(): { path: string; file: File }[];
  withDependency(path: string, file: File): LocalLeanProject;
};

export function localLeanProject(files: FileList, options: { stripBOM?: boolean } = {}): LocalLeanProject {
  const entries = Array.from(files, file => ({
    path: file.webkitRelativePath ? file.webkitRelativePath.split('/').slice(1).join('/') : file.name,
    file,
  }));
  return projectFromFiles(entries, options);
}

export function isProjectPathPart(name: string) {
  return !!name && !name.startsWith('.') && name !== 'node_modules' && name !== 'build' && name !== '__MACOSX';
}

export function isLeanProjectFile(path: string) {
  const parts = path.split('/');
  if (!parts.every(isProjectPathPart)) return false;
  return projectSourcePath(path) || metadata.includes(parts.at(-1)!);
}

export function projectFromFiles(
  entries: Iterable<{ path: string; file: File }>,
  options: { stripBOM?: boolean },
): LocalLeanProject {
  const index = new Map<string, File>();
  const targets: string[] = [];
  for (const { path, file } of entries) {
    if (!isLeanProjectFile(path)) continue;
    if (index.has(path)) throw new Error(tx('重复路径', 'Duplicate path') + ' · ' + path);
    index.set(path, file);
    if (projectTargetPath(path)) targets.push(path);
  }
  if (!targets.length) throw new Error(tx('目录中未找到 Lean 源码', 'No Lean sources in the folder'));
  targets.sort();
  // Resolve supplemental files without rebuilding or expanding the project's search index.
  function local(added: ReadonlyMap<string, File>): LocalLeanProject {
    const read: Read = async (path, limit, signal) => {
      signal.throwIfAborted();
      const file = index.get(path) ?? added.get(path);
      if (!file) return undefined;
      if (file.name === 'lakefile.lean') return '';
      if (file.size > limit) throw oversized(path);
      const buffer = await file.arrayBuffer();
      if (buffer.byteLength > limit) throw oversized(path);
      try {
        const source = decoder.decode(buffer);
        return options.stripBOM ? source.replace(/^\uFEFF/u, '') : source;
      } catch {
        throw new Error(tx('请使用 UTF-8 编码', 'Use UTF-8 encoding') + ' · ' + path);
      }
    };
    return {
      targets,
      targetFiles: () => targets.map(path => ({ path, file: index.get(path)! })),
      withDependency(path, file) {
        if (file.name !== path.split('/').at(-1)) throw new Error(tx('请选择文件', 'Choose the file') + ' · ' + path);
        if (index.has(path) || added.has(path) || !projectSourcePath(path))
          throw new Error(tx('无法添加依赖', 'Cannot add dependency') + ' · ' + path);
        return local(new Map(added).set(path, file));
      },
      prepare(path, signal) {
        if (!targets.includes(path)) throw new Error(tx('请选择目标文件', 'Choose a target file'));
        return prepare(read, path, signal, false);
      },
    };
  }
  return local(new Map());
}

export type GitHubLeanProject = LeanProject & {
  repository: string;
  revision: string;
  range?: { start: number; end: number };
};

const githubBlob =
  /^https:\/\/github\.com\/([\w-]+\/[\w.-]+)\/blob\/([0-9a-f]{40})\/([^?#]+)(?:#L(\d+)(?:-L(\d+))?)?$/iu;
const githubRaw =
  /^https:\/\/raw\.githubusercontent\.com\/([\w-]+\/[\w.-]+)\/([0-9a-f]{40})\/([^?#]+)(?:#L(\d+)(?:-L(\d+))?)?$/iu;

export function githubLeanProject(url: string, options: { forReading?: boolean } = {}): GitHubLeanProject {
  const match = githubBlob.exec(url.trim()) ?? githubRaw.exec(url.trim());
  let path = '';
  try {
    if (match) path = decodeURIComponent(match[3]!);
  } catch {
    // Invalid URL escapes use the same guidance as other malformed file links.
  }
  if (!match || !projectTargetPath(path) || match[1]!.split('/')[1]!.startsWith('.'))
    throw new Error(
      tx(
        '请使用包含 40 位提交哈希的 GitHub .lean 文件链接',
        'Use a GitHub .lean file URL with a full 40-character commit SHA',
      ),
    );
  const repository = match[1]!;
  const revision = match[2]!;
  const range = match[4] ? { start: Number(match[4]), end: Number(match[5] ?? match[4]) } : undefined;
  if (range && (range.start < 1 || range.start > range.end || !Number.isSafeInteger(range.end)))
    throw new Error(tx('行号从 1 开始，结束行须大于或等于起始行。', 'Use positive line numbers in ascending order.'));
  const base = 'https://raw.githubusercontent.com/' + repository + '/' + revision + '/';
  return {
    repository,
    revision,
    range,
    targets: [path],
    async prepare(target, signal) {
      if (target !== path) throw new Error(tx('目标文件不匹配', 'Target file mismatch'));
      const read: Read = async (file, limit, signal) => {
        signal.throwIfAborted();
        const response = await fetch(base + file.split('/').map(encodeURIComponent).join('/'), {
          signal,
          credentials: 'omit',
          referrerPolicy: 'no-referrer',
          redirect: 'error',
        });
        if (!response.ok || !response.body) {
          void response.body?.cancel().catch(() => undefined);
          if (response.status === 404) return undefined;
          throw new Error(`GitHub ${response.status}: ${file}`);
        }
        if (file.split('/').at(-1) === 'lakefile.lean') {
          await response.body.cancel();
          return '';
        }
        const reader = response.body.getReader();
        const chunks: Uint8Array<ArrayBuffer>[] = [];
        let size = 0;
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          size += value.byteLength;
          if (size > limit) {
            void reader.cancel().catch(() => undefined);
            throw oversized(file);
          }
          chunks.push(value);
        }
        const bytes = await new Blob(chunks).arrayBuffer();
        try {
          const source = decoder.decode(bytes);
          return options.forReading ? source.replace(/^\uFEFF/u, '') : source;
        } catch {
          throw new Error(tx('请使用 UTF-8 编码', 'Use UTF-8 encoding') + ' · ' + file);
        }
      };
      const downloads = new AbortController();
      try {
        return await prepare(read, path, AbortSignal.any([signal, downloads.signal]), !options.forReading);
      } finally {
        downloads.abort();
      }
    },
  };
}
