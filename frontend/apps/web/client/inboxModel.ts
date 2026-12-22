import type { ProofInboxRoute, ProofUpdate, PublicProof } from '../communityTypes';
import { proofInboxRoutes } from '../shared';
import { parseReading } from './proofTracking';
import type { ProofCall } from './PublicProofRoom';

export type InboxFilter = 'all' | 'unread' | 'reviews';

export function inboxFilter(hash: string): InboxFilter | undefined {
  if (hash === '#research-inbox') return 'all';
  if (hash === '#research-inbox-unread') return 'unread';
  if (hash === '#research-inbox-reviews') return 'reviews';
}

export function inboxGroups(routes: ProofInboxRoute[], filter: InboxFilter) {
  const rows = routes.flatMap(route => {
    const updates: ProofUpdate[] = [];
    if (filter === 'reviews') {
      updates.push(...route.objections);
      updates.sort((left, right) => right.createdAt.localeCompare(left.createdAt));
    } else if (filter === 'all') updates.push(route.latest);
    else if (route.latestUnread) updates.push(route.latestUnread);
    return updates.length ? [{ route, updates }] : [];
  });
  rows.sort((left, right) => right.updates[0]!.createdAt.localeCompare(left.updates[0]!.createdAt));
  const groups = new Map<string, typeof rows>();
  for (const row of rows) {
    const id = row.route.problemId;
    if (!groups.has(id)) groups.set(id, []);
    groups.get(id)!.push(row);
  }
  return [...groups];
}

export async function loadInbox(call: ProofCall, known: ReadonlySet<string>, account: boolean, prefix: string) {
  if (account) {
    const routes = await call<ProofInboxRoute[]>('/api/community/research/inbox');
    return { routes: routes.filter(route => known.has(route.problemId)), failed: false };
  }
  const routes: ProofInboxRoute[] = [];
  let failed = false;
  if (!prefix) return { routes, failed };
  const followed: { id: string; reading: ReturnType<typeof parseReading> }[] = [];
  for (let index = 0; index < localStorage.length; index++) {
    const key = localStorage.key(index);
    if (!key?.startsWith(prefix)) continue;
    const id = key.slice(prefix.length);
    if (!known.has(id)) continue;
    const reading = parseReading(localStorage.getItem(key));
    if (reading.size) followed.push({ id, reading });
  }
  for (let index = 0; index < followed.length; index += 4) {
    const results = await Promise.allSettled(
      followed.slice(index, index + 4).map(async ({ id, reading }) => {
        const proof = await call<PublicProof>(`/api/community/research/${id}/proof`);
        return proofInboxRoutes(id, proof.steps, reading);
      }),
    );
    for (const result of results) {
      if (result.status === 'fulfilled') routes.push(...result.value);
      else failed = true;
    }
  }
  return { routes, failed };
}
