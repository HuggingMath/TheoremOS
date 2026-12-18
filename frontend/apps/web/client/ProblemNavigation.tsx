import { useEffect, useRef, useState } from 'preact/hooks';
import type { OpenProblem } from './openProblems';
import type { PaperActivity } from './paperDiscussions';
import { bulletinLink, consensusLink, manuscriptLink, notesLink, treeLink, type ReviewRoute } from './proofReviews';
import { Icon } from './ui/Icon';

export type ReadingPage = 'discussion' | 'collaboration' | 'desk' | 'sources';

type Props = {
  problem: OpenProblem;
  language: 'zh' | 'en';
  page?: ReadingPage;
  review?: ReviewRoute;
  gaps: boolean;
  activity?: PaperActivity;
};

export function ProblemNavigation({ problem, language, page, review, gaps, activity }: Props) {
  const tx = (zh: string, en: string) => (language === 'zh' ? zh : en);
  const base = '#research-open-' + problem.id;
  const extra = useRef<HTMLDetailsElement>(null);
  const [compact, setCompact] = useState(() => window.matchMedia('(max-width: 980px)').matches);
  useEffect(() => {
    const screen = window.matchMedia('(max-width: 980px)');
    const resize = () => setCompact(screen.matches);
    screen.addEventListener('change', resize);
    return () => screen.removeEventListener('change', resize);
  }, []);
  const reviewSections = [
    'tree',
    'manuscript',
    'timeline',
    'atlas',
    'bulletin',
    'consensus',
    'notes',
    'report',
  ] as const;
  const current = gaps
    ? 'gaps'
    : review
      ? (reviewSections.find(section => review[section]) ?? 'reviews')
      : (page ?? 'overview');
  const pages = [
    ['overview', base, 'book-open', tx('问题概览', 'Overview')],
    ['discussion', base + '@discussion', 'message-square-text', tx('共证讨论', 'Discussion')],
    ['collaboration', base + '@collaboration', 'users', tx('同行协作', 'Collaborate')],
    ['tree', treeLink(base), 'git-branch', tx('问题树', 'Questions')],
    ['desk', base + '@desk', 'network', tx('研究地图', 'Research map')],
    ['manuscript', manuscriptLink(base), 'file-pen', tx('共证手稿', 'Manuscript')],
    ['sources', base + '@sources', 'bookmark', tx('参考文献', 'References')],
  ] as const;
  const tools = [
    ...(compact ? pages.slice(3) : []),
    ['timeline', base + '@timeline', 'clock-3', tx('进展时间线', 'Timeline')],
    ['gaps', base + '@gaps', 'message-circle-question', tx('论证缺口', 'Proof gaps')],
    ['reviews', base + '@reviews', 'git-compare', tx('争议地图', 'Review map')],
    ['atlas', base + '@atlas', 'network', tx('全题证明图谱', 'Proof atlas')],
    ['impact', '#research-impact@' + problem.id, 'git-compare', tx('跨题引用图谱', 'Lemma citations')],
    ['methods', '#research-methods@' + problem.id, 'git-branch', tx('跨问题方法图谱', 'Methods across problems')],
    ['bulletin', bulletinLink(base), 'archive', tx('研究进展公报', 'Bulletin')],
    ['consensus', consensusLink(base), 'list-checks', tx('共识与分歧', 'Evidence and disputes')],
    ['notes', notesLink(base), 'square-pen', tx('研究札记', 'Research notes')],
  ] as const;
  const selectedTool = tools.find(([id]) => id === current);
  const primary = compact ? pages.slice(0, selectedTool ? 2 : 3) : pages;
  const menuItems = compact && selectedTool ? [pages[2], ...tools] : tools;
  useEffect(() => {
    const menu = extra.current;
    if (!menu) return;
    menu.open = false;
    const dismiss = (event: Event) => {
      if (!menu.contains(event.target as Node)) menu.open = false;
    };
    document.addEventListener('pointerdown', dismiss);
    document.addEventListener('focusin', dismiss);
    return () => {
      document.removeEventListener('pointerdown', dismiss);
      document.removeEventListener('focusin', dismiss);
    };
  }, [current, problem.id, compact]);
  return (
    <div class="problem-navigation">
      <nav class="problem-pages" aria-label={tx('研究导航', 'Research navigation')}>
        {primary.map(([id, href, , label]) => (
          <a key={id} href={href} aria-current={current === id ? 'page' : undefined}>
            {compact && id === 'overview'
              ? tx('概览', 'Overview')
              : compact && id === 'discussion'
                ? tx('讨论', 'Discuss')
                : compact && id === 'collaboration'
                  ? tx('协作', 'Peers')
                  : label}
          </a>
        ))}
      </nav>
      <details
        ref={extra}
        class="problem-more"
        onToggle={event => {
          const menu = event.currentTarget;
          if (menu.open) menu.querySelector('nav')?.scrollIntoView({ block: 'nearest' });
        }}
        onKeyDown={event => {
          if (event.key === 'Escape' && event.currentTarget.open) {
            event.currentTarget.open = false;
            event.currentTarget.querySelector('summary')?.focus();
          }
        }}
      >
        <summary
          data-active={!!selectedTool}
          aria-label={compact && selectedTool ? tx('更多：', 'More: ') + selectedTool[3] : undefined}
        >
          <span>
            {compact && selectedTool?.[0] === 'consensus'
              ? tx('共识与分歧', 'Disputes')
              : selectedTool
                ? selectedTool[3]
                : tx('更多', 'More')}
          </span>
          <Icon name="chevron-down" />
        </summary>
        <nav aria-label={tx('更多研究工具', 'More research tools')}>
          {menuItems.map(([id, href, icon, label]) => (
            <a
              href={href}
              data-group={id === 'timeline' ? 'tools' : undefined}
              key={id}
              aria-current={current === id ? 'page' : undefined}
              onClick={() => {
                if (extra.current) extra.current.open = false;
              }}
            >
              <Icon name={icon} />
              {label}
              {id === 'gaps' && !!activity?.unanswered && (
                <small>{tx(`${activity.unanswered} 待回应`, `${activity.unanswered} unanswered`)}</small>
              )}
              {id === 'reviews' && !!activity?.disputed && (
                <small>{tx(`${activity.disputed} 处异议`, `${activity.disputed} disputed`)}</small>
              )}
            </a>
          ))}
        </nav>
      </details>
    </div>
  );
}
