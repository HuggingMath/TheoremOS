import type { Manuscript } from './readingSource';

// Local copies and marginalia stay in the current browser and are scoped to the workbench owner.
export type Book = { id: string; title: string; time: number };
export type ReadingTurn = { question: string; answer: string; step?: number; model: string; kind: string };
export type PageNotes = { note: string; level: string; draft: string; turns: ReadingTurn[] };
export const blankNotes = (): PageNotes => ({ note: '', level: 'reading', draft: '', turns: [] });

function openLibrary() {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const req = indexedDB.open('theoremos.reading', 2);
    req.onupgradeneeded = () => {
      for (const name of ['texts', 'books', 'notes', 'work', 'workIndex']) {
        if (!req.result.objectStoreNames.contains(name)) req.result.createObjectStore(name);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}
export async function library<T>(
  write: boolean,
  access: (tx: IDBTransaction) => IDBRequest<T>,
  stores = ['texts', 'books', 'notes'],
) {
  const db = await openLibrary();
  try {
    return await new Promise<T>((resolve, reject) => {
      const tx = db.transaction(stores, write ? 'readwrite' : 'readonly');
      const req = access(tx);
      tx.oncomplete = () => resolve(req.result);
      tx.onabort = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}
export function listBooks(owner: string): Promise<Book[]> {
  return library(false, tx => tx.objectStore('books').getAll(IDBKeyRange.bound([owner], [owner, []])));
}
export function savePaper(owner: string, id: string, paper: Manuscript) {
  return library(true, tx => {
    tx.objectStore('texts').put(paper, [owner, id]);
    return tx.objectStore('books').put({ id, title: paper.title, time: Date.now() }, [owner, id]);
  });
}
export function forgetPaper(owner: string, id: string) {
  return library(true, tx => {
    tx.objectStore('texts').delete([owner, id]);
    tx.objectStore('notes').delete(IDBKeyRange.bound([owner, id], [owner, id, []]));
    return tx.objectStore('books').delete([owner, id]);
  });
}
