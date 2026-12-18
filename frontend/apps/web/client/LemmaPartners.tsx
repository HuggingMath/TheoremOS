import { useMemo, useRef, useState } from 'preact/hooks';
import {
  researchMethods,
  type GapPeer,
  type ResearchQuestion,
  type StudyGroup,
  type TeamLemma,
} from '../communityTypes';
import { lemmaPartners, partnerTopics } from './partnerEvidence';
import { PeerEvidence, peerScope, type FindPeers } from './GapPeerPicker';
import { researcherLink } from './ResearchProfile';
import { Icon } from './ui/Icon';

type Props = {
  group: StudyGroup;
  question: ResearchQuestion;
  lemma: TeamLemma;
  language: 'zh' | 'en';
  disabled: boolean;
  findPeers: FindPeers;
  assign?: (id: string) => void;
  invite?: (person: GapPeer, expertise: string) => void;
};

export function LemmaPartners(props: Props) {
  const [open, setOpen] = useState(false);
  const label = props.language === 'zh' ? '寻找合作者' : 'Find collaborators';
  return (
    <div class="lemma-partners">
      <button
        type="button"
        aria-expanded={open}
        disabled={props.disabled}
        class="partner-toggle community-link"
        onClick={() => {
          setOpen(!open);
          if (!open)
            requestAnimationFrame(() => document.querySelector('.partner-toggle')?.scrollIntoView({ block: 'start' }));
        }}
      >
        <Icon name="users" />
        {label}
        <Icon name={open ? 'chevron-up' : 'chevron-down'} />
      </button>
      {open && <PartnerMap {...props} />}
    </div>
  );
}

