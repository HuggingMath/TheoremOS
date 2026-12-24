import { describe, expect, it, vi } from 'vitest';
import { githubLeanProject, localLeanProject } from '../apps/web/client/leanProject';
import { indexProof } from '../apps/web/client/proofImport';
import {
  positionFiles,
  projectPageSize,
  projectPosition,
  projectResults,
  scanProject,
} from '../apps/web/client/proofProjectSearch';
import { assembleProof, draftImports, draftProject, MissingProofModules } from '../apps/web/client/proofProject';
import { projectLimits } from '../apps/web/shared';

function folder(entries: Record<string, string>) {
  const reads: string[] = [];
  const files = Object.entries(entries).map(([path, text]) => {
    const bytes = new TextEncoder().encode(text);
    return {
      name: path.split('/').at(-1),
      webkitRelativePath: `repo/${path}`,
      size: bytes.byteLength,
      arrayBuffer: async () => {
        reads.push(path);
        return bytes.buffer;
      },
    };
  });
  return { project: localLeanProject(files as unknown as FileList), reads };
}

describe('Lean project import', () => {
  it.each(['lakefile.toml', 'lakefile.lean'])(
    'uses the nearest %s and inherited toolchain for both local and pinned sources',
    async config => {
      const base = 'Lean project/';
      const src = config === 'lakefile.toml' ? 'src/' : '';
      const target = `${base}${src}Demo/Main.lean`;
      const dependency = `${base}${src}Demo/Base.lean`;
      const files: Record<string, string> = {
        'lean-toolchain': 'leanprover/lean4:v4.36.0',
        'lake-manifest.json': 'parent manifest',
        'Demo/Base.lean': 'unrelated',
        [base + config]: src ? 'name = "demo"\nsrcDir = "src"' : 'import Lake',
        [target]: 'import Demo.Base',
        [dependency]: 'def base := 1',
      };
      const { project, reads } = folder(files);
      const signal = new AbortController().signal;
      const local = await project.prepare(target, signal);
      expect(local.project).toMatchObject({
        target: 'Demo/Main.lean',
        toolchain: files['lean-toolchain'],
        manifest: undefined,
        dependencies: [{ file: 'Demo/Base.lean', source: 'def base := 1' }],
      });
      expect(local.paths.get('Demo/Base.lean')).toBe(dependency);
      expect(reads).not.toContain('Demo/Base.lean');
      expect(reads).not.toContain(base + 'lakefile.lean');
      const revision = 'b'.repeat(40);
      const remote = githubLeanProject(`https://github.com/org/repo/blob/${revision}/${encodeURI(target)}`);
      const request = vi.spyOn(globalThis, 'fetch').mockImplementation(async url => {
        const path = decodeURIComponent(String(url).split(`/${revision}/`)[1]);
        return new Response(files[path] ?? null, { status: path in files ? 200 : 404 });
      });
      try {
        await expect(remote.prepare(target, signal)).resolves.toEqual(local);
      } finally {
        request.mockRestore();
      }
    },
  );

  it('reads only actual module names from the Lean header, even when command names match local files', async () => {
    const { project, reads } = folder({
      'Main.lean': 'module\npublic meta import Demo.A\nimport all Demo.B\nmutual\n  def abc := 1\nend',
      'Demo/A.lean': 'import Demo.C\nscoped notation "hi" => 0',
      'Demo/B.lean': 'import Demo.C\n/-! Documentation -/\nimport Late',
      'Demo/C.lean': '',
      'all.lean': 'unrelated',
      'mutual.lean': 'unrelated',
      'scoped.lean': 'unrelated',
      'Late.lean': 'unrelated',
    });
    const result = await project.prepare('Main.lean', new AbortController().signal);
    expect(result.project.dependencies.map(item => item.file)).toEqual(['Demo/A.lean', 'Demo/B.lean', 'Demo/C.lean']);
    expect(reads).toEqual(['Main.lean', 'Demo/A.lean', 'Demo/B.lean', 'Demo/C.lean']);
  });

  it('keeps literal punctuation distinct from module separators and shorter filenames', async () => {
    const { project, reads } = folder({
      'Main.lean': 'import Foo!\nimport Foo?Bar\nimport «A.B»\nimport A.B\nimport «sp ace»\nimport lemma',
      'Foo.lean': 'wrong file',
      'Foo!.lean': 'def value := 1',
      'Foo?Bar.lean': '',
      'A.B.lean': '',
      'A/B.lean': '',
      'sp ace.lean': '',
      'lemma.lean': '',
    });
    const result = await project.prepare('Main.lean', new AbortController().signal);
    expect(result.project.dependencies.map(item => item.file)).toEqual([
      'Foo!.lean',
      'Foo?Bar.lean',
      'A.B.lean',
      'A/B.lean',
      'sp ace.lean',
      'lemma.lean',
    ]);
    expect(reads).not.toContain('Foo.lean');
    expect(project.targets).not.toContain('A.B.lean');
  });

  it.each(['\uFEFFimport Other', 'module\nprivate import Other'])('ignores invalid headers: %s', async source => {
    const { project, reads } = folder({ 'Main.lean': source, 'Other.lean': '' });
    const result = await project.prepare('Main.lean', new AbortController().signal);
    expect(result.source).toBe(source);
    expect(reads).toEqual(['Main.lean']);
  });

  it('composes package and library srcDir and follows the owning root across libraries', async () => {
    const { project, reads } = folder({
      'lakefile.toml': [
        'name = "project"',
        'srcDir = "sources"',
        '[[lean_lib]]',
        'name = "Demo"',
        'srcDir = "./lib"',
        '[[lean_lib]]',
        'name = "Utilities"',
        'roots = ["Tools", "Data.Basic"]',
        'srcDir = "tools"',
      ].join('\n'),
      'sources/lib/Demo/Main.lean': 'import Demo.Base\nimport Tools.Good\nimport Data.Basic.More',
      'sources/lib/Demo/Base.lean': 'def base := 1',
      'sources/tools/Tools/Good.lean': 'def good := 2',
      'sources/tools/Data/Basic/More.lean': 'def more := 3',
      'sources/tools/Demo/Base.lean': 'wrong library',
      'sources/Demo/Base.lean': 'wrong package directory',
      'lib/Demo/Base.lean': 'wrong directory',
    });
    const result = await project.prepare('sources/lib/Demo/Main.lean', new AbortController().signal);
    expect(result.project.target).toBe('Demo/Main.lean');
    expect(result.project.dependencies).toEqual([
      { file: 'Demo/Base.lean', source: 'def base := 1' },
      { file: 'Tools/Good.lean', source: 'def good := 2' },
      { file: 'Data/Basic/More.lean', source: 'def more := 3' },
    ]);
    expect(reads).toHaveLength(5);
  });

  it('uses the declared root rather than the longest source directory for an overlapping target', async () => {
    const { project } = folder({
      'lakefile.toml': [
        '[[lean_lib]]',
        'name = "First"',
        'srcDir = "lib"',
        '[[lean_lib]]',
        'name = "Second"',
        'srcDir = "lib/First"',
        '[[lean_lib]]',
        'name = "Main"',
        'srcDir = "cli"',
      ].join('\n'),
      'lib/First/Main.lean': 'import Main\ndef data := value',
      'cli/Main.lean': 'def value := 1',
    });
    const result = await project.prepare('lib/First/Main.lean', new AbortController().signal);
    expect(result.project.target).toBe('First/Main.lean');
    expect(result.project.dependencies).toEqual([{ file: 'Main.lean', source: 'def value := 1' }]);
    expect(result.paths.get('Main.lean')).toBe('cli/Main.lean');
  });

  it('resolves an executable and library globs without probing unrelated directories', async () => {
    const { project, reads } = folder({
      'lakefile.toml': [
        'srcDir = "src"',
        '[[lean_exe]]',
        'name = "run"',
        'root = "Main"',
        'srcDir = "bin"',
        '[[lean_lib]]',
        'name = "Demo"',
        'srcDir = "lib"',
        'globs = ["Demo.*", "Extra.*", "Nested.+", "Exact"]',
      ].join('\n'),
      'src/bin/Main.lean': 'import Extra\nimport Extra.A\nimport Nested.B\nimport Exact\nimport Missing',
      'src/lib/Extra.lean': 'import Nested',
      'src/lib/Extra/A.lean': 'import Exact.Sub',
      'src/lib/Nested/B.lean': '',
      'src/lib/Exact.lean': '',
      'src/lib/Exact/Sub.lean': 'wrong exact glob',
      'src/lib/Nested.lean': 'wrong descendant glob',
      'src/lib/Missing.lean': 'wrong library',
      'Missing.lean': 'outside package sources',
    });
    const result = await project.prepare('src/bin/Main.lean', new AbortController().signal);
    expect(result.project.target).toBe('Main.lean');
    expect(result.project.dependencies.map(item => item.file)).toEqual([
      'Extra.lean',
      'Extra/A.lean',
      'Nested/B.lean',
      'Exact.lean',
    ]);
    expect(reads).toHaveLength(6);
  });

  it('does not substitute a same-named file from another library for a missing import', async () => {
    const { project, reads } = folder({
      'lakefile.toml': '[[lean_lib]]\nname = "Demo"\nsrcDir = "src"\n[[lean_lib]]\nname = "Tools"\nsrcDir = "tools"',
      'src/Demo/Main.lean': 'import Demo.Base',
      'tools/Demo/Base.lean': 'def unrelated := 0',
    });
    const result = await project.prepare('src/Demo/Main.lean', new AbortController().signal);
    expect(result.project.dependencies).toEqual([]);
    expect(reads).not.toContain('tools/Demo/Base.lean');
  });

  it('enforces UTF-8 byte limits on the imported closure, excluding unrelated files', async () => {
    const signal = new AbortController().signal;
    const source = 'import A\nimport B\nimport C\nimport D';
    const full = '--' + 'λ'.repeat((projectLimits.moduleBytes - 2) / 2);
    const entries = {
      'Main.lean': source,
      'A.lean': full,
      'B.lean': full,
      'C.lean': full,
      'D.lean': '--' + ' '.repeat(projectLimits.moduleBytes - 2 - source.length),
      'Unrelated.lean': full + ' ',
    };
    const { project, reads } = folder(entries);
    expect((await project.prepare('Main.lean', signal)).project.dependencies).toHaveLength(4);
    expect(reads).not.toContain('Unrelated.lean');
    await expect(project.prepare('Unrelated.lean', signal)).rejects.toThrow('Unrelated.lean');
    const larger = folder({ ...entries, 'Main.lean': source + ' ' });
    await expect(larger.project.prepare('Main.lean', signal)).rejects.toThrow('16 MiB');
  });

  it('counts a shared module only once and includes the target in the project limit', async () => {
    const entries: Record<string, string> = { 'Demo/Common.lean': 'def common := 1' };
    const imports = Array.from({ length: projectLimits.modules - 2 }, (_, index) => {
      entries[`Demo/Branch${index}.lean`] = 'import Demo.Common';
      return `import Demo.Branch${index}`;
    });
    entries['Main.lean'] = imports.join('\n');
    entries['Extra.lean'] = 'import Main';
    const { project } = folder(entries);
    const signal = new AbortController().signal;
    const result = await project.prepare('Main.lean', signal);
    expect(result.project.dependencies).toHaveLength(projectLimits.modules - 1);
    await expect(project.prepare('Extra.lean', signal)).rejects.toThrow(String(projectLimits.modules));
  });

  it('reads the nested Lake target and its transitive imports once, without reading unrelated files', async () => {
    const target = 'lean/src/Demo/Main.lean';
    const { project, reads } = folder({
      'lean-toolchain': 'unrelated',
      'lean/lean-toolchain': 'project-toolchain',
      'lean/lakefile.toml': '[[lean_lib]]\nname = "Demo"\nsrcDir = "./src"',
      [target]: 'module\npublic import Demo.Left\nimport Demo.Right\nimport Mathlib\n-- import Unrelated',
      'lean/src/Demo/Left.lean': 'import Demo.«Base»',
      'lean/src/Demo/Right.lean': 'import Demo.Base',
      'lean/src/Demo/Base.lean': 'def base := 1',
      'lean/src/Unrelated.lean': 'import Other',
      'lean/.lake/packages/Other.lean': '',
      'lean/src/Mathlib.lean': '',
    });
    const result = await project.prepare(target, new AbortController().signal);
    expect(result.project.toolchain).toBe('project-toolchain');
    expect(result.project.target).toBe('Demo/Main.lean');
    expect(result.project.dependencies.map(item => item.file).sort()).toEqual([
      'Demo/Base.lean',
      'Demo/Left.lean',
      'Demo/Right.lean',
    ]);
    expect(reads.sort()).toEqual([
      'lean/lakefile.toml',
      'lean/lean-toolchain',
      'lean/src/Demo/Base.lean',
      'lean/src/Demo/Left.lean',
      target,
      'lean/src/Demo/Right.lean',
    ]);
  });

  it('preserves unresolved imports for Lean and stops reading when cancelled', async () => {
    const { project, reads } = folder({ 'Main.lean': 'import Missing' });
    await expect(project.prepare('Main.lean', AbortSignal.abort())).rejects.toMatchObject({ name: 'AbortError' });
    expect(reads).toEqual([]);
    const result = await project.prepare('Main.lean', new AbortController().signal);
    expect(result.source).toBe('import Missing');
    expect(result.project.dependencies).toEqual([]);
  });

  it.each(['metadata', 'rate limit', 'network', 'oversized'])('cleans up and retries after %s', async failure => {
    const project = githubLeanProject(`https://github.com/org/repo/blob/${'a'.repeat(40)}/Main.lean`);
    const owner = new AbortController();
    const pending = new Set<AbortSignal>();
    let retry = false;
    const cancel = vi.fn();
    const request = vi.spyOn(globalThis, 'fetch').mockImplementation(async (url, init) => {
      const file = String(url).split('/').at(-1);
      if (!retry && file === (failure === 'metadata' ? 'lakefile.toml' : 'B.lean')) {
        const signal = init!.signal!;
        pending.add(signal);
        return new Promise<Response>((_resolve, reject) => {
          signal.addEventListener('abort', () => {
            pending.delete(signal);
            reject(signal.reason);
          });
        });
      }
      if (!retry && file === 'lake-manifest.json' && failure === 'metadata') return new Response(null, { status: 503 });
      if (file === 'lean-toolchain') return new Response('leanprover/lean4:v4.36.0');
      if (file === 'Main.lean') return new Response('import A\nimport B');
      if (file === 'A.lean' && !retry) {
        if (failure === 'network') throw new Error('connection lost');
        if (failure === 'oversized') return new Response(new Uint8Array(projectLimits.moduleBytes + 1));
        return new Response(null, { status: 429 });
      }
      if (file === 'A.lean' || file === 'B.lean') return new Response('');
      return new Response(new ReadableStream({ cancel }), { status: 404 });
    });
    try {
      await expect(project.prepare('Main.lean', owner.signal)).rejects.toThrow(/503|429|connection lost|A\.lean/u);
      expect(pending.size).toBe(0);
      expect(owner.signal.aborted).toBe(false);
      expect(cancel).toHaveBeenCalled();
      retry = true;
      const result = await project.prepare('Main.lean', owner.signal);
      expect(result.project.dependencies.map(item => item.file)).toEqual(['A.lean', 'B.lean']);
    } finally {
      owner.abort();
      request.mockRestore();
    }
  });

  it('rejects unpinned sources and surfaces GitHub errors instead of dropping a dependency', async () => {
    const base = 'https://github.com/org/repo/blob/';
    expect(() => githubLeanProject(`${base}main/Main.lean`)).toThrow();
    const project = githubLeanProject(`${base}${'a'.repeat(40)}/Main.lean#L2`);
    const request = vi.spyOn(globalThis, 'fetch').mockImplementation(async url => {
      const file = String(url).split('/').at(-1);
      if (file === 'lean-toolchain') return new Response('lean-toolchain');
      if (file === 'Main.lean') return new Response('import Broken');
      return new Response(null, { status: file === 'Broken.lean' ? 429 : 404 });
    });
    try {
      await expect(project.prepare('Main.lean', new AbortController().signal)).rejects.toThrow(
        'GitHub 429: Broken.lean',
      );
    } finally {
      request.mockRestore();
    }
  });
});

