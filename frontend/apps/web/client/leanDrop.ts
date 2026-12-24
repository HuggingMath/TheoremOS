import { locale } from '../i18nLocale';
import { isLeanProjectFile, isProjectPathPart, projectFromFiles } from './leanProject';

const tx = (zh: string, en: string) => (locale === 'zh' ? zh : en);

// The browser only exposes drag entries during the drop event. Capture every root
// before awaiting anything, and keep ordinary file drops on the FileList path.
export function droppedFolders(items: DataTransferItemList) {
  const entries = Array.from(items)
    .filter(item => item.kind === 'file')
    .map(item => item.webkitGetAsEntry?.());
  if (!entries.some(entry => entry?.isDirectory)) return;
  const roots = entries.filter((entry): entry is FileSystemEntry => !!entry);
  if (roots.length !== entries.length)
    throw new Error(
      tx('无法读取部分拖入的文件，请使用“导入项目”。', 'Some dropped files are unavailable. Use Import project.'),
    );
  return roots;
}

export async function readDroppedProject(
  roots: FileSystemEntry[],
  signal: AbortSignal,
  progress: (count: number) => void,
) {
  const files: { path: string; file: File }[] = [];
  const folders: { path: string; directory: FileSystemDirectoryEntry }[] = [];
  const failed = (path: string) =>
    new Error(
      tx('无法读取，请重新选择项目文件夹', 'Cannot read entry. Select the project folder again') + ' · ' + path,
    );

  async function collect(entries: FileSystemEntry[], prefix: string) {
    const sources: { path: string; entry: FileSystemFileEntry }[] = [];
    for (const entry of entries) {
      if (!isProjectPathPart(entry.name)) continue;
      const path = prefix + entry.name;
      if (entry.isDirectory) folders.push({ path, directory: entry as FileSystemDirectoryEntry });
      else if (entry.isFile && isLeanProjectFile(path)) sources.push({ path, entry: entry as FileSystemFileEntry });
    }
    // Only request file handles here. The project reader loads source text on demand.
    for (let i = 0; i < sources.length; i += 16) {
      signal.throwIfAborted();
      const batch = await Promise.all(
        sources.slice(i, i + 16).map(async ({ path, entry }) => {
          const file = await new Promise<File>((resolve, reject) => entry.file(resolve, () => reject(failed(path))));
          return { path, file };
        }),
      );
      signal.throwIfAborted();
      files.push(...batch);
      progress(files.length);
    }
  }

  signal.throwIfAborted();
  if (roots.length === 1 && roots[0]!.isDirectory) {
    folders.push({ path: '', directory: roots[0] as FileSystemDirectoryEntry });
  } else {
    await collect(roots, '');
  }
  // Each reader returns batches (often only 100 entries). An empty batch ends the directory.
  for (const { path, directory } of folders) {
    signal.throwIfAborted();
    const reader = directory.createReader();
    for (;;) {
      signal.throwIfAborted();
      const entries = await new Promise<FileSystemEntry[]>((resolve, reject) =>
        reader.readEntries(resolve, () => reject(failed(path || directory.name))),
      );
      signal.throwIfAborted();
      if (!entries.length) break;
      await collect(entries, path ? path + '/' : '');
    }
  }
  signal.throwIfAborted();
  return projectFromFiles(files, { stripBOM: true });
}
