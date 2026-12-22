import { useState } from 'preact/hooks';
import { researchMethods, type GapPeer, type GapPeerEvidence, type ResearchQuestion } from '../communityTypes';
import { researcherLink } from './ResearchProfile';
import { CollaborationPath } from './CollaborationPath';
import { fields, openProblems } from './openProblems';
import { reviewLink } from './proofReviews';
import { Icon } from './ui/Icon';
import { Rich } from './richText';

export type FindPeers = (query: Record<string, unknown>) => Promise<GapPeer[]>;

export function findPeersOnEnter(event: KeyboardEvent & { currentTarget: HTMLInputElement }) {
  if (event.key !== 'Enter' || event.isComposing) return;
  event.preventDefault();
  event.currentTarget.form?.querySelector<HTMLButtonElement>('.gap-peer-find[aria-expanded="false"]')?.click();
}

type Props = {
  question: ResearchQuestion;
  number: number;
  language: 'zh' | 'en';
  intent: 'collaborate' | 'review';
  expertise: string;
  findPeers: FindPeers;
  selected?: string;
  choose: (person: GapPeer) => void;
  disabled: boolean;
};

const problems = new Map(openProblems.map(problem => [problem.id, problem]));

export function peerScope(question: ResearchQuestion, expertise: string) {
  const source =
    openProblems.find(problem => Object.values(problem.title).includes(question.title)) ??
    openProblems.find(problem => question.reference && problem.source.url === question.reference);
  const query = expertise.normalize('NFKC').toLowerCase();
  const related = openProblems.filter(problem => {
    if (!query) return source && problem.field === source.field;
    const field = fields[problem.field];
    return query.split(/[,、;·|/。:()]+/u).some(phrase => [field.zh, field.en.toLowerCase()].includes(phrase.trim()));
  });
  return { source: source?.id, related: related.map(problem => problem.id), problems: [...problems.keys()] };
}

export function PeerEvidence({ item, id, language }: { item: GapPeerEvidence; id: string; language: 'zh' | 'en' }) {
  const tx = (zh: string, en: string) => (language === 'zh' ? zh : en);
  const types: Record<GapPeer['kind'], string> = {
    lemma: tx('候选引理', 'Lemma'),
    review: tx('复核意见', 'Review'),
    approach: tx('证明路线', 'Approach'),
    step: tx('推导', 'Derivation'),
    counterexample: tx('候选反例', 'Counterexample'),
    gap: tx('缺口', 'Gap'),
    reference: tx('参考文献', 'Reference'),
  };

  const problem = problems.get(item.problemId);
  if (!problem) return null;
  const source = reviewLink(
    '#research-open-' + problem.id,
    'all',
    item.stepId,
    item.kind === 'review' ? id : undefined,
  );
  return (
    <div class="gap-peer-evidence" key={problem.id + ':' + item.stepId}>
      <div class="gap-peer-text">
        <Rich text={item.excerpt} />
      </div>
      <a class="gap-peer-source" href={source} target="_blank" rel="noopener noreferrer">
        {problem.title[language]} · {types[item.kind]} <Icon name="arrow-up-right" />
      </a>
    </div>
  );
}

