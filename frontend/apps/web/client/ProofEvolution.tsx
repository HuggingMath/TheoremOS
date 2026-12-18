import { useEffect, useRef } from 'preact/hooks';
import type { ComponentChildren } from 'preact';
import type { LemmaRoute, TeamLemma } from '../communityTypes';
import { proofLineage } from './proofLineage';
import { ProofClarifications, type CitationReview } from './ProofClarifications';
import { RichProse } from './richText';
import { Icon } from './ui/Icon';

type Props = {
  lemma: TeamLemma;
  language: 'zh' | 'en';
  selected: string;
  choose: (key?: string, focus?: number) => void;
  route?: number;
  setRoute: (number?: number) => void;
  locked: boolean;
  resume: (source: number) => void;
  citationReview: CitationReview;
  compare: (source: LemmaRoute, revision: LemmaRoute) => ComponentChildren;
};

export function ProofEvolution({
  lemma,
  language,
  selected,
  choose,
  route,
  setRoute,
  locked,
  resume,
  compare,
  citationReview,
}: Props) {
  const tx = (zh: string, en: string) => (language === 'zh' ? zh : en);
  const stages = proofLineage(lemma);
  const stage = stages.find(item => item.key === selected);
  const rail = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const strip = rail.current;
    const button = strip?.querySelector<HTMLElement>('[aria-current=step]');
    if (strip && button) strip.scrollLeft = button.offsetLeft - (strip.clientWidth - button.offsetWidth) / 2;
  }, [selected]);
  const versionName = (key: string) => (key === 'draft' ? tx('进行中', 'Ongoing') : key);
  if (!stage)
    return (
      <div class="der-notice" role="status">
        {tx('这一阶段已更新或不存在。', 'This stage has changed or is unavailable.')}{' '}
        <button type="button" class="community-link" onClick={() => choose(stages.at(-1)!.key)}>
          {tx('查看最新进展', 'Go to latest')}
        </button>
      </div>
    );
  const { proof, draft, base, branches, authors, review, blocks } = stage;
  const focused = branches.find(item => item.route.number === route);
  const origin = focused?.route.continuation;
  const source = origin && lemma.routes?.[origin.route - 1];
  const successors = focused
    ? (lemma.routes ?? []).filter(item => item.continuation?.route === focused.route.number)
    : [];
  const canContinue =
    proof &&
    focused &&
    !focused.included &&
    !focused.pending &&
    lemma.versions.length < 20 &&
    (lemma.routes?.length ?? 0) < 40;
  const result = proof ? stage.key : draft ? tx('合稿', 'Draft') : tx('探索中', 'Open');
  const from = base ? 'v' + base : tx('命题', 'Claim');
  const direct = !!proof && !branches.some(item => item.included);
  const rows = branches.length + Number(direct);
  const status = !proof
    ? tx('尚未提交', 'Not submitted')
    : review?.superseded
      ? tx('需重审', 'Recheck needed')
      : review?.verdict === 'confirmed'
        ? tx('已复核', 'Reviewed')
        : review?.verdict === 'changes'
          ? tx('需修改', 'Changes requested')
          : tx('待复核', 'Awaiting review');
  const select = (number?: number) => setRoute(route === number ? undefined : number);
  const branchLabel = (used: boolean) =>
    proof
      ? used
        ? tx('已并入', 'Merged')
        : tx('未采用', 'Not used')
      : used
        ? tx('已入稿', 'In draft')
        : tx('探索中', 'Open');
  const credit = authors.map(person => person.name).join(' · ');
  return (
    <section class="proof-evolution" aria-label={tx('证明演化图', 'Proof evolution')}>
      <div class="evo-board">
        <div class="evo-heading">
          <strong>
            <Icon name="git-branch" />
            {tx('证明演化图', 'Proof evolution')}
          </strong>
          <span>
            {tx(lemma.versions.length + ' 版证明', 'Versions: ' + lemma.versions.length)} ·{' '}
            {tx((lemma.routes?.length ?? 0) + ' 条路线', 'Routes: ' + (lemma.routes?.length ?? 0))}
          </span>
        </div>
        <div class="evo-rail" ref={rail} role="group" aria-label={tx('选择证明版本', 'Select proof version')}>
          {stages.map(item => (
            <button
              type="button"
              key={item.key}
              aria-current={item === stage ? 'step' : undefined}
              data-draft={!item.proof || undefined}
              onClick={() => {
                setRoute(undefined);
                choose(item.key);
              }}
            >
              {versionName(item.key)}
            </button>
          ))}
        </div>
        {rows > 0 ? (
          <div class="evo-scroll" key={selected}>
            <div class="evo-tree">
              <button
                type="button"
                class="evo-point"
                aria-label={base ? tx('查看上一版 ', 'Previous version ') + from : from}
                disabled={!base}
                onClick={() => {
                  setRoute(undefined);
                  choose(from);
                }}
              >
                {from}
              </button>
              <div class="evo-forks">
                {Array.from({ length: rows }, (_, index) => {
                  const branch = branches[index];
                  const active = !!branch && branch === focused;
                  const connected = !branch || branch.included;
                  const slot = 50 * (rows - 2 * index);
                  return (
                    <div
                      key={branch?.route.number ?? 0}
                      class="evo-fork"
                      data-used={connected || undefined}
                      data-focus={active || undefined}
                    >
                      <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
                        <path d={'M0 ' + slot + ' C46 ' + slot + ' 54 50 100 50'} />
                      </svg>
                      {branch ? (
                        <button
                          type="button"
                          class="evo-route"
                          aria-pressed={active}
                          onClick={() => select(branch.route.number)}
                        >
                          <span class="evo-name">
                            <b>R{branch.route.number}</b>
                            {branch.route.continuation && <Icon name="git-branch" />}
                            <bdi>{branch.route.author.name}</bdi>
                            <span>{branchLabel(connected)}</span>
                          </span>
                          <strong title={branch.route.title}>{branch.route.title}</strong>
                        </button>
                      ) : (
                        <div class="evo-direct">
                          {proof?.correction
                            ? tx('修订第 ' + proof.correction.step + ' 段', 'Corrected §' + proof.correction.step)
                            : tx('直接提交', 'Direct submission')}{' '}
                          · <bdi>{proof?.correction?.editor.name ?? proof?.author.name}</bdi>
                        </div>
                      )}
                      <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
                        {connected ? (
                          <path
                            d={'M0 50 C46 50 54 ' + slot + ' 100 ' + slot}
                            stroke-dasharray={proof ? undefined : '5 4'}
                          />
                        ) : (
                          <path d="M0 50 H36" stroke-dasharray="3 4" />
                        )}
                      </svg>
                    </div>
                  );
                })}
              </div>
              <button
                type="button"
                class="evo-point evo-result"
                aria-pressed={!focused}
                onClick={() => setRoute(undefined)}
              >
                {result}
              </button>
            </div>
          </div>
        ) : (
          <p class="evo-empty">{tx('从第一条推导路线开始记录。', 'The first route will appear here.')}</p>
        )}
        <div class="evo-caption">
          <span>
            {from} → {result}
          </span>
          <span>{status}</span>
        </div>
      </div>
      <div class="evo-inspect" tabIndex={-1} key={selected + ':' + (focused?.route.number ?? 0)}>
        {focused ? (
          <>
            <div class="evo-byline">
              <strong>
                R{focused.route.number} · <bdi>{focused.route.author.name}</bdi>
              </strong>
              <button type="button" class="community-link" onClick={() => setRoute(undefined)}>
                {tx('返回', 'Back to ')}
                {result}
                <Icon name="arrow-right" />
              </button>
            </div>
            <h4>{focused.route.title}</h4>
            {origin && source && (
              <div class="route-origin">
                <div class="origin-track">
                  <button
                    type="button"
                    class="community-link"
                    onClick={() => choose('v' + (source.base + 1), source.number)}
                  >
                    <Icon name="git-branch" />v{source.base + 1} · R{source.number} · <bdi>{source.author.name}</bdi>
                  </button>
                  <Icon name="arrow-right" />
                  <span>
                    R{focused.route.number} · <bdi>{focused.route.author.name}</bdi>
                  </span>
                </div>
                <div>{origin.summary}</div>
              </div>
            )}
            {source && origin && compare(source, focused.route)}
            {!!focused.pending && (
              <div class="evo-warning">
                {tx(focused.pending + ' 条质疑尚未解决', focused.pending + ' open questions')}
              </div>
            )}
            {focused.passages.length > 0 ? (
              <>
                {focused.passages.map(({ block, position, original }) => (
                  <div class="evo-passage" key={position}>
                    <strong>
                      R{block.route} §{block.step} → {result} §{position}
                    </strong>
                    {!!block.editors?.length && (
                      <span>
                        {tx('修订：', 'Edited by ')}
                        {block.editors.map(person => person.name).join(' · ')}
                      </span>
                    )}
                    <RichProse text={block.body} />
                    <ProofClarifications
                      {...{ lemma, language, block }}
                      review={draft ? citationReview : undefined}
                      busy={locked}
                    />
                    {original && original !== block.body && (
                      <details>
                        <summary>{tx('对照修订前原文', 'Compare original')}</summary>
                        <RichProse text={original} />
                      </details>
                    )}
                  </div>
                ))}
                <details>
                  <summary>{tx('阅读完整路线', 'Read complete route')}</summary>
                  <RichProse text={focused.route.body} />
                </details>
              </>
            ) : (
              <>
                <p class="team-muted">
                  {focused.included
                    ? tx('本版记录了路线来源，未逐段标注。', 'This version cites the route without a passage map.')
                    : branchLabel(false)}
                </p>
                {!source && <RichProse text={focused.route.body} />}
              </>
            )}
            {(canContinue || successors.length > 0) && (
              <div class="evo-next">
                {successors.map(child => (
                  <button
                    type="button"
                    class="community-link"
                    key={child.number}
                    onClick={() =>
                      choose(child.base === lemma.versions.length ? 'draft' : 'v' + (child.base + 1), child.number)
                    }
                  >
                    <Icon name="git-branch" />
                    {tx('查看接续', 'Follow')} R{child.number} · <bdi>{child.author.name}</bdi>
                    <Icon name="arrow-right" />
                  </button>
                ))}
                {canContinue && (
                  <button
                    class="button primary"
                    type="button"
                    disabled={locked}
                    onClick={() => resume(focused.route.number)}
                  >
                    <Icon name="git-branch" />
                    {tx('接续这条路线', 'Continue this route')}
                  </button>
                )}
              </div>
            )}
          </>
        ) : (
          <>
            <div class="evo-byline">
              <strong>
                {proof
                  ? tx('证明 ', 'Proof ') + stage.key
                  : draft
                    ? tx('组内合稿', 'Group draft')
                    : tx('引理陈述', 'Lemma statement')}
              </strong>
              <span>
                {proof
                  ? tx('署名：', 'Authors: ') + credit
                  : draft
                    ? tx('最近保存：', 'Last saved by ') + draft.editor.name
                    : ''}
              </span>
            </div>
            {proof?.correction && (
              <p class="team-muted">
                {tx('外审修订', 'Review correction')} · §{proof.correction.step} ·{' '}
                <bdi>{proof.correction.editor.name}</bdi>
              </p>
            )}
            {blocks.length ? (
              blocks.map((block, index) => (
                <div key={index} class="evo-passage">
                  <button type="button" class="community-link" onClick={() => select(block.route)}>
                    §{index + 1} ← R{block.route} §{block.step} ·{' '}
                    <bdi>{lemma.routes?.[block.route - 1]?.author.name}</bdi>
                    <Icon name="arrow-up-right" />
                  </button>
                  <RichProse text={block.body} />
                  <ProofClarifications
                    {...{ lemma, language, block }}
                    review={draft ? citationReview : undefined}
                    busy={locked}
                  />
                </div>
              ))
            ) : (
              <RichProse text={proof?.body ?? lemma.statement} />
            )}
            {review && (
              <details class="evo-review">
                <summary>
                  {status} · <bdi>{review.author.name}</bdi>
                </summary>
                <RichProse text={review.body} />
              </details>
            )}
          </>
        )}
        {!proof && (
          <button class="community-link evo-return" type="button" onClick={() => choose()}>
            {tx('回到画布继续推导', 'Continue on the canvas')}
            <Icon name="arrow-right" />
          </button>
        )}
      </div>
    </section>
  );
}