describe('proof reader GitHub imports', () => {
  const revision = 'b'.repeat(40);
  const base = 'https://github.com/org/repo/blob/' + revision + '/';
  const raw = 'https://raw.githubusercontent.com/org/repo/' + revision + '/';
  const signal = new AbortController().signal;

  it('preserves line ranges and uses an immutable revision for the entire dependency graph', async () => {
    const files: Record<string, string> = {
      'Demo/Main.lean':
        '\uFEFFimport Demo.Base\nnamespace T\ntheorem goal : True := by\n  exact Base.fact\ntheorem other : True := trivial',
      'Demo/Base.lean': '\uFEFFimport Std\nnamespace Base\nlemma fact : True := trivial\nend Base',
    };
    const link = base + 'Demo/Main.lean#L3-L4';
    const project = githubLeanProject(link, { forReading: true });
    expect(project.range).toEqual({ start: 3, end: 4 });
    expect(githubLeanProject(raw + 'Demo/Main.lean#L4').range).toEqual({ start: 4, end: 4 });
    const mock = vi.spyOn(globalThis, 'fetch').mockImplementation(async (url, init) => {
      expect(init).toMatchObject({ credentials: 'omit', redirect: 'error', referrerPolicy: 'no-referrer' });
      expect(String(url).startsWith(raw)).toBe(true);
      const path = String(url).slice(raw.length);
      return new Response(files[path] ?? null, { status: path in files ? 200 : 404 });
    });
    try {
      const { proof, source, files } = assembleProof(await project.prepare('Demo/Main.lean', signal));
      expect(files).toEqual(['Demo/Base.lean', 'Demo/Main.lean']);
      const original = indexProof(source, project.range);
      expect(original.linked).toBe('T.goal');
      expect(indexProof(proof).targets.find(t => t.qualifiedName === original.linked)?.line).toBeGreaterThan(4);
      expect(mock.mock.calls.some(([url]) => String(url).endsWith('/Std.lean'))).toBe(false);
      await expect(githubLeanProject(link).prepare('Demo/Main.lean', signal)).rejects.toThrow('lean-toolchain');
      mock.mockClear();
      await expect(project.prepare('Demo/Main.lean', AbortSignal.abort())).rejects.toMatchObject({
        name: 'AbortError',
      });
      expect(mock).not.toHaveBeenCalled();
    } finally {
      mock.mockRestore();
    }
  });

  it('rejects invalid paths and line ranges before reading a source', () => {
    for (const suffix of [
      '../Main.lean',
      '%2e%2e/Main.lean',
      '%xy.lean',
      'Main.lean#L0',
      'Main.lean#L7-L2',
      'Main.lean#L9007199254740992',
      'Main.lean#L2-also',
    ])
      expect(() => githubLeanProject(base + suffix, { forReading: true })).toThrow();
    expect(() => githubLeanProject('https://raw.githubusercontent.com/org/repo/main/Foo.lean')).toThrow();
  });
});

