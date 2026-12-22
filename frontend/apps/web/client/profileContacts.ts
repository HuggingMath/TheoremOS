import type { ProfileContact, ResearcherProfile } from '../researchProjectTypes';

export type ContactDraft = {
  wechat: string;
  email: string;
  github: string;
  linkedin: string;
  other: { title: string; url: string }[];
};
export type ContactInfo = Pick<ResearcherProfile, 'links' | 'contact'>;
export const maxLinks = 10;

export function webAddress(value: string) {
  if (!/^https?:\/\//iu.test(value)) return;
  try {
    const url = new URL(value);
    if (!url.username && !url.password) return url;
  } catch {
    return;
  }
}

export function network(url: URL) {
  const host = url.hostname.replace(/^www\./u, '');
  if (host === 'github.com' && /^\/[\w-]+\/?$/u.test(url.pathname)) return 'github';
  if (/^(?:[a-z]{2}\.)?linkedin\.com$/u.test(host) && /^\/in\/[^/]+\/?$/u.test(url.pathname)) return 'linkedin';
}

export function contactDraft(profile: ContactInfo): ContactDraft {
  const draft: ContactDraft = {
    wechat: profile.contact?.wechat ?? '',
    email: profile.contact?.email ?? '',
    github: '',
    linkedin: '',
    other: [],
  };
  profile.links.forEach((href, index) => {
    const title = profile.contact?.labels?.[index] ?? '';
    const url = webAddress(href);
    const kind = url && network(url);
    if (kind && !title && !draft[kind]) draft[kind] = href;
    else draft.other.push({ url: href, title });
  });
  return draft;
}

function profileAddress(kind: 'linkedin' | 'github', input: string) {
  const value = input.trim();
  if (!value) return '';
  const prefix = kind === 'github' ? 'https://github.com/' : 'https://www.linkedin.com/in/';
  const href = /^@?[\w-]+$/u.test(value) ? prefix + value.replace(/^@/u, '') : withScheme(value);
  const url = webAddress(href);
  return url && network(url) === kind && href.length <= 2048 ? href : undefined;
}

function withScheme(value: string) {
  if (/^[a-z][\w+.-]*:/iu.test(value)) return value;
  return /^[^/\s?#]+\.[^/\s?#]+/u.test(value) ? 'https://' + value : '';
}

export function contactPayload(
  draft: ContactDraft,
):
  | { links: string[]; contact: ProfileContact }
  | { error: 'wechat' | 'github' | 'linkedin' | 'url' | 'limit' | 'email' } {
  const contact: ProfileContact = {};
  const wechat = draft.wechat.trim();
  const email = draft.email.trim();
  if (wechat && !/^[a-zA-Z0-9_-]{1,64}$/u.test(wechat)) return { error: 'wechat' };
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/u.test(email)) return { error: 'email' };
  if (wechat) contact.wechat = wechat;
  if (email) contact.email = email;
  const links: string[] = [];
  for (const kind of ['github', 'linkedin'] as const) {
    const href = profileAddress(kind, draft[kind]);
    if (href === undefined) return { error: kind };
    if (href) links.push(href);
  }
  const labels = links.map(() => '');
  for (const entry of draft.other) {
    const value = entry.url.trim();
    const label = entry.title.trim();
    if (!value && !label) continue;
    const href = withScheme(value);
    if (href.length > 2048 || !webAddress(href)) return { error: 'url' };
    links.push(href);
    labels.push(label);
  }
  if (links.length > maxLinks) return { error: 'limit' };
  if (labels.some(Boolean)) contact.labels = labels;
  return { links, contact };
}
