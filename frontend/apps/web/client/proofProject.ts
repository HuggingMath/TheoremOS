import {
  leanScopeCommands,
  localModuleFile,
  maskLeanCommentsAndStrings,
  projectImportSpans,
  updateLeanScopes,
  type LeanScope,
} from '../../../src/math/leanSyntax';
import { locale } from '../i18nLocale';
import { projectSourcePath, projectTargetPath, proofReadingMaxBytes } from '../shared';
import { isLeanProjectFile, projectFromFiles, type LeanProject } from './leanProject';

const tx = (zh: string, en: string) => (locale === 'zh' ? zh : en);

type ProjectInput = Awaited<ReturnType<LeanProject['prepare']>>;

export type MissingModule = { path: string; importers: string[] };

export class MissingProofModules extends Error {
  constructor(readonly modules: MissingModule[]) {
    super(tx('缺少本地依赖', 'Missing local dependencies') + ' · ' + modules.map(item => item.path).join(', '));
  }
}

export function draftImports(source: string) {
  try {
    const files = projectImportSpans(source).map(span => localModuleFile(span.name));
    return [...new Set(files.filter(projectSourcePath))];
  } catch {
    // A partially typed import will be reconsidered on the next edit.
    return [];
  }
}

export function draftProject(source: string, filename: string, imports: string[]) {
  // A pasted proof has no filename. Keep its synthetic name distinct from its imports.
  let path = projectTargetPath(filename) && isLeanProjectFile(filename) ? filename : 'Proof.lean';
  const imported = new Set(imports);
  for (let i = 1; imported.has(path); i++) path = 'Proof' + i + '.lean';
  const file = new File([source], path.split('/').at(-1)!);
  return projectFromFiles([{ path, file }], { stripBOM: true });
}

// The reader verifies one editable source. Inline ordinary local imports in dependency order,
// keeping library imports at the top and file-local settings inside their own sections.
export function assembleProof({ source, project, paths }: ProjectInput) {
  const sources = new Map(project.dependencies.map(item => [item.file, item.source]));
  sources.set(project.target, source);
  const libraries = new Set<string>();
  const done = new Set<string>();
  const active = new Set<string>();
  const missing = new Map<string, Set<string>>();
  const bodies: string[] = [];
  const files: string[] = [];
  function visit(file: string) {
    if (done.has(file)) return;
    const path = paths.get(file) ?? file;
    if (active.has(file)) throw new Error(tx('循环导入', 'Import cycle') + ' · ' + path);
    active.add(file);
    const text = sources.get(file)!;
    if (text.includes('\0')) throw new Error(tx('源码包含无效字符', 'Invalid source character') + ' · ' + path);
    const masked = maskLeanCommentsAndStrings(text);
    const unsupported = () =>
      new Error(tx('请使用普通 import 的 Lean 文件', 'Choose Lean files with ordinary imports') + ' · ' + path);
    if (/^\s*(?:module|prelude)\b/u.test(masked)) throw unsupported();
    let offset = 0;
    let body = '';
    for (const span of projectImportSpans(text)) {
      const prefix = masked.slice(offset, span.start);
      const command = /^\s*import\s+$/u.test(prefix);
      if (!command) throw unsupported();
      const start = offset + prefix.indexOf('import');
      // Keep comments, including comments between the import keyword and its module.
      body += text.slice(offset, start) + text.slice(start + 'import'.length, span.start);
      offset = span.end;
      const dependency = localModuleFile(span.name);
      if (sources.has(dependency)) visit(dependency);
      else if (projectSourcePath(dependency)) {
        const expected = paths.get(dependency) ?? dependency;
        const importers = missing.get(expected) ?? new Set<string>();
        importers.add(path);
        missing.set(expected, importers);
      } else libraries.add(span.name);
    }
    body += text.slice(offset);
    active.delete(file);
    done.add(file);
    files.push(path);
    if (file !== project.target) {
      const scopes: LeanScope[] = [];
      for (const command of leanScopeCommands(masked)) updateLeanScopes(scopes, command[1]!, command[2]?.trim());
      const close = scopes.reverse().map(scope => (scope.name ? 'end ' + scope.name : 'end'));
      body = ['section', body.trimStart(), ...close, 'end'].join('\n');
    }
    bodies.push('-- ' + file + '\n' + body.trimStart());
  }
  if (!source.trim()) throw new Error(tx('入口文件为空', 'Empty entry file'));
  visit(project.target);
  if (missing.size)
    throw new MissingProofModules(Array.from(missing, ([path, importers]) => ({ path, importers: [...importers] })));
  const header = Array.from(libraries, name => 'import ' + name).join('\n');
  const proof = files.length === 1 ? source : [header, ...bodies].filter(Boolean).join('\n\n');
  const bytes = new TextEncoder().encode(proof).length;
  if (bytes > proofReadingMaxBytes)
    throw new Error(
      tx('合并后超过 2 MiB，请选择更小的入口文件。', 'Combined source exceeds 2 MiB. Choose a smaller entry file.'),
    );
  return { proof, files, bytes, source };
}
