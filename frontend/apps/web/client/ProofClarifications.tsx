import { useMemo, useState } from 'preact/hooks';
import {
  citationObjectionLimit,
  citationReviewer,
  currentRouteRound,
  openCitationObjection,
  routeClarification,
  routeSteps,
  type LemmaRoute,
  type ProofBlock,
  type RouteChallenge,
  type RouteRound,
  type TeamLemma,
} from '../communityTypes';
import { stagePassages, type Passage } from './derivationPlan';
import { proofChanges } from './proofDelta';
import { Rich, RichProse } from './richText';
import { Icon } from './ui/Icon';

type Anchor = Pick<RouteChallenge, 'step' | 'sourceStep' | 'comparison'>;
type Context = { lemma: TeamLemma; language: 'zh' | 'en' };

export function PassageContext({
  route,
  anchor,
  lemma,
  language,
}: {
  route: LemmaRoute;
  anchor?: Anchor;
  lemma: TeamLemma;
  language: 'zh' | 'en';
}) {
  if (anchor?.sourceStep && route.continuation) {
    const source = lemma.routes?.[route.continuation.route - 1];
    const original = source && routeSteps(source.body)[anchor.sourceStep - 1];
    if (!source || !original) return null;
    return (
      <details class="passage-context source-context">
        <summary>
          R{route.number} · {language === 'zh' ? '核对原路线' : 'Check original'} R{source.number} §{anchor.sourceStep}
        </summary>
        <bdi>{source.author.name}</bdi> · {source.title}
        <RichProse text={original} />
      </details>
    );
  }
  if (!anchor?.step) return null;
  const note = anchor.comparison && lemma.comparisons?.[anchor.comparison - 1];
  return (
    <details class="passage-context">
      <summary>
        R{route.number} §{anchor.step} · {language === 'zh' ? '核对原文' : 'Check source'}
        {note && (
          <span>
            {' '}
            · R{note.left} §{note.leftStep} ↔ R{note.right} §{note.rightStep}
          </span>
        )}
      </summary>
      <RichProse text={routeSteps(route.body)[anchor.step - 1] ?? ''} />
      {note && (
        <div class="passage-citation">
          <bdi>{note.author.name}</bdi> · {language === 'zh' ? '原标注' : 'Original note'}
          <RichProse text={note.body} />
        </div>
      )}
    </details>
  );
}

export function RouteTranscript({
  route,
  issue,
  lemma,
  language,
}: Context & { route: LemmaRoute; issue: RouteChallenge }) {
  const tx = (zh: string, en: string) => (language === 'zh' ? zh : en);
  const rounds = [issue, ...(issue.followUps ?? [])];
  const renderRound = (round: RouteRound, index: number) => (
    <div key={index} class="der-round">
      <div class="der-speaker">
        <bdi>{issue.author.name}</bdi>
        {index ? tx('追问', 'Follow-up') : tx('质疑', 'Question')}
        {rounds.length > 1 && <span>{tx('第 ' + (index + 1) + ' 轮', 'Round ' + (index + 1))}</span>}
      </div>
      <RichProse text={round.body} />
      {round.answer && (
        <>
          <div class="der-speaker">
            <bdi>{route.author.name}</bdi>
            {tx('回应', 'Reply')}
          </div>
          <RichProse text={round.answer.body} />
        </>
      )}
    </div>
  );
  const earlier = rounds.length - 1;
  return (
    <>
      <PassageContext route={route} anchor={issue} lemma={lemma} language={language} />
      {earlier > 0 && (
        <details class="der-earlier" key={earlier}>
          <summary>
            {tx(
              '查看前 ' + earlier + ' 轮问答',
              earlier === 1 ? 'View first exchange' : 'View earlier rounds · ' + earlier,
            )}
          </summary>
          {rounds.slice(0, earlier).map(renderRound)}
        </details>
      )}
      {renderRound(currentRouteRound(issue), earlier)}
    </>
  );
}

