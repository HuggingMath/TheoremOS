import { createContext, type ComponentChildren } from 'preact';
import { useContext, useMemo, useState } from 'preact/hooks';
import type { MethodId, MethodRecord, ResearchQuestion } from '../communityTypes';
import { pathIssues, pathProblems, pathSource, peerPaths, type PathPerson } from './peerPaths';
import { Icon } from './ui/Icon';
import { Rich } from './richText';

type Library = { records?: MethodRecord[] | null; load: () => void; busy: boolean };
const Methods = createContext<Library | undefined>(undefined);
export function PathLibrary({
  call,
  children,
}: {
  call: <Result>(path: string) => Promise<Result>;
  children: ComponentChildren;
}) {
  const [records, setRecords] = useState<MethodRecord[] | null>();
  const [busy, setBusy] = useState(false);
  const load = async () => {
    if (busy || records) return;
    setBusy(true);
    try {
      setRecords(await call<MethodRecord[]>('/api/community/research/methods'));
    } catch {
      setRecords(null);
    } finally {
      setBusy(false);
    }
  };
  return <Methods.Provider value={{ records, load, busy }}>{children}</Methods.Provider>;
}

type Props = {
  first: PathPerson;
  second: PathPerson;
  language: 'zh' | 'en';
  question?: ResearchQuestion;
  number?: number;
  route?: string;
  focus?: MethodId[];
  choose?: (method: string, form: HTMLFormElement | null) => void;
  disabled?: boolean;
};

export function CollaborationPath(props: Props) {
  const library = useContext(Methods);
  const [open, setOpen] = useState(false);
  const { first, second, language } = props;
  const tx = (zh: string, en: string) => (language === 'zh' ? zh : en);
  if (!library || first.id === second.id) return null;
  const { records, load, busy } = library;
  return (
    <section class="peer-path">
      <button
        class="path-toggle"
        type="button"
        aria-expanded={open}
        onClick={() => {
          if (!open) load();
          setOpen(!open);
        }}
      >
        <Icon name="route" />
        {tx('协作路径', 'Collaboration paths')}
        <span>
          <bdi>{first.name}</bdi> × <bdi>{second.name}</bdi>
        </span>
        <Icon name={open ? 'chevron-up' : 'chevron-down'} />
      </button>
      {open &&
        (records ? (
          <PathDiagram {...props} records={records} key={first.id + second.id} />
        ) : busy ? (
          <p role="status">{tx('正在读取公开记录…', 'Loading public records…')}</p>
        ) : (
          <div role="alert">
            {tx('未能读取公开记录。', 'Could not load public records.')}{' '}
            <button type="button" onClick={load}>
              {tx('重试', 'Retry')}
            </button>
          </div>
        ))}
    </section>
  );
}

