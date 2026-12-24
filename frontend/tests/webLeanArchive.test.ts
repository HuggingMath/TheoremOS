import { BlobWriter, TextReader, ZipWriter } from '@zip.js/zip.js/lib/zip-core-native.js';
import { describe, expect, it, vi } from 'vitest';
import { readLeanArchive } from '../apps/web/client/leanArchive';
import { assembleProof } from '../apps/web/client/proofProject';
import { indexProof } from '../apps/web/client/proofImport';

async function archive(entries: Record<string, string>, name = 'proof.zip') {
  const writer = new ZipWriter(new BlobWriter(), { useWebWorkers: false });
  for (const [path, text] of Object.entries(entries)) await writer.add(path, new TextReader(text));
  return new File([await writer.close()], name);
}

const open = (file: File) => readLeanArchive(file, new AbortController().signal, vi.fn());

describe('Lean ZIP import', () => {
  it('resolves a wrapped Lake project, ignores caches and imports only the chosen closure', async () => {
    const project = await open(
      await archive({
        'proof-main/lakefile.toml': 'name = "proof"\nsrcDir = "sources"',
        'proof-main/sources/Main.lean':
          '\uFEFFimport Demo.引理\r\nnamespace Result\r\ntheorem chosen : True := Demo.base\r\nend Result',
        'proof-main/sources/Demo/引理.lean': 'namespace Demo\ntheorem base : True := trivial\nend Demo',
        'proof-main/sources/Other.lean': 'theorem unrelated : True := by sorry',
        'proof-main/.lake/packages/Foo/Ignore.lean': 'theorem ignored : True := trivial',
        'proof-main/build/Bad.lean': 'ignored',
        'proof-main/README.md': 'ignored',
        '__MACOSX/proof-main/._Main.lean': 'ignored',
      }),
    );
    expect(project.targets).toEqual(['sources/Demo/引理.lean', 'sources/Main.lean', 'sources/Other.lean']);
    const { files, proof } = assembleProof(await project.prepare('sources/Main.lean', new AbortController().signal));
    expect(files).toEqual(['sources/Demo/引理.lean', 'sources/Main.lean']);
    expect(indexProof(proof).targets.map(t => t.qualifiedName)).toEqual(['Demo.base', 'Result.chosen']);
  });

  it('preserves a module directory without Lake metadata', async () => {
    const project = await open(
      await archive(
        {
          'Demo/Base.lean': 'theorem base : True := trivial',
          'Demo/Main.lean': 'import Demo.Base\ntheorem result : True := base',
        },
        'Demo.zip',
      ),
    );
    const input = await project.prepare('Demo/Main.lean', new AbortController().signal);
    expect(assembleProof(input).files).toEqual(['Demo/Base.lean', 'Demo/Main.lean']);
  });

  it('rejects an unreadable archive or a selection with no usable sources', async () => {
    await expect(open(new File(['broken'], 'bad.zip'))).rejects.toThrow('ZIP');
    await expect(open(await archive({ 'README.md': 'none', '.lake/cache.lean': 'ignored' }))).rejects.toThrow('Lean');
  });

  it('allows cancellation during extraction without exposing a partial project', async () => {
    const controller = new AbortController();
    const file = await archive({ 'A.lean': 'theorem a : True := trivial', 'B.lean': 'theorem b : True := trivial' });
    await expect(readLeanArchive(file, controller.signal, () => controller.abort())).rejects.toMatchObject({
      name: 'AbortError',
    });
  });
});