export function GapPeerPicker({
  question,
  number,
  language,
  intent,
  expertise,
  findPeers,
  selected,
  choose,
  disabled,
}: Props) {
  const tx = (zh: string, en: string) => (language === 'zh' ? zh : en);
  const query = expertise.trim();
  const key = [question.id, number, question.board?.generation, question.paper?.generation, intent, query].join(':');
  const [result, setResult] = useState<{ key: string; people?: GapPeer[] | null }>();
  const active = result?.key === key ? result : undefined;
  const searching = !!active && active.people === undefined;
  const review = intent === 'review';
  const lemma = question.board?.lemmas[number - 1];
  const author = lemma?.versions.at(-1)?.author ?? lemma?.assignee ?? lemma?.proposer;
  const search = async () => {
    if (searching || disabled) return;
    if (active?.people) {
      setResult(undefined);
      return;
    }
    const request = { key };
    setResult(request);
    const finish = (people: GapPeer[] | null) =>
      setResult(current => (current === request ? { key, people } : current));
    try {
      finish(
        await findPeers({ questionId: question.id, number, intent, expertise: query, ...peerScope(question, query) }),
      );
    } catch {
      finish(null);
    }
  };
  const select = (person: GapPeer, form: HTMLFormElement | null) => {
    choose(person);
    setResult(undefined);
    form?.querySelector<HTMLInputElement>('input[name="recipient"], input[name="external-handle"]')?.focus();
  };
  const evidence = (item: GapPeerEvidence, id: string) => (
    <PeerEvidence key={item.problemId + ':' + item.stepId} {...{ item, id, language }} />
  );
  return (
    <div class="gap-peer-picker">
      <div class="gap-peer-picker-bar">
        <div class="gap-peer-mode">
          <Icon name={review ? 'shield-check' : 'network'} />
        </div>
        <div>
          <strong>{review ? tx('独立复核', 'Independent review') : tx('共同推导', 'Joint derivation')}</strong>
          <span>
            {review
              ? tx('优先推荐有相关公开评议的组外同行', 'Prioritize external peers with relevant public reviews')
              : tx('优先推荐写过相关推导的同行', 'Prioritize peers with related public derivations')}
          </span>
        </div>
        <button
          type="button"
          class="community-link gap-peer-find"
          disabled={disabled || searching}
          aria-expanded={!!active}
          onClick={() => void search()}
        >
          <Icon name={active?.people ? 'chevron-up' : 'search'} />
          {searching
            ? tx('查找中…', 'Searching…')
            : active?.people
              ? tx('收起', 'Hide')
              : active
                ? tx('重试', 'Retry')
                : tx('查找同行', 'Find peers')}
        </button>
      </div>
      <div aria-live="polite" aria-busy={searching}>
        {active &&
          !searching &&
          (!active.people ? (
            <p>{tx('查找失败，请重试或直接填写公开名称。', 'Search failed. Retry or enter a handle.')}</p>
          ) : !active.people.length ? (
            <p>
              {tx(
                '未找到可邀请的同行。试试其他方法名，或直接填写公开名称。',
                'No eligible matches. Try other methods or enter a handle.',
              )}
            </p>
          ) : (
            <ul class="gap-peer-list">
              {active.people.map(person => {
                const problem = problems.get(person.problemId);
                if (!problem) return null;
                const reason = {
                  problem: tx('参与过同一问题', 'Same problem'),
                  field: tx('同一领域', 'Same field'),
                  expertise: tx('所需专长', 'Requested method'),
                  gap: tx('未解决的疑问', 'Open objection'),
                  lemma: tx('引理相关', 'Related to this lemma'),
                }[person.reason];
                const tags = person.methods?.map(
                  id => researchMethods.find(method => method.id === id)?.[language],
                ) ?? [person.reason === 'field' ? fields[problem.field][language] : person.term];
                const picked = selected === person.id;
                return (
                  <li key={person.id}>
                    <div class="gap-peer-meta">
                      <a href={researcherLink(person.id)} target="_blank" rel="noopener noreferrer">
                        <bdi>@{person.name}</bdi>
                        <Icon name="arrow-up-right" />
                      </a>
                      <div class="gap-peer-reason">
                        <span>{reason}</span>
                        {tags.slice(0, 3).map(tag => tag && <strong key={tag}>{tag}</strong>)}
                      </div>
                    </div>
                    <button
                      type="button"
                      class="community-link gap-peer-pick"
                      disabled={disabled || picked}
                      aria-label={(picked ? tx('已选', 'Selected') : tx('选择', 'Choose')) + ' @' + person.name}
                      onClick={event => select(person, event.currentTarget.form)}
                    >
                      <Icon name={picked ? 'check' : 'user-round'} />
                      {picked ? tx('已选', 'Selected') : tx('选择', 'Choose')}
                    </button>
                    {evidence(person, person.id)}
                    {!!person.additional?.length && (
                      <details>
                        <summary>
                          {tx(
                            '另有 ' + person.additional.length + ' 条公开贡献',
                            'More public work (' + person.additional.length + ')',
                          )}
                        </summary>
                        {person.additional.map(item => evidence(item, person.id))}
                      </details>
                    )}
                    {author && (
                      <CollaborationPath
                        first={author}
                        second={person}
                        {...{ language, question, number }}
                        focus={person.methods}
                        disabled={picked || disabled}
                        choose={(method, form) => select({ ...person, term: method }, form)}
                      />
                    )}
                  </li>
                );
              })}
            </ul>
          ))}
      </div>
    </div>
  );
}
