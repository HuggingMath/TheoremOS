import { useEffect, useState } from 'preact/hooks';
import { methodMentions } from '../communityTypes';
import type { GapPeer, PeerOffer } from '../communityTypes';
import { openProblems, fields, type OpenProblem } from './openProblems';
import type { ProofCall } from './PublicProofRoom';
import { researcherLink } from './ResearchProfile';
import { reviewLink } from './proofReviews';
import { Rich } from './richText';
import { Icon } from './ui/Icon';

const problems = new Map(openProblems.map(problem => [problem.id, problem]));
type Language = 'zh' | 'en';
export type Contact = {
  id: string;
  author: { id: string; name: string };
  cross?: { problemId: string; review: boolean };
};
export function sourceLink(source: NonNullable<PeerOffer['source']>, recipientId: string) {
  const base = '#research-open-' + source.problemId;
  return source.review ? reviewLink(base, 'all', source.stepId, recipientId) : base + '@collaboration-' + source.stepId;
}
export const sourceTitle = (id: string, language: Language) => problems.get(id)?.title[language] ?? id;
export function suggestedMethod(text: string) {
  return methodMentions(text)[0]?.term ?? '';
}
type Props = {
  problem: OpenProblem;
  stepId: string;
  language: Language;
  call: ProofCall;
  term: string;
  onTerm: (term: string) => void;
  choose: (recipient: Contact) => void;
};
export function CrossPeers({ problem, stepId, language, call, term, onTerm, choose }: Props) {
  const tx = (zh: string, en: string) => (language === 'zh' ? zh : en);
  const [draft, setDraft] = useState(term);
  const [retry, setRetry] = useState(0);
  const [result, setResult] = useState<GapPeer[] | null>();
  useEffect(() => {
    let active = true;
    setResult(undefined);
    const related = openProblems
      .filter(item => item.field === problem.field && item.id !== problem.id)
      .map(item => item.id);
    const catalog = term ? [...problems.keys()] : related;
    if (!catalog.length) {
      setResult([]);
      return;
    }
    call<GapPeer[]>('/api/community/research/peers', {
      problemId: problem.id,
      stepId,
      expertise: term,
      problems: catalog,
      related,
    })
      .then(people => {
        if (active) setResult(people);
      })
      .catch(() => {
        if (active) setResult(null);
      });
    return () => {
      active = false;
    };
  }, [call, stepId, problem, term, retry]);
  const query = draft.trim();
  const search = (value: string) => {
    setDraft(value);
    if (value === term) setRetry(count => count + 1);
    else onTerm(value);
  };
  const labels: Record<GapPeer['kind'], string> = {
    lemma: tx('候选引理', 'Lemma'),
    review: tx('公开评议', 'Review'),
    approach: tx('证明路线', 'Approach'),
    step: tx('公开推导', 'Derivation'),
    counterexample: tx('候选反例', 'Counterexample'),
    gap: tx('缺口', 'Gap'),
    reference: tx('文献', 'Reference'),
  };
  return (
    <section class="cross-peers" aria-label={tx('跨题查找', 'Other problems')}>
      <form
        onSubmit={event => {
          event.preventDefault();
          search(query);
        }}
      >
        <input
          type="search"
          class="finder-search"
          aria-label={tx('数学方法或关键词', 'Method or keyword')}
          placeholder={tx('输入方法，如能量积分、尺度变换', 'Method, e.g. energy integral')}
          value={draft}
          onInput={event => setDraft(event.currentTarget.value)}
          maxLength={100}
        />
        <button type="submit" class="button primary" disabled={!!query && query.length < 2}>
          <Icon name="search" />
          {tx('查找', 'Search')}
        </button>
      </form>
      <div class="cross-scope">
        <span>
          {term
            ? tx('在其他问题的公开贡献中查找「' + term + '」', 'Public contributions matching “' + term + '”')
            : tx('同领域 · ' + fields[problem.field].zh, 'Same field · ' + fields[problem.field].en)}
        </span>
        {term && (
          <button type="button" class="community-link" onClick={() => search('')}>
            {tx('改看同领域', 'Same field')}
          </button>
        )}
      </div>
      <div role="status">
        {result === undefined ? (
          tx('正在查找公开贡献…', 'Searching public work…')
        ) : result === null ? (
          <>
            <span>{tx('暂时无法查找。', 'Could not load matches. ')}</span>
            <button class="community-link" type="button" onClick={() => search(term)}>
              {tx('重试', 'Retry')}
            </button>
          </>
        ) : !result.length ? (
          tx(
            '暂无匹配的公开记录。试试另一种方法，或输入更具体的引理名称。',
            'No matches yet. Try another method or the name of a lemma.',
          )
        ) : null}
      </div>
      {result && (
        <ul class="finder-people cross-results">
          {result.map(peer => {
            const cross = { problemId: peer.problemId, review: peer.kind === 'review' };
            const href = sourceLink({ ...cross, stepId: peer.stepId }, peer.id);
            return (
              <li key={peer.id}>
                <div class="finder-person">
                  <a class="cross-author" href={researcherLink(peer.id)} target="_blank" rel="noopener noreferrer">
                    <strong>
                      <bdi>{peer.name}</bdi>
                    </strong>
                    <Icon name="arrow-up-right" />
                  </a>
                  <button
                    type="button"
                    class="community-link finder-write"
                    aria-label={tx('写邀请给 ', 'Invite ') + peer.name}
                    onClick={() => choose({ id: peer.stepId, author: { id: peer.id, name: peer.name }, cross })}
                  >
                    {tx('写邀请', 'Write invitation')}
                    <Icon name="arrow-right" />
                  </button>
                </div>
                <div class="cross-reference">
                  <span>{labels[peer.kind]}</span>
                  <a target="_blank" rel="noopener noreferrer" href={href}>
                    {sourceTitle(peer.problemId, language)}
                    <Icon name="arrow-up-right" />
                  </a>
                </div>
                <div class="cross-excerpt">
                  <Rich text={peer.excerpt} />
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
