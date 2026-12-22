import { cacheWork, EditConflict, getWork, listWork, type Notebook, type WorkSummary } from './derivationNotebook';

export type NotebookAccess = { account?: boolean; owner: string; csrf: string };
export type SyncState = 'local' | 'synced' | 'pending' | 'offline' | 'conflict' | 'session' | 'invalid' | 'large';
type CloudRecord = { revision: string; note: Omit<Notebook, 'serial' | 'sync'> };
type CloudRow = Omit<WorkSummary, 'sync'> & { revision: string };
class SyncError extends Error {
  constructor(readonly state: SyncState) {
    super(state);
  }
}
async function request<T>(access: NotebookAccess, id = '', update?: string): Promise<T> {
  if (!access.account || !navigator.onLine) throw new SyncError('offline');
  const response = await fetch('/api/notebooks' + (id ? '/' + encodeURIComponent(id) : ''), {
    method: update ? 'PUT' : 'GET',
    headers: {
      'X-Notebook-Owner': access.owner,
      ...(update ? { 'Content-Type': 'application/json', 'X-CSRF-Token': access.csrf } : {}),
    },
    cache: 'no-store',
    signal: AbortSignal.timeout(15000),
    body: update,
  });
  if (
    response.status === 401 ||
    response.status === 403 ||
    response.status === 428 ||
    response.headers.get('X-Theoremos-Owner') !== access.owner
  )
    throw new SyncError('session');
  if (response.status === 409) throw new SyncError('conflict');
  if (response.status === 413) throw new SyncError('large');
  if (response.status === 400) throw new SyncError('invalid');
  if (!response.ok) throw new SyncError('offline');
  return response.json();
}
export function syncFailure(error: unknown): SyncState {
  if (error instanceof EditConflict) return 'conflict';
  return error instanceof SyncError ? error.state : 'offline';
}
export function syncState(note: WorkSummary): SyncState {
  return note.sync?.pending ? 'pending' : note.sync?.base ? 'synced' : 'local';
}
export async function uploadWork(access: NotebookAccess, work: Notebook) {
  const { serial, sync, ...note } = work;
  if (!sync?.pending) return work;
  const { revision } = await request<{ revision: string }>(
    access,
    work.id,
    JSON.stringify({ base: sync.base, revision: sync.pending, note }),
  );
  if (revision !== sync.pending) throw new SyncError('invalid');
  return cacheWork(access.owner, { ...note, serial, sync: { base: revision } }, true);
}
export async function downloadWork(access: NotebookAccess, id: string, local?: Notebook) {
  const { note, revision } = await request<CloudRecord>(access, id);
  if (note.id !== id) throw new SyncError('invalid');
  if (local?.sync?.base === revision && !local.sync.pending) return local;
  return cacheWork(access.owner, { ...note, serial: local?.serial ?? 0, sync: { base: revision } });
}
export async function resumeWork(access: NotebookAccess, id: string) {
  const local = await getWork(access.owner, id);
  // A local-only note predates sync. Only explicit opt-in may put it on the server.
  if (!access.account || (local && !local.sync)) return { note: local, state: 'local' as const };
  try {
    const note = local?.sync?.pending ? await uploadWork(access, local) : await downloadWork(access, id, local);
    return { note, state: 'synced' as const };
  } catch (error) {
    return { note: local, state: syncFailure(error) };
  }
}
export async function notebookIndex(access: NotebookAccess, retry = false) {
  const rows = await listWork(access.owner);
  const states = new Map<string, SyncState>();
  if (!access.account) return { rows, states, error: undefined };
  try {
    if (retry) {
      for (const row of rows) {
        if (!row.sync?.pending) continue;
        const result = await resumeWork(access, row.id);
        if (result.note) row.sync = result.note.sync;
        states.set(row.id, result.state);
      }
    }
    const { notes } = await request<{ notes: CloudRow[] }>(access);
    const merged = new Map(rows.map(row => [row.id, row]));
    for (const { revision, ...remote } of notes) {
      const local = merged.get(remote.id);
      if (local && (!local.sync || local.sync.pending)) {
        if (local.sync?.pending && local.sync.base !== revision && local.sync.pending !== revision)
          states.set(local.id, 'conflict');
        continue;
      }
      merged.set(remote.id, { ...remote, sync: { base: revision } });
    }
    return { rows: [...merged.values()].sort((a, b) => b.time - a.time), states, error: undefined };
  } catch (error) {
    return { rows, states, error: syncFailure(error) };
  }
}
