import { useEffect, useMemo, useState } from 'preact/hooks';
import type { ProofStep } from '../communityTypes';
import type { BulletinArchive } from '../shared';
import { bulletinReturn, premiseChanges, savedApproaches } from './bulletinReturnModel';
import type { OpenProblem } from './openProblems';
import { paperIndex } from './paperDiscussions';
import { noteKind } from './proofNotesModel';
import { bulletinLink, reviewLink } from './proofReviews';
import { Rich } from './richText';
import type { ProofCall } from './PublicProofRoom';

type Props = {
  problem: OpenProblem;
  language: 'zh' | 'en';
  steps: ProofStep[];
  signed: boolean;
  proofOwner?: string;
  call: ProofCall;
};

type Bookmark = ReturnType<typeof savedApproaches>[number];

function PremiseAlerts({
  steps,
  root,
  archived,
  base,
  language,
}: Pick<Props, 'steps' | 'language'> & { root: string; archived?: ProofStep[]; base: string }) {
  const rows = useMemo(() => premiseChanges(steps, root, archived), [steps, root, archived]);
  if (!rows.length) return null;
  const tx = (zh: string, en: string) => (language === 'zh' ? zh : en);
  const pending = rows.filter(row => !row.checked || row.concerns.length);
  const disputed = rows.filter(row => row.concerns.length).length;
  const mine = pending.filter(row => row.step.mine).length;
  const explained = rows.length - pending.length;
  const numbers = new Map(steps.map((step, index) => [step.id, index + 1]));
  const reasons = {
    disputed: tx('有异议', 'Challenged'),
    outdated: tx('已修订', 'Revised'),
    withdrawn: tx('已撤回', 'Withdrawn'),
    unavailable: tx('前提不可用', 'Premise unavailable'),
  };
  const timing = {
    changed: tx('书签后有变', 'Since bookmark'),
    existing: tx('书签时已有', 'At bookmark'),
    current: tx('当前状态', 'Current status'),
  };
  return (
    <details class="premise-alerts">
      <summary>
        {pending.length
          ? tx(`前提需复核 · 影响 ${pending.length} 步`, `Check premises · Steps affected: ${pending.length}`)
          : tx('前提复核', 'Premise checks')}
        {mine > 0 && tx(`（我的 ${mine} 步）`, ` (yours: ${mine})`)}
        {disputed > 0 && tx(` · 仍有分歧 ${disputed} 步`, ` · In dispute: ${disputed}`)}
        {explained > 0 && tx(` · 作者已说明 ${explained} 步`, ` · With author notes: ${explained}`)}
      </summary>
      <p>
        {tx(
          '只追溯作者标注的引用。异议不代表结论错误。',
          'Only explicit citations are traced. A challenge does not refute a conclusion.',
        )}
      </p>
      <ul>
        {rows.map(({ step, causes, checked, concerns, questionId }) => (
          <li key={step.id}>
            <a href={reviewLink(base, 'all', step.id)}>
              #{numbers.get(step.id)} {step.title || noteKind(step.kind, language) || tx('研究路线', 'Approach')}
              {' · '}
              {step.mine ? tx('我的', 'Yours') : <bdi>{step.author.name}</bdi>}
              {concerns.length
                ? tx(' · 查看分歧', ' · View concerns')
                : checked
                  ? tx(' · 查看说明', ' · Read note')
                  : step.mine && tx(' · 去复核', ' · Recheck')}
            </a>
            <div>
              {concerns[0]?.condition && (
                <div class="premise-concern">
                  {tx('分歧', 'Dispute')} #{numbers.get(concerns[0].premiseId) ?? '?'} ·{' '}
                  <Rich inline text={concerns[0].condition} />
                  {questionId && (
                    <a href={base + '@gap-' + questionId}>
                      {' '}
                      · {tx('研究子问题', 'Research question')} #{numbers.get(questionId)} →
                    </a>
                  )}
                  {concerns.length > 1 && tx(`（共 ${concerns.length} 条）`, ` (${concerns.length} total)`)}
                </div>
              )}
              {causes.map(({ id, state, direct, since, reviewer, latest }) => (
                <div key={id}>
                  {direct ? tx('直接引用', 'Direct:') : tx('间接依赖', 'Indirect:')}{' '}
                  {state === 'unavailable' ? (
                    reasons[state]
                  ) : state === 'withdrawn' ? (
                    <>
                      #{numbers.get(id)} {reasons[state]}
                    </>
                  ) : (
                    <a href={reviewLink(base, 'all', id, reviewer)}>
                      #{numbers.get(id)} {reasons[state]}
                    </a>
                  )}
                  {latest && (
                    <a href={reviewLink(base, 'all', latest)}>
                      {' '}
                      → {tx('新版', 'Latest')} #{numbers.get(latest)}
                    </a>
                  )}
                  {' · '}
                  <span data-since={since}>{timing[since]}</span>
                </div>
              ))}
            </div>
          </li>
        ))}
      </ul>
    </details>
  );
}

