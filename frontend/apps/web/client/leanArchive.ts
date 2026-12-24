import { BlobReader, ZipReader, type FileEntry } from '@zip.js/zip.js/lib/zip-core-native.js';
import { locale } from '../i18nLocale';
import { projectLimits } from '../shared';
import { isLeanProjectFile, projectFromFiles } from './leanProject';

const tx = (zh: string, en: string) => (locale === 'zh' ? zh : en);
const maxArchiveBytes = 64 * 1024 * 1024;
const maxEntries = 20000;
class ArchiveError extends Error {}

// GitHub downloads wrap the checkout in a directory. Preserve a bare namespace
// directory (e.g. Demo/Main.lean imports Demo.Base) when it is the only folder.
function projectRoot(entries: FileEntry[]) {
  const first = entries[0]?.filename.split('/')[0];
  if (!first || !entries.every(entry => entry.filename.startsWith(first + '/'))) return '';
  const root = first + '/';
  const isCheckout = entries.some(entry => {
    const relative = entry.filename.slice(root.length);
    return ['lakefile.toml', 'lakefile.lean', 'lean-toolchain', 'lake-manifest.json'].includes(relative);
  });
  return isCheckout || /-(main|master|[a-f0-9]{7,40})$/iu.test(first) ? root : '';
}

export async function readLeanArchive(
  archive: File,
  signal: AbortSignal,
  progress: (done: number, total: number) => void,
) {
  signal.throwIfAborted();
  if (archive.size > maxArchiveBytes)
    throw new ArchiveError(
      tx('ZIP 超过 64 MiB，请直接选择项目文件夹。', 'ZIP exceeds 64 MiB. Choose the project folder.'),
    );
  const reader = new ZipReader(new BlobReader(archive), {
    useWebWorkers: false,
    checkSignature: true,
    checkOverlappingEntry: true,
    signal,
  });
  const files: { path: string; file: File }[] = [];
  try {
    const entries: FileEntry[] = [];
    let count = 0;
    for await (const entry of reader.getEntriesGenerator()) {
      signal.throwIfAborted();
      if (++count > maxEntries)
        throw new ArchiveError(
          tx(
            'ZIP 条目超过 20,000 个，请选择项目文件夹。',
            'ZIP has more than 20,000 entries. Choose the project folder.',
          ),
        );
      if (entry.directory || entry.symlink || entry.filename.startsWith('__MACOSX/')) continue;
      if (entry.filename.startsWith('/') || entry.filename.includes('\\') || entry.filename.split('/').includes('..'))
        throw new ArchiveError(tx('ZIP 中的文件路径无效。', 'Invalid file path in ZIP.'));
      entries.push(entry);
    }
    const root = projectRoot(entries);
    const sources = entries.filter(entry => isLeanProjectFile(entry.filename.slice(root.length)));
    if (!sources.length)
      throw new ArchiveError(tx('ZIP 中没有可导入的 Lean 源码。', 'No Lean source files found in ZIP.'));
    const paths = new Set<string>();
    let bytes = 0;
    for (const entry of sources) {
      signal.throwIfAborted();
      const path = entry.filename.slice(root.length);
      if (paths.has(path)) throw new ArchiveError(tx('ZIP 中有重复路径', 'Duplicate path in ZIP') + ' · ' + path);
      paths.add(path);
      if (entry.encrypted) throw new ArchiveError(tx('请先解密 ZIP 文件。', 'Decrypt the ZIP before importing.'));
      const size = entry.uncompressedSize;
      const limit = path.endsWith('.lean') ? projectLimits.moduleBytes : projectLimits.metadataBytes;
      if (size > limit) throw new ArchiveError(tx('ZIP 内文件过大', 'File in ZIP is too large') + ' · ' + path);
      bytes += size;
      if (bytes > projectLimits.bytes)
        throw new ArchiveError(
          tx(
            '解压后源码和配置超过 16 MiB，请直接选择项目文件夹。',
            'Sources and configuration exceed 16 MiB. Choose the project folder.',
          ),
        );
      progress(files.length, sources.length);
      signal.throwIfAborted();
      const data = await entry.arrayBuffer({ signal });
      if (data.byteLength !== size)
        throw new ArchiveError(tx('ZIP 文件大小不匹配', 'ZIP entry size mismatch') + ' · ' + path);
      files.push({ path, file: new File([data], path.split('/').at(-1)!) });
    }
  } catch (error) {
    signal.throwIfAborted();
    if (error instanceof ArchiveError) throw error;
    throw new ArchiveError(
      tx(
        '无法读取 ZIP，请检查压缩包是否完整，或直接选择项目文件夹。',
        'Cannot read ZIP. Check the archive or choose the project folder.',
      ),
    );
  } finally {
    await reader.close();
  }
  signal.throwIfAborted();
  return projectFromFiles(files, { stripBOM: true });
}