describe('proof reader project import', () => {
  async function combine(entries: Record<string, string>) {
    const { project, reads } = folder(entries);
    const input = await project.prepare('Main.lean', new AbortController().signal);
    return { ...assembleProof(input), reads };
  }

  it('collects the entry closure in dependency order and preserves the theorem namespace', async () => {
    const { proof, files, reads } = await combine({
      'Main.lean': 'import A\r\nimport B\r\nnamespace Result\r\ntheorem finalStep : True := B.b\r\nend Result',
      'A.lean': 'import Shared\nnamespace A\ntheorem a : True := Base.ok\nend A',
      'B.lean': 'import Shared\nimport Std\nnamespace B\ntheorem b : True := Base.ok',
      'Shared.lean': '/- import Fake -/\nimport Std\nnamespace Base\ntheorem ok : True := trivial\nend Base',
      'Other.lean': 'theorem unrelated : False := by sorry',
    });
    expect(files).toEqual(['Shared.lean', 'A.lean', 'B.lean', 'Main.lean']);
    expect(reads).not.toContain('Other.lean');
    expect(proof.match(/^import .+$/gmu)).toEqual(['import Std']);
    expect(proof).toContain('/- import Fake -/');
    expect(indexProof(proof).targets.map(t => t.qualifiedName)).toEqual(['Base.ok', 'A.a', 'B.b', 'Result.finalStep']);
  });

  it('resolves same-named modules and a shared transitive import at their Lake paths', async () => {
    const entry = 'demo/src/Main.lean';
    const left = 'demo/src/Left/Base.lean';
    const right = 'demo/src/Right/Base.lean';
    const shared = 'demo/src/Common/Shared.lean';
    const { project } = folder({
      'demo/lakefile.toml': 'srcDir = "src"',
      [entry]: 'import Left.Base\nimport Right.Base\ntheorem chosen : True := leftFact',
      'demo/src/Extra.lean': 'theorem unrelated : True := trivial',
    });
    const signal = new AbortController().signal;
    async function merge(current: typeof project) {
      return assembleProof(await current.prepare(entry, signal));
    }
    const initial = [
      { path: left, importers: [entry] },
      { path: right, importers: [entry] },
    ];
    await expect(merge(project)).rejects.toMatchObject({ modules: initial });
    expect(() => project.withDependency(left, new File([''], 'Other.lean'))).toThrow(left);
    const one = project.withDependency(
      left,
      new File(['import Common.Shared\ntheorem leftFact : True := ok'], 'Base.lean'),
    );
    await expect(merge(one)).rejects.toMatchObject({ modules: [{ path: shared, importers: [left] }, initial[1]] });
    const both = one.withDependency(
      right,
      new File(['import Common.Shared\ntheorem rightFact : True := ok'], 'Base.lean'),
    );
    await expect(merge(both)).rejects.toMatchObject({ modules: [{ path: shared, importers: [left, right] }] });
    const cycle = both.withDependency(shared, new File(['import Left.Base'], 'Shared.lean'));
    await expect(merge(cycle)).rejects.toThrow(left);
    const resolved = both.withDependency(shared, new File(['import Std\ntheorem ok : True := trivial'], 'Shared.lean'));
    const { files, proof } = await merge(resolved);
    expect(files).toEqual([shared, left, right, entry]);
    expect(indexProof(proof).targets.map(t => t.qualifiedName)).toEqual(['ok', 'leftFact', 'rightFact', 'chosen']);
    expect(resolved.targets).toEqual(['demo/src/Extra.lean', entry]);
    await expect(merge(project)).rejects.toMatchObject({ modules: initial });
  });

  it('resolves pasted drafts without confusing a synthetic name with an imported file', async () => {
    const text =
      'import Mathlib\nimport Std\nimport Proof\nimport Proof\n-- import Missing\ntheorem selected : True := fact';
    const imports = draftImports(text);
    expect(imports).toEqual(['Proof.lean']);
    expect(draftImports('/- unfinished')).toEqual([]);
    const draft = draftProject(text, '', imports);
    const entry = draft.targets[0]!;
    const signal = new AbortController().signal;
    const input = await draft.prepare(entry, signal);
    expect(() => assembleProof(input)).toThrow(MissingProofModules);
    const ready = draft.withDependency(
      'Proof.lean',
      new File(['\uFEFFimport Std\ntheorem fact : True := trivial'], 'Proof.lean'),
    );
    const { proof, source } = assembleProof(await ready.prepare(entry, signal));
    expect(source).toBe(text);
    expect(proof.match(/^import .+$/gmu)).toEqual(['import Mathlib', 'import Std']);
    expect(proof).not.toContain('\uFEFF');
  });

  it('keeps an independent entry byte-for-byte and ignores unused files', async () => {
    const text = 'import Mathlib\r\ntheorem done : True := by trivial\r\n';
    const { proof } = await combine({ 'Main.lean': text, 'Other.lean': 'import Missing' });
    expect(proof).toBe(text);
  });

  it('refuses a partial merge, a cycle, unsupported imports and oversized combinations', async () => {
    await expect(combine({ 'Main.lean': 'import Demo.Missing' })).rejects.toThrow('Demo/Missing.lean');
    await expect(combine({ 'Main.lean': 'import A', 'A.lean': 'import Main' })).rejects.toThrow('Main.lean');
    await expect(combine({ 'Main.lean': 'module\npublic import A', 'A.lean': 'def x := 1' })).rejects.toThrow(
      'Main.lean',
    );
    await expect(combine({ 'Main.lean': 'import A', 'A.lean': 'invalid\0' })).rejects.toThrow('A.lean');
    await expect(
      combine({ 'Main.lean': 'import A\ntheorem ok : True := trivial', 'A.lean': '--' + 'α'.repeat(1024 * 1024) }),
    ).rejects.toThrow('2 MiB');
  });

  it('imports a flat file selection and resolves a UTF-8 BOM before finding imports', async () => {
    const entries = [
      ['Main.lean', '\uFEFFimport Shared\ntheorem done : True := base'],
      ['Shared.lean', 'theorem base : True := trivial'],
    ];
    const files = entries.map(([name, text]) => ({
      name,
      size: text.length,
      webkitRelativePath: '',
      arrayBuffer: async () => new TextEncoder().encode(text).buffer,
    }));
    const project = localLeanProject(files as unknown as FileList, { stripBOM: true });
    const result = assembleProof(await project.prepare('Main.lean', new AbortController().signal));
    expect(result.files).toEqual(['Shared.lean', 'Main.lean']);
  });
});