export function CiteClarification({
  lemma,
  language,
  route,
  number,
  locked,
  open,
}: Context & { route: LemmaRoute; number: number; locked: boolean; open: (source: Passage) => void }) {
  const tx = (zh: string, en: string) => (language === 'zh' ? zh : en);
  const [chosen, setChosen] = useState(0);
  const issue = route.challenges[number - 1]!;
  const steps = routeSteps(route.body);
  const step = issue.step ?? (steps.length === 1 ? 1 : chosen);
  const passage = { route: route.number, step, clarification: number };
  const staged = step ? stagePassages(lemma, [passage]) : undefined;
  const included =
    lemma.assembly?.base === route.base &&
    lemma.assembly.blocks.some(
      block => block.route === route.number && block.step === step && block.clarifications?.includes(number),
    );
  return (
    <div class="clarify-target">
      {!issue.step && steps.length > 1 && (
        <label>
          {tx('引用到', 'Cite in')} R{route.number}
          <select disabled={locked} value={chosen} onChange={event => setChosen(Number(event.currentTarget.value))}>
            <option value={0}>{tx('选择对应段落', 'Choose a passage')}</option>
            {steps.map((body, index) => (
              <option key={index} value={index + 1}>
                §{index + 1} · {body.length > 40 ? body.slice(0, 40) + '…' : body}
              </option>
            ))}
          </select>
        </label>
      )}
      <button type="button" class="community-link" disabled={locked || !staged} onClick={() => open(passage)}>
        <Icon name="git-branch" />
        {included ? tx('查看合稿引用', 'View in draft') : tx('在合稿中引用', 'Cite in draft')}
        {!!step && ' · R' + route.number + ' §' + step}
      </button>
      {!!step && !staged && (
        <span class="team-muted">{tx('合稿最多 32 段、8 条路线。', 'Limit: 32 passages, 8 routes.')}</span>
      )}
    </div>
  );
}

export type CitationReview = {
  viewer: string;
  member: (id: string) => boolean;
  object: (block: ProofBlock, number: number) => void;
  focus?: string;
  confirm: (block: ProofBlock, number: number) => void;
  edit: (passage: Passage) => void;
};

function CitationDelta({
  before,
  after,
  language,
  checked,
  disputed,
}: {
  before: string;
  after: string;
  language: 'zh' | 'en';
  checked: boolean;
  disputed: boolean;
}) {
  const tx = (zh: string, en: string) => (language === 'zh' ? zh : en);
  const changes = useMemo(() => proofChanges(before, after), [before, after]);
  return (
    <div class="citation-delta">
      <div class="revision-side">
        <div class="revision-meta">
          <span>
            {disputed
              ? tx('异议所指原文', 'Disputed text')
              : checked
                ? tx('上次核对时', 'Last checked')
                : tx('引用时', 'When cited')}
          </span>
          {!!(changes.oldMath || changes.newMath) && tx('公式有改动', 'Formula changed')}
        </div>
        <Rich text={before} marks={changes.removed} />
      </div>
      <div class="revision-side" data-part="revision">
        <div class="revision-meta">
          <span>{tx('本次修订', 'Current revision')}</span>
        </div>
        <Rich text={after} marks={changes.added} />
      </div>
      {changes.abbreviated && (
        <div class="team-muted">
          {tx('只标出部分改动，请核对全文。', 'Only some changes are marked. Check both passages.')}
        </div>
      )}
    </div>
  );
}