function PathDiagram({
  records,
  first,
  second,
  language,
  question,
  number,
  route,
  focus,
  choose,
  disabled,
}: Props & { records: MethodRecord[] }) {
  const tx = (zh: string, en: string) => (language === 'zh' ? zh : en);
  const paths = useMemo(
    () => peerPaths(records, first.id, second.id, pathIssues(question, number), focus),
    [records, first.id, second.id, question, number, focus],
  );
  const [method, setMethod] = useState<MethodId>();
  const [expanded, setExpanded] = useState(false);
  const current = paths.find(item => item.method.id === method) ?? paths[0];
  if (!current)
    return (
      <p role="status">{tx('近期公开记录里还没有可对照的方法。', 'No methods to compare in recent public work.')}</p>
    );
  const { left, right, issue, gap, shared } = current;
  const sharedCount = paths.filter(item => item.shared).length;
  const visible = expanded ? paths : paths.slice(0, 4);
  const sources = [...new Set([left[0], right[0]])].filter((item): item is MethodRecord => !!item);
  const labels: Record<MethodRecord['kind'], string> = {
    review: tx('公开评议', 'Review'),
    check: tx('独立复核', 'Check'),
    joint: tx('合著', 'Joint work'),
    step: tx('推导', 'Derivation'),
    lemma: tx('候选引理', 'Proposed lemma'),
    approach: tx('证明路线', 'Approach'),
    counterexample: tx('候选反例', 'Counterexample'),
    gap: tx('论证缺口', 'Proof gap'),
    reference: tx('文献', 'Reference'),
  };
  return (
    <div class="path-body">
      <div class="path-figure">
        <div class="path-caption">
          {tx('近期公开记录', 'Recent public work')}{' '}
          <span>
            {tx('共同提及 ', 'Shared ')}
            {sharedCount} · {tx('单方提及 ', 'One side ')}
            {paths.length - sharedCount}
          </span>
        </div>
        <div class="path-names">
          {[first, second].map(person => (
            <a key={person.id} href={'#research-person-' + person.id} target="_blank" rel="noopener noreferrer">
              <i />
              <bdi>{person.name}</bdi>
            </a>
          ))}
        </div>
        <div role="group" class="path-rows" aria-label={tx('按方法对照公开记录', 'Compare public records by method')}>
          {visible.map(item => {
            const connects = item.shared
              ? tx('双方均提及', 'Both researchers')
              : (item.left.length ? first : second).name;
            return (
              <button
                key={item.method.id}
                type="button"
                aria-pressed={item === current}
                aria-label={item.method[language] + ' · ' + connects}
                onClick={() => setMethod(item.method.id)}
              >
                <span class="path-wire" data-active={!!item.left.length} aria-hidden="true">
                  {!!item.left.length && <b>{item.left.length}</b>}
                </span>
                <strong>{item.method[language]}</strong>
                <span class="path-wire" data-active={!!item.right.length} aria-hidden="true">
                  {!!item.right.length && <b>{item.right.length}</b>}
                </span>
              </button>
            );
          })}
        </div>
        {paths.length > 4 && (
          <button
            type="button"
            class="path-more"
            onClick={() => {
              if (expanded && paths.indexOf(current) >= 4) setMethod(undefined);
              setExpanded(!expanded);
            }}
          >
            {expanded
              ? tx('收起方法', 'Show fewer')
              : tx('展示全部 ' + paths.length + ' 种方法', 'All ' + paths.length + ' methods')}
          </button>
        )}
      </div>
      <div class="path-detail" aria-live="polite">
        {(issue || gap) && (
          <div class="path-issue">
            {issue ? (
              <>
                <strong>
                  {tx('待核对 · 仅组内可见', 'Open question · Group only')} · L{issue.number}
                  {issue.thread ? ' / #' + issue.thread : ''}
                </strong>
                <div>
                  <Rich text={issue.text} />
                </div>
                {route && (
                  <a href={route + (issue.thread ? '@annotation-' + issue.thread : '@consensus-' + issue.number)}>
                    {tx('回到讨论', 'Open discussion')} <Icon name="arrow-up-right" />
                  </a>
                )}
              </>
            ) : (
              gap && (
                <>
                  <strong>{tx('同题待解缺口', 'Open gap on this problem')}</strong>
                  <div>
                    <Rich text={gap.excerpt} />
                  </div>
                  <a href={pathSource(gap)} rel="noopener noreferrer" target="_blank">
                    {pathProblems.get(gap.problemId)!.title[language]} <Icon name="arrow-up-right" />
                  </a>
                </>
              )
            )}
          </div>
        )}
        <div class="path-summary">
          {current.method[language]} ·{' '}
          {shared
            ? tx('共同提及', 'Both researchers')
            : tx('仅见于 ', 'Only in ') + (left.length ? first : second).name + tx(' 的记录', '’s work')}
        </div>
        {sources.map(item => (
          <article key={pathSource(item)}>
            <strong>
              <bdi>{item.authors.map(author => author.name).join(' × ')}</bdi> · {labels[item.kind]}
            </strong>
            <div>
              <Rich text={item.excerpt} />
            </div>
            <a href={pathSource(item)} rel="noopener noreferrer" target="_blank">
              {pathProblems.get(item.problemId)!.title[language]} <Icon name="arrow-up-right" />
            </a>
          </article>
        ))}
        {choose && !!right.length && (
          <button
            type="button"
            class="path-choose"
            disabled={disabled}
            onClick={event => choose(current.method[language], event.currentTarget.form)}
          >
            <Icon name="user-round" />
            {tx('选择 ', 'Select ')}
            <bdi>@{second.name}</bdi>
          </button>
        )}
      </div>
    </div>
  );
}
