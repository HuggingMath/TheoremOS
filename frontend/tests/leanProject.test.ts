import { describe, expect, it, vi } from 'vitest';
import { githubLeanProject, localLeanProject } from '../apps/web/client/leanProject';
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
