import { describe, expect, it, vi } from 'vitest';
import { droppedFolders, readDroppedProject } from '../apps/web/client/leanDrop';
import { assembleProof } from '../apps/web/client/proofProject';
import { indexProof } from '../apps/web/client/proofImport';

function file(name: string, text: string) {
  return {
    name,
    isFile: true,
    isDirectory: false,
    file: (done: (file: File) => void) => done(new File([text], name)),
  } as FileSystemFileEntry;
}

function folder(name: string, ...batches: FileSystemEntry[][]) {
  return {
    name,
    isDirectory: true,
    isFile: false,
    createReader: vi.fn(() => {
      let i = 0;
      return { readEntries: (done: (entries: FileSystemEntry[]) => void) => done(batches[i++] ?? []) };
    }),
  } as unknown as FileSystemDirectoryEntry;
}

function dropped(...entries: (FileSystemEntry | null)[]) {
  return droppedFolders(
    entries.map(entry => ({ kind: 'file', webkitGetAsEntry: () => entry })) as unknown as DataTransferItemList,
  );
}
const signal = new AbortController().signal;

describe('dropping Lean project folders', () => {
  it('finds modules after the first browser batch and prunes caches before reading them', async () => {
    const cache = folder('.lake', [file('Hidden.lean', 'ignored')]);
    const build = folder('build', [file('Output.lean', 'ignored')]);
    const ignored = Array.from({ length: 100 }, (_, i) => file('note' + i + '.md', 'ignored'));
    const root = folder(
      'checkout',
      ignored,
      [cache, build, file('lakefile.toml', 'srcDir = "src"')],
      [
        folder('src', [
          file('Main.lean', '\uFEFFimport Demo.引理\ntheorem result : True := Demo.fact'),
          folder('Demo', [file('引理.lean', 'namespace Demo\nlemma fact : True := trivial\nend Demo')]),
          folder('Other', [file('引理.lean', 'theorem unrelated : True := trivial')]),
        ]),
      ],
    );
    const project = await readDroppedProject(dropped(root)!, signal, vi.fn());
    expect(cache.createReader).not.toHaveBeenCalled();
    expect(build.createReader).not.toHaveBeenCalled();
    expect(project.targets).toEqual(['src/Demo/引理.lean', 'src/Main.lean', 'src/Other/引理.lean']);
    const { files, proof } = assembleProof(await project.prepare('src/Main.lean', signal));
    expect(files).toEqual(['src/Demo/引理.lean', 'src/Main.lean']);
    expect(indexProof(proof).targets.map(t => t.qualifiedName)).toEqual(['Demo.fact', 'result']);
  });
  it('preserves top-level module names when dropping sibling folders and loose files together', async () => {
    const main = file('Main.lean', 'import Left.Base\nimport Right.Base\ntheorem result : True := trivial');
    const left = folder('Left', [file('Base.lean', 'lemma left : True := trivial')]);
    const right = folder('Right', [file('Base.lean', 'lemma right : True := trivial')]);
    const project = await readDroppedProject(dropped(main, left, right)!, signal, vi.fn());
    expect(assembleProof(await project.prepare('Main.lean', signal)).files).toEqual([
      'Left/Base.lean',
      'Right/Base.lean',
      'Main.lean',
    ]);
    expect(dropped(main)).toBeUndefined();
    expect(dropped(null)).toBeUndefined();
    expect(() => dropped(left, null)).toThrow();
  });
  it('stops on cancellation before opening another directory', async () => {
    const pending = folder('Later', [file('B.lean', '')]);
    const root = folder('root', [file('A.lean', ''), pending]);
    const controller = new AbortController();
    await expect(readDroppedProject([root], controller.signal, () => controller.abort())).rejects.toMatchObject({
      name: 'AbortError',
    });
    expect(pending.createReader).not.toHaveBeenCalled();
  });
  it('rejects unreadable or empty directories and conflicting paths instead of using partial input', async () => {
    const bad = {
      name: 'Bad.lean',
      isFile: true,
      file: (_done: unknown, fail: () => void) => fail(),
    } as unknown as FileSystemFileEntry;
    await expect(readDroppedProject([folder('repo', [file('A.lean', ''), bad])], signal, vi.fn())).rejects.toThrow(
      'Bad.lean',
    );
    await expect(readDroppedProject([folder('empty', [])], signal, vi.fn())).rejects.toThrow('Lean');
    await expect(
      readDroppedProject([folder('src', [file('A.lean', '')]), folder('src', [file('A.lean', '')])], signal, vi.fn()),
    ).rejects.toThrow('src/A.lean');
  });
});
