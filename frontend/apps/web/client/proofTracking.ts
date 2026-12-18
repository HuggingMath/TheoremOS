import { useEffect, useMemo, useState } from 'preact/hooks';
import type { ProofReading, ProofReadingAction, ProofStep, PublicProof } from '../communityTypes';
import { proofHistory, type HistoryEntry } from './proofHistory';
import type { ReviewRoute } from './proofReviews';

type Reading = Map<string, Set<string>>;

export function trackingKey(problem: string, signed: boolean, owner?: string) {
  if (signed && !owner) return '';
  return `theoremos.proof.follow:${signed ? owner : 'guest'}:${problem}`;
}

const stamp = (event: HistoryEntry) => `${event.key}@${event.record.createdAt}`;

export function trackRoute(reading: Reading, root: string, events: HistoryEntry[], follow: boolean) {
  const next = new Map(reading);
  if (!follow) next.delete(root);
  else if (!next.has(root)) next.set(root, new Set(events.filter(event => event.root.id === root).map(stamp)));
  return next;
}

export function markEntries(reading: Reading, entries: HistoryEntry[]) {
  const next = new Map(reading);
  for (const event of entries) {
    const root = event.root.id;
    const seen = next.get(root);
    if (!seen) continue;
    if (seen === reading.get(root)) next.set(root, new Set(seen));
    next.get(root)!.add(stamp(event));
  }
  return next;
}

export function routeUpdates(reading: Reading, events: HistoryEntry[]) {
  const counts = new Map<string, number>();
  const unread = new Set<HistoryEntry>();
  for (const event of events) {
    const root = event.root.id;
    const seen = reading.get(root);
    if (!seen) continue;
    const fresh = !seen.has(stamp(event));
    if (fresh) unread.add(event);
    counts.set(root, (counts.get(root) ?? 0) + Number(fresh));
  }
  return { counts, unread };
}

function toReading(records: ProofReading): Reading {
  const reading: Reading = new Map();
  for (const [id, entries] of Object.entries(records)) {
    if (Array.isArray(entries) && entries.every(item => typeof item === 'string')) reading.set(id, new Set(entries));
  }
  return reading;
}

export function parseReading(raw: string | null): Reading {
  try {
    return raw ? toReading(JSON.parse(raw)) : new Map();
  } catch {
    return new Map();
  }
}

export function pendingImport(local: Reading, account: Reading, events: HistoryEntry[]) {
  const ids = new Set<string>();
  const seen: string[] = [];
  for (const event of events) {
    const root = event.root.id;
    const previous = local.get(root);
    if (!previous || account.has(root)) continue;
    ids.add(root);
    const entry = stamp(event);
    if (previous.has(entry)) seen.push(entry);
  }
  return { ids: [...ids], seen };
}

function loadReading(key: string) {
  try {
    return { reading: parseReading(key ? localStorage.getItem(key) : null), temporary: !key };
  } catch {
    return { reading: new Map<string, Set<string>>(), temporary: true };
  }
}

export function useProofTracking(
  key: string,
  proof: PublicProof | undefined,
  branches: { entries: ProofStep[] }[],
  route: ReviewRoute | undefined,
  sync: { busy: boolean; save: (action: ProofReadingAction) => Promise<boolean> },
) {
  const [{ reading: local, temporary }, setState] = useState(() => loadReading(key));
  const steps = proof?.steps;
  const account = proof?.reading;
  const reading = useMemo(() => (account ? toReading(account) : local), [account, local]);
  useEffect(() => {
    if (temporary) return;
    const sync = (event: StorageEvent) => {
      if (event.key === key || event.key === null) setState(loadReading(key));
    };
    window.addEventListener('storage', sync);
    return () => window.removeEventListener('storage', sync);
  }, [key, temporary]);

  const active = !!route?.timeline || !!(route?.tree && route.id) || reading.size > 0;
  const id = route?.timeline && route.id;
  const oldest = route?.timeline?.oldest;
  const history = useMemo(
    () => (active && steps ? proofHistory(steps, branches, id, oldest) : undefined),
    [active, steps, branches, id, oldest],
  );
  const updates = useMemo(() => routeUpdates(reading, history?.events ?? []), [reading, history]);
  const legacy = useMemo(
    () => (account && local.size && history ? pendingImport(local, reading, history.events) : undefined),
    [account, local, reading, history],
  );
  function updateLocal(change: (current: Reading) => Reading) {
    const current = temporary ? { reading: local, temporary } : loadReading(key);
    const next = change(current.temporary ? local : current.reading);
    if (!current.temporary) {
      try {
        if (next.size) {
          const entries = Object.fromEntries([...next].map(([id, set]) => [id, [...set]]));
          localStorage.setItem(key, JSON.stringify(entries));
        } else localStorage.removeItem(key);
      } catch {
        setState({ reading: next, temporary: true });
        return;
      }
    }
    setState({ reading: next, temporary: current.temporary });
  }
  function removeLocal(ids: string[]) {
    if (!ids.some(id => local.has(id))) return;
    updateLocal(current => {
      const next = new Map(current);
      for (const id of ids) next.delete(id);
      return next;
    });
  }
  return {
    history,
    ...updates,
    temporary,
    account: !!account,
    busy: sync.busy,
    importCount: legacy?.ids.length ?? 0,
    importLocal: async () => {
      if (legacy?.ids.length && (await sync.save({ action: 'followRoutes', ...legacy }))) removeLocal(legacy.ids);
    },
    follow: async (root: string, enabled: boolean) => {
      const events = history?.events ?? [];
      if (!account) {
        updateLocal(current => trackRoute(current, root, events, enabled));
        return true;
      }
      const saved = await sync.save(
        enabled
          ? { action: 'followRoutes', ids: [root], seen: events.filter(event => event.root.id === root).map(stamp) }
          : { action: 'unfollowRoute', id: root },
      );
      if (saved) removeLocal([root]);
      return saved;
    },
    markRead: (entries: HistoryEntry[]) => {
      if (account) void sync.save({ action: 'markRead', seen: entries.map(stamp) });
      else updateLocal(current => markEntries(current, entries));
    },
  };
}