function PartnerMap({ group, question, lemma, language, disabled, findPeers, assign, invite }: Props) {
  const tx = (zh: string, en: string) => (language === 'zh' ? zh : en);
  const members = useMemo(() => lemmaPartners(group, question, lemma), [group, question, lemma]);
  const topics = useMemo(() => partnerTopics(group, question, lemma), [group, question, lemma]);
  const [external, setExternal] = useState(false);
  const [query, setQuery] = useState('');
  const [result, setResult] = useState<{ term: string; people?: GapPeer[] | null }>();
  const [chosen, setChosen] = useState('');
  const [page, setPage] = useState(0);
  const serial = useRef(0);
  const search = async (value: string) => {
    if (!invite || disabled) return;
    const term = value.trim();
    const request = ++serial.current;
    setQuery(value);
    setResult({ term });
    setChosen('');
    setPage(0);
    try {
      const people = await findPeers({
        questionId: question.id,
        number: lemma.number,
        intent: 'collaborate',
        expertise: term,
        ...peerScope(question, term),
      });
      if (request === serial.current) setResult({ term, people });
    } catch {
      if (request === serial.current) setResult({ term, people: null });
    }
  };
  const outside = external && !!invite;
  const active = outside && result?.term === query.trim() ? result : undefined;
  const people = active?.people?.filter(
    person =>
      !group.invitations?.some(entry => entry.id === person.id) &&
      !group.members.some(member => member.id === person.id),
  );
  const labels = { proof: tx('证明', 'Proof'), review: tx('复核', 'Review'), route: tx('推导', 'Route') };
  const methodName = (id: string) => researchMethods.find(method => method.id === id)?.[language];
  const nodes = outside
    ? (people ?? []).map(person => ({
        person,
        reason: person.methods?.map(methodName).join(' · ') || person.term || tx('相关公开贡献', 'Related public work'),
      }))
    : members.map(({ person, entries }) => {
        const primary = entries[0]!;
        return {
          person,
          reason: labels[primary.kind] + ' · L' + primary.lemma.number + (primary.route ? ' / R' + primary.route : ''),
        };
      });
  const start = Math.min(page, Math.max(0, Math.ceil(nodes.length / 3) - 1)) * 3;
  const visible = nodes.slice(start, start + 3);
  const selected = visible.find(node => node.person.id === chosen)?.person ?? visible[0]?.person;
  const local = !outside && members.find(item => item.person.id === selected?.id);
  const peer = people?.find(item => item.id === selected?.id);
  const base = '#research-' + group.id + '-' + question.id;
  const title = tx('协作线索', 'Collaboration evidence');
  const busy = !!active && active.people === undefined;
  return (
    <section class="partner-map" aria-label={title}>
      <div class="partner-bar">
        <strong>
          {title} · L{lemma.number}
        </strong>
        {invite && (
          <div role="group" aria-label={tx('候选范围', 'Candidate pool')}>
            <button
              type="button"
              disabled={disabled}
              aria-pressed={!outside}
              onClick={() => {
                setExternal(false);
                setPage(0);
                setChosen('');
              }}
            >
              {tx('组内成员', 'Group')}
            </button>
            <button
              type="button"
              disabled={disabled}
              aria-pressed={outside}
              onClick={() => {
                setExternal(true);
                setPage(0);
                setChosen('');
                if (!result) void search(query);
              }}
            >
              {tx('组外同行', 'Public peers')}
            </button>
          </div>
        )}
      </div>
      {outside && (
        <form
          class="partner-search"
          onSubmit={event => {
            event.preventDefault();
            void search(query);
          }}
        >
          <div>
            <input
              name="partner-method"
              aria-label={tx('所需方法', 'Method sought')}
              maxLength={100}
              value={query}
              disabled={disabled}
              placeholder={tx('按引理匹配，或输入方法名', 'Match the lemma or enter a method')}
              onInput={event => setQuery(event.currentTarget.value)}
            />
            <button type="submit" class="community-link" disabled={busy || disabled}>
              <Icon name="search" />
              {tx('查找', 'Search')}
            </button>
          </div>
          {!!topics.length && (
            <div class="partner-terms">
              <button type="button" disabled={disabled} aria-pressed={!query.trim()} onClick={() => void search('')}>
                {tx('按引理', 'By lemma')}
              </button>
              {topics.map(method => (
                <button
                  type="button"
                  disabled={disabled}
                  key={method.id}
                  aria-pressed={query === method[language]}
                  onClick={() => void search(method[language])}
                >
                  {method[language]}
                </button>
              ))}
            </div>
          )}
        </form>
      )}
      <div aria-live="polite" aria-busy={busy}>
        {selected ? (
          <>
            <div class="partner-sky">
              <div class="partner-plot" style={{ height: Math.max(134, visible.length * 76) }}>
                <svg viewBox="0 0 1000 100" preserveAspectRatio="none" aria-hidden="true">
                  {visible.map(({ person }, index) => (
                    <path
                      key={person.id}
                      d={
                        'M300 50 C485 50 435 ' +
                        ((index + 0.5) * 100) / visible.length +
                        ' 588 ' +
                        ((index + 0.5) * 100) / visible.length
                      }
                      fill="none"
                      stroke={person.id === selected.id ? '#ffce8f' : '#70abae'}
                      stroke-width={person.id === selected.id ? 2.5 : 1.4}
                      stroke-dasharray={outside ? '5 4' : undefined}
                      vector-effect="non-scaling-stroke"
                    />
                  ))}
                </svg>
                <div class="partner-root">
                  <small>L{lemma.number}</small>
                  <bdi title={lemma.title}>{lemma.title}</bdi>
                </div>
                <div class="partner-nodes">
                  {visible.map(({ person, reason }) => (
                    <button
                      type="button"
                      key={person.id}
                      aria-pressed={selected.id === person.id}
                      disabled={disabled}
                      onClick={() => setChosen(person.id)}
                    >
                      <bdi title={person.name}>{person.name}</bdi>
                      <small title={reason}>{reason}</small>
                    </button>
                  ))}
                </div>
              </div>
              {nodes.length > 3 && (
                <div class="partner-pages">
                  <button type="button" disabled={!start} onClick={() => setPage(start / 3 - 1)}>
                    {tx('上一组', 'Previous')}
                  </button>
                  <span>
                    {start + 1}–{start + visible.length} / {nodes.length}
                  </span>
                  <button type="button" disabled={start + 3 >= nodes.length} onClick={() => setPage(start / 3 + 1)}>
                    {tx('下一组', 'Next')}
                  </button>
                </div>
              )}
            </div>
            <div class="partner-evidence" key={selected.id}>
              <div class="partner-line">
                <a class="partner-profile" href={researcherLink(selected.id)} target="_blank" rel="noopener noreferrer">
                  <bdi>@{selected.name}</bdi> <Icon name="arrow-up-right" />
                </a>
                {local && local.network && (
                  <a href={local.network}>
                    {tx('与你协作过的引理', 'Shared lemmas')} · {local.together}
                  </a>
                )}
                {peer && <span>{tx('公开贡献', 'Public work')}</span>}
              </div>
              {local && (
                <>
                  <div class="partner-records">
                    {local.entries.map(entry => (
                      <a
                        key={entry.kind + ':' + entry.lemma.number + ':' + entry.route}
                        href={base + (entry.route ? '@routes-' : '@lemma-') + entry.lemma.number}
                      >
                        <span>
                          {entry.premise ? tx('前提 · ', 'Premise · ') : ''}
                          {labels[entry.kind]}
                        </span>
                        <bdi>
                          L{entry.lemma.number}
                          {entry.route ? ' / R' + entry.route : ''} · {entry.lemma.title}
                        </bdi>
                        {entry.method && <small>{methodName(entry.method)}</small>}
                        <Icon name="arrow-up-right" />
                      </a>
                    ))}
                  </div>
                  {assign && (
                    <button
                      class="button primary partner-assign"
                      disabled={disabled}
                      type="button"
                      onClick={() => assign(local.person.id)}
                    >
                      {tx('分配这条引理', 'Assign this lemma')} <Icon name="arrow-right" />
                    </button>
                  )}
                </>
              )}
              {peer && invite && (
                <>
                  <PeerEvidence item={peer} id={peer.id} language={language} />
                  {!!peer.additional?.length && (
                    <details>
                      <summary>
                        {tx('更多公开贡献', 'More public work')} · {peer.additional.length}
                      </summary>
                      {peer.additional.map(item => (
                        <PeerEvidence key={item.problemId + item.stepId} item={item} id={peer.id} language={language} />
                      ))}
                    </details>
                  )}
                  <button
                    class="button primary partner-invite"
                    type="button"
                    disabled={disabled}
                    onClick={() => invite(peer, active?.term || peer.term || '')}
                  >
                    <Icon name="send" />
                    {tx('起草协作邀请', 'Draft invitation')}
                  </button>
                </>
              )}
            </div>
          </>
        ) : (
          <p class="partner-empty">
            {!outside
              ? tx(
                  '组内其他成员还没有相关的证明、推导或复核记录。',
                  'No related proofs, routes or reviews from other members yet.',
                )
              : busy
                ? tx('正在查找相关公开贡献…', 'Looking up public contributions…')
                : active?.people === null
                  ? tx('查询失败，请重新查找。', 'Could not load records. Try again.')
                  : !active
                    ? tx('点击查找，按当前方法更新结果。', 'Search to update the results.')
                    : tx('暂无可邀请的匹配同行。试试其他方法名。', 'No eligible peers found. Try another method.')}
          </p>
        )}
      </div>
    </section>
  );
}