describe('local theorem search before project import', () => {
  it('follows a Lean diagnostic in a nested source to the correct theorem before merging', async () => {
    const { project, reads } = folder({
      'Proofs/Main.lean':
        'import Shared\r\nnamespace Result\r\ntheorem chosen : True := by\r\n  exact base\r\ntheorem tail : True := trivial',
      'Other/Main.lean': 'theorem chosen : True := trivial',
      'Main.lean': 'theorem wrong : True := trivial',
      'Shared.lean': 'theorem base : True := trivial',
    });
    const position = projectPosition('error: C:\\Lean Project\\Proofs\\Main.lean:4:2: unexpected term')!;
    expect(position.column).toBe(2);
    expect(positionFiles(project.targets, position)).toEqual(['Proofs/Main.lean']);
    expect(reads).toEqual([]);
    const input = await project.prepare('Proofs/Main.lean', new AbortController().signal);
    const { linked } = indexProof(input.source, position.range);
    expect(linked).toBe('Result.chosen');
    expect(assembleProof(input).files).toEqual(['Shared.lean', 'Proofs/Main.lean']);
    expect(positionFiles(project.targets, projectPosition('Main.lean:4:0')!)).toHaveLength(3);
    expect(positionFiles(project.targets, projectPosition('./Main.lean:4')!)).toEqual(['Main.lean']);
    expect(positionFiles(project.targets, projectPosition('Missing/Main.lean:4')!)).toEqual([]);
  });

  it('accepts Unicode paths, line ranges and column zero, leaving unrelated queries to normal search', () => {
    const paths = ['My Project/结果.lean', 'Not结果.lean'];
    const position = projectPosition('warning: /tmp/repo/My Project/结果.lean:12:0: unused variable\n  details')!;
    expect(positionFiles(paths, position)).toEqual([paths[0]]);
    expect(position.column).toBe(0);
    const range = projectPosition('My Project/结果.lean#L10-L12')!;
    expect(range.range).toEqual({ start: 10, end: 12 });
    expect(positionFiles(paths, range)).toEqual([paths[0]]);
    for (const invalid of [
      'Main.lean:0:3',
      'Main.lean:2:-1',
      'Main.lean#L12-L3',
      'Main.lean:9999999999999999999999',
      'L42',
      'Main.lean L12 chosen',
      'theorem foo : True',
    ])
      expect(projectPosition(invalid)).toBeUndefined();
  });

  it('keeps same-named theorems distinct and indexes files without resolving their imports', async () => {
    const { project, reads } = folder({
      'A.lean': 'import Missing\nnamespace A\nlemma chosenExtra : True := trivial\nlemma chosen : True := by sorry',
      'Demo/B.lean':
        '\uFEFFnamespace Demo.B\r\n-- theorem hidden : True := trivial\r\ntheorem chosen : True := trivial',
      'Bad.lean': 'broken\0file',
      'Big.lean': 'α'.repeat(120),
      '.lake/cache/Ignored.lean': 'theorem skipped : True := trivial',
      'lakefile.toml': 'name = "demo"',
    });
    const sources = project.targetFiles();
    expect(reads).toEqual([]);
    const finish = vi.fn();
    await scanProject(sources, 200, finish);
    expect(reads).toEqual(['A.lean', 'Bad.lean', 'Demo/B.lean']);
    const [scanned, skipped, targets] = finish.mock.calls.at(-1)!;
    expect(scanned).toBe(4);
    expect(skipped).toEqual(['Bad.lean', 'Big.lean']);
    expect(projectResults(targets, { term: 'Chosen', page: 0 }).results.map(t => t.qualifiedName)).toEqual([
      'A.chosen',
      'Demo.B.chosen',
      'A.chosenExtra',
    ]);
    expect(projectResults(targets, { term: 'demo/ L3 chosen', page: 0 }).results).toEqual([
      { path: 'Demo/B.lean', qualifiedName: 'Demo.B.chosen', sorry: false, line: 3 },
    ]);
    expect(projectResults(targets, { term: 'A.chosen L4', page: 0 }).results[0]?.sorry).toBe(true);
    expect(projectResults(targets, { term: 'hidden', page: 0 }).count).toBe(0);
  });

  it('can reach later declarations in a long file without transferring the full index', () => {
    const targets = Array.from({ length: 20001 }, (_, i) => ({
      qualifiedName: 'Long.fact_' + i,
      line: i + 1,
      path: 'Long.lean',
      sorry: false,
    }));
    const lastPage = projectResults(targets, { term: 'Long.fact', page: Math.floor(20000 / projectPageSize) });
    expect(lastPage.count).toBe(20001);
    expect(lastPage.results.length).toBeLessThanOrEqual(projectPageSize);
    expect(lastPage.results.at(-1)?.qualifiedName).toBe('Long.fact_20000');
  });
});