export function ProofClarifications({
  lemma,
  language,
  block,
  selected,
  remove,
  busy,
  review,
}: Context & {
  block: ProofBlock;
  selected?: number;
  remove?: (number: number) => void;
  busy?: boolean;
  review?: CitationReview;
}) {
  const tx = (zh: string, en: string) => (language === 'zh' ? zh : en);
  const route = lemma.routes?.[block.route - 1];
  if (!route || !block.clarifications?.length) return null;
  return (
    <div class="proof-clarifications">
      {block.clarifications.map(number => {
        const issue = routeClarification(route, block.step, number);
        if (!issue) return null;
        const original = issue.sourceStep && route.continuation;
        const check = block.citationChecks?.find(item => item.number === number);
        const objection = check && openCitationObjection(check, block.body);
        const history = check?.objections?.filter(item => item !== objection) ?? [];
        const revise = objection?.passage === block.body.trim();
        const changed = check && (check.basis !== block.body.trim() || !!objection);
        const reviewer = check && review && citationReviewer(block, check, review.member);
        const editor = block.revision?.author;
        const id = review ? 'draft-cite-' + block.route + '-' + block.step + '-' + number : undefined;
        const focused = !!id && review?.focus === id;
        return (
          <details
            class="proof-clarification"
            id={id}
            tabIndex={id ? -1 : undefined}
            data-recheck={changed || undefined}
            key={number}
            open={selected === number || focused || undefined}
          >
            <summary>
              <strong>
                {tx('释疑依据', 'Clarification')} #{number}
              </strong>
              <span>
                {original && tx('原稿 R', 'Original R') + original.route + ' §' + issue.sourceStep + ' → '}R
                {block.route} §{block.step}
              </span>
              {changed ? (
                <em>
                  {revise
                    ? tx('待修订', 'Revision needed')
                    : objection
                      ? tx('待复查', 'Recheck')
                      : tx('待核对', 'Check needed')}
                </em>
              ) : (
                check?.reviewer && <em>{tx('已核对', 'Checked')}</em>
              )}
            </summary>
            {changed && (
              <>
                <CitationDelta
                  before={objection && !revise ? objection.passage : check.basis}
                  after={block.body.trim()}
                  language={language}
                  checked={!!check.reviewer}
                  disputed={!!objection && !revise}
                />
                {objection ? (
                  <div class="citation-objection">
                    <div>
                      <bdi>{objection.author.name}</bdi> · {tx('引用异议', 'Citation objection')}
                    </div>
                    <RichProse text={objection.body} />
                  </div>
                ) : (
                  <strong class="citation-prompt">
                    {tx('原回应是否仍适用于这段推导？', 'Does the reply still support this passage?')}
                  </strong>
                )}
              </>
            )}
            {!!history.length && (
              <details class="citation-history">
                <summary>
                  {tx('异议记录', 'Objection history')} · {history.length}
                </summary>
                {history.map((item, index) => (
                  <div class="citation-objection" key={index}>
                    <div>
                      <bdi>{item.author.name}</bdi> · {tx('异议所指原文', 'Disputed text')}
                    </div>
                    <RichProse text={item.passage} />
                    <div>{tx('异议', 'Objection')}</div>
                    <RichProse text={item.body} />
                    {item.clearedBy && (
                      <div>
                        <bdi>{item.clearedBy.name}</bdi> · {tx('已复查修订', 'Revision verified')}
                      </div>
                    )}
                  </div>
                ))}
              </details>
            )}
            <RouteTranscript {...{ lemma, language, route, issue }} />
            <div class="clarification-credit">
              <span>
                <Icon name="circle-check" />
                <bdi>{issue.author.name}</bdi>
                {tx('已确认原回应', 'confirmed the original reply')}
              </span>
              {!changed && check?.reviewer && (
                <span>
                  <Icon name="check-check" />
                  <bdi>{check.reviewer.name}</bdi>
                  {tx('已核对本次引用', 'checked this citation')}
                </span>
              )}
              {remove && (
                <button disabled={busy} type="button" class="community-link" onClick={() => remove(number)}>
                  {tx('移除引用', 'Unlink')}
                </button>
              )}
            </div>
            {changed && review && editor && (
              <div class="citation-verdict">
                <span>
                  {tx('修订：', 'Edited by ')}
                  <bdi>{editor.name}</bdi>
                </span>
                {revise ? (
                  <span>{tx('请先修订被质疑的段落', 'Revise the disputed passage first')}</span>
                ) : reviewer && reviewer.id !== review.viewer ? (
                  <span>
                    {tx('待 ', 'Awaiting ')}
                    <bdi>{reviewer.name}</bdi>
                    {tx(' 复查', ' to recheck')}
                  </span>
                ) : editor.id === review.viewer ? (
                  <span>{tx('等待另一位组员核对', 'Awaiting another member')}</span>
                ) : (
                  <>
                    <button
                      type="button"
                      class="button primary"
                      disabled={busy}
                      onClick={() => review.confirm(block, number)}
                    >
                      <Icon name="circle-check" />
                      {objection ? tx('确认已修正', 'Verify revision') : tx('确认仍适用', 'Confirm applicability')}
                    </button>
                    {(check.objections?.length ?? 0) < citationObjectionLimit && (
                      <button
                        type="button"
                        class="community-link citation-object"
                        disabled={busy}
                        onClick={() => review.object(block, number)}
                      >
                        {objection ? tx('仍有异议', 'Still disputed') : tx('提出异议', 'Raise objection')}
                      </button>
                    )}
                  </>
                )}
                <button
                  type="button"
                  class="community-link"
                  disabled={busy}
                  onClick={() => review.edit({ route: block.route, step: block.step, clarification: number })}
                >
                  {tx('修订合稿', 'Edit draft')}
                </button>
              </div>
            )}
          </details>
        );
      })}
    </div>
  );
}
