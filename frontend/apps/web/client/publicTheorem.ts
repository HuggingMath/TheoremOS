import { h, render } from 'preact';
import { TheoremReader, isReadingRoute } from './theoremReader';
import type { ResearchProjectDetail } from '../researchProjectTypes';

import { publicTopics, featuredTopics, replyHash } from './theoremParticipation';

// This entry runs before the workbench module and sends no account cookies.
declare global {
  interface Window {
    publicTheoremRead?: Promise<ResearchProjectDetail | undefined>;
  }
}

async function readPublicTheorem(id: string) {
  const response = await fetch('/api/research/theorems/' + encodeURIComponent(id), {
    credentials: 'omit',
    cache: 'no-store',
    headers: { Accept: 'application/json' },
    signal: AbortSignal.timeout(15000),
  });
  if (!response.ok || response.headers.has('X-Theoremos-Owner')) return;
  const { item }: { item: ResearchProjectDetail } = await response.json();
  if (item.id === id && item.visibility === 'public' && !item.permissions.member) return item;
}

function text(tag: string, content: string, className = '') {
  const element = document.createElement(tag);
  element.className = className;
  element.textContent = content;
  return element;
}

function requestedVersion(project: ResearchProjectDetail, query: URLSearchParams) {
  const id = query.get('version') ?? project.currentStatementVersionId;
  return project.versions.find(version => version.id === id);
}

function showPublicTheorem(project?: ResearchProjectDetail) {
  const main = document.querySelector<HTMLElement>('#research-root > main[data-theorem-start]');
  if (!main || !project) return;
  const query = new URLSearchParams(location.search);
  const en = query.get('lang') === 'en';
  const body = text('div', '', 'research-panel');
  const version = requestedVersion(project, query);
  if (query.has('version') && !version) return;
  const invitation = text('section', '', 'research-panel theorem-join');
  invitation.id = 'participate';
  const options = text('div', '', 'theorem-topics');
  for (const topic of featuredTopics(publicTopics(project, version, en), project.owner.id, en)) {
    const link = document.createElement('a');
    link.href = topic.hash;
    link.append(text('strong', topic.title), text('span', topic.prompt), text('b', topic.action + ' →'));
    options.append(link);
  }
  invitation.append(
    text('h2', en ? 'How to contribute' : '如何参与这道题'),
    text('p', en ? 'Read a question now. Reply tools are loading.' : '可以先阅读材料，回复功能正在加载。'),
    options,
  );
  body.append(text('p', project.description, 'research-description'));
  if (version) {
    const lean = document.createElement('details');
    lean.id = 'review-lean';
    lean.append(
      text('summary', en ? 'Lean statement and source' : 'Lean 陈述与来源'),
      text('pre', version.source, 'research-block-code'),
    );
    body.append(text('p', version.statement, 'research-description'), lean);
  }
  for (const entry of project.feedback) {
    if (entry.kind !== 'discussion' || entry.visibility !== 'public') continue;
    const post = document.createElement('article');
    post.id = 'feedback-' + entry.id;
    const byline = text('h3', entry.author.displayName);
    byline.id = replyHash(entry).slice(1);
    post.append(byline);
    for (const paragraph of entry.text.split(String.fromCharCode(10, 10))) post.append(text('p', paragraph));
    body.append(post);
  }
  body.id = 'research-discussion';
  const heading = text('div', '', 'research-heading');
  heading.append(text('h1', project.title));
  const content = text('div', '', 'research-content');
  content.append(invitation, body);
  main.className = 'research-shell';
  main.removeAttribute('role');
  main.replaceChildren(heading, content);
  const reveal = () => {
    if (!main.isConnected) return;
    const target = document.getElementById(location.hash.slice(1));
    if (target instanceof HTMLDetailsElement) target.open = true;
    target?.scrollIntoView({ block: 'start' });
  };
  if (location.hash) reveal();
  window.addEventListener('hashchange', reveal);
  performance.mark('theorem-preview');
}

function openWorkspace() {
  const template = document.querySelector<HTMLTemplateElement>('#theorem-workspace');
  if (template) template.replaceWith(document.importNode(template.content, true));
}

async function openPage() {
  const query = new URLSearchParams(location.search);
  const id = query.get('id') ?? '';
  if (/^theorem-[a-zA-Z0-9_-]+$/.test(id) && !query.has('accountDraft') && !query.has('create')) {
    // Private links and transient failures fall through to the signed-in workbench.
    window.publicTheoremRead = readPublicTheorem(id).catch(() => undefined);
    if (isReadingRoute(query)) {
      const project = await window.publicTheoremRead;
      const main = document.querySelector<HTMLElement>('main[data-theorem-start]');
      if (project && main && isReadingRoute(query)) {
        const version = requestedVersion(project, query);
        if (!version && query.has('version')) {
          const en = query.get('lang') === 'en';
          const current = document.createElement('a');
          current.href = 'theorems.html?' + new URLSearchParams({ lang: en ? 'en' : 'zh', id });
          current.textContent = en ? 'Read the current version' : '查看当前版本';
          main.className = 'theorem-reader reader-missing';
          main.removeAttribute('data-theorem-start');
          main.replaceChildren(text('h1', en ? 'This version is unavailable.' : '此版本暂不可用。'), current);
          return;
        }
        if (!version) return openWorkspace();
        main.className = 'theorem-reader';
        main.removeAttribute('role');
        main.removeAttribute('data-theorem-start');
        main.replaceChildren();
        render(h(TheoremReader, { project, version, refresh: readPublicTheorem }), main);
        performance.mark('theorem-preview');
        return;
      }
    } else {
      void window.publicTheoremRead.then(showPublicTheorem);
    }
  }
  openWorkspace();
}
void openPage().catch(openWorkspace);
