import type { BulletinEdition } from '../shared';
import { bulletinEditionLink, type BulletinView } from './proofReviews';

export function bulletinBookmarkKey(problem: string, root: string, signed: boolean, owner?: string) {
  if (signed && !owner) return '';
  const reader = signed ? 'account:' + encodeURIComponent(owner!) : 'guest';
  return 'theoremos.bulletin:' + reader + ':' + problem + ':' + root;
}

export function bulletinBookmark(
  base: string,
  root: string,
  view: BulletinView,
  editions: BulletinEdition[],
  saved: string | null,
  digest?: string,
) {
  const current = editions.find(entry => entry.id === (view.archive ?? digest));
  const marked = editions.find(entry => entry.id === saved);
  const original = marked && bulletinEditionLink(base, root, view.period, marked.id);
  const canCompare =
    marked &&
    marked.id !== view.from &&
    marked.id !== current?.id &&
    (view.archive ? current && current.createdAt > marked.createdAt : !!digest);
  const compare = canCompare ? bulletinEditionLink(base, root, view.period, view.archive, marked.id) : undefined;
  return { current, marked, original, compare };
}