function ReturnLinks({ problem, language, steps, call, bookmark }: Props & { bookmark: Bookmark }) {
  const tx = (zh: string, en: string) => (language === 'zh' ? zh : en);
  const base = '#research-open-' + problem.id;
  const endpoint = '/api/community/research/' + problem.id + '/bulletins/' + bookmark.root + '/' + bookmark.saved;
  const [edition, setEdition] = useState<BulletinArchive | null>();
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    setEdition(undefined);
    void call<BulletinArchive>(endpoint).then(
      data => {
        if (active) setEdition(data);
      },
      () => {
        if (active) setEdition(null);
      },
    );
    return () => {
      active = false;
    };
  }, [call, endpoint, attempt]);
  const result = useMemo(() => {
    if (!edition) return;
    const findPaper = paperIndex(problem.mapGoal?.branches ?? []);
    return bulletinReturn(bookmark, edition, steps, findPaper, base, language);
  }, [bookmark, edition, steps, problem, base, language]);
  if (edition === undefined) return <span role="status">{tx('正在核对书签…', 'Checking bookmark…')}</span>;
  const live = bulletinLink(base, bookmark.root, 'all');
  const alerts = (
    <PremiseAlerts
      steps={steps}
      root={bookmark.root}
      archived={result ? edition?.steps : undefined}
      base={base}
      language={language}
    />
  );
  if (!result || !edition)
    return (
      <>
        <span role="status">{tx('暂时无法读取这期公报。', 'Could not load this edition.')}</span>
        <button class="community-link" onClick={() => setAttempt(value => value + 1)}>
          {tx('重试', 'Retry')}
        </button>
        <a href={live}>{tx('实时公报', 'Live bulletin')} →</a>
        {alerts}
      </>
    );
  const { changes } = result;
  const counts =
    changes &&
    [
      changes.additions.length &&
        tx(`新增或更新 ${changes.additions.length} 条`, `New or updated: ${changes.additions.length}`),
      changes.confirmed.length &&
        tx(`已释疑或确认回应 ${changes.confirmed.length} 条`, `Resolved or confirmed: ${changes.confirmed.length}`),
      changes.opened.length &&
        tx(`新增异议或缺口 ${changes.opened.length} 处`, `New objections or gaps: ${changes.opened.length}`),
      changes.absent.length &&
        tx(`未收录且未确认 ${changes.absent.length} 条`, `No longer listed, unconfirmed: ${changes.absent.length}`),
    ]
      .filter(Boolean)
      .join(' · ');
  return (
    <>
      <span role="status">
        {changes
          ? counts || tx('讨论有变化', 'Discussion updated')
          : tx('与书签内容一致', 'No changes since this edition')}
      </span>
      <nav>
        <a href={result.original}>
          {tx('书签原文', 'Bookmarked edition')} ·{' '}
          <time dateTime={edition.createdAt}>{edition.createdAt.slice(0, 10)}</time>
        </a>
        <a href={result.compare ?? live}>
          {changes ? tx('查看全部变化', 'See all changes') : tx('实时公报', 'Live bulletin')} →
        </a>
      </nav>
      {alerts}
    </>
  );
}

export function BulletinReturn(props: Props) {
  const { steps, problem, signed, proofOwner, language } = props;
  const tx = (zh: string, en: string) => (language === 'zh' ? zh : en);
  const [revision, setRevision] = useState(0);
  const [selected, setSelected] = useState<string>();
  useEffect(() => {
    const refresh = (event: StorageEvent) => {
      if (!event.key || event.key.startsWith('theoremos.bulletin:')) setRevision(value => value + 1);
    };
    addEventListener('storage', refresh);
    return () => removeEventListener('storage', refresh);
  }, []);
  const bookmarks = useMemo(() => {
    try {
      return savedApproaches(steps, problem.id, signed, proofOwner, key => localStorage.getItem(key));
    } catch {
      return [];
    }
  }, [steps, problem.id, signed, proofOwner, revision]);
  const bookmark = bookmarks.find(item => item.root === selected) ?? bookmarks[0];
  if (!bookmark) return null;
  const label = tx('从书签继续', 'Continue from bookmark');
  const title = (item: Bookmark) => item.title || tx('研究路线', 'Approach') + ' · ' + item.root.slice(-6);
  return (
    <aside class="bulletin-return" aria-label={label}>
      <div>
        <strong>{label}</strong>
        {bookmarks.length > 1 ? (
          <select
            aria-label={tx('已加书签的路线', 'Bookmarked approaches')}
            value={bookmark.root}
            onChange={event => setSelected(event.currentTarget.value)}
          >
            {bookmarks.map(item => (
              <option key={item.root} value={item.root}>
                {title(item)}
              </option>
            ))}
          </select>
        ) : (
          <bdi>{title(bookmark)}</bdi>
        )}
      </div>
      <ReturnLinks key={bookmark.root + bookmark.saved} {...props} bookmark={bookmark} />
    </aside>
  );
}
