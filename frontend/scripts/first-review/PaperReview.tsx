import { useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import { QuestionReview } from './QuestionReview';
import type { Asked } from './stepQuestion';
import { TexProofReview } from './TexProofReview';
import { ArgumentReview } from './ArgumentReview';
import { AssumptionReview } from './AssumptionReview';
import { ChainReview } from './ChainReview';
import { chainSample, traceChain } from './paperChain';
import { FixedMeshReview } from './FixedMeshReview';
import { ContinueReview, TransferList, locateSource, type Applied } from './ContinueReview';
import {
  readRecord,
  transferReport,
  transferSummary,
  describeAssumptions,
  type Previous,
  type Transfer,
} from './paperContinuity';
import { reviewStart, triage } from './paperTriage';
import { PeerExchange } from './PeerExchange';
import { peerReport, type PeerReply } from './paperPeer';
import { ContextEditor } from './ContextEditor';
import { passage, strictConvex } from './paperContext';
import { GroupEditor, GroupChanges } from './GroupEditor';
import { impactReport, type GroupPlan, type Impact } from './paperGroup';
import { ChallengeEditor } from './ChallengeEditor';
import type { Challenge, TextCondition } from './paperTex';
import { MarkEditor } from './MarkEditor';
import { describeMark, groupedDefinitions, markable, remapResponses, type Mark } from './paperMarks';
import { save, type Translate } from './frame';
import type { ComponentChildren } from 'preact';
import {
  reviewManuscript,
  premiseSample,
  cyclicSample,
  choices,
  context,
  initialDecision,
  paperURL,
  report,
  recheck,
  roleSample,
  revised,
  samplePaper,
  states,
  uniform,
  variant,
  type Case,
  type Choice,
  type Decision,
  type Responses,
} from './paperAnalysis';
import { manualTitle, maxSource, type Analysis, type Span } from './paperTex';
import { orderSample } from './paperMesh';
import type { Finding, FunctionScope } from './paperTex';
import { labels, scopeLabels } from './paperPremises';
import { conditionalLines, pointLabel, rejectedPoint } from './paperConflict';

declare const PAPER_REFERENCES: Record<Case, string>;
type Mode =
  | 'source'
  | 'variant'
  | 'order'
  | 'own'
  | 'chain'
  | 'cyclic'
  | 'coefficient'
  | 'roles'
  | 'premises'
  | 'changed'
  | 'continued'
  | 'context'
  | 'peer';
type Group = 'pending' | 'supported';
type Draft = {
  text: string;
  selected?: number;
  responses: Responses;
  expanded?: Group;
  independent?: boolean;
  functionScope?: FunctionScope;
  marks?: Mark[];
  transfer?: Transfer;
  textConditions?: TextCondition[];
  challenge?: Challenge;
  group?: { impact: Impact[]; prior?: Pick<Draft, 'marks' | 'responses' | 'selected' | 'expanded'> };
  peerGroups?: Record<string, PeerReply[]>;
};

function peerKey(analysis: Analysis, independent: boolean, start: number) {
  return JSON.stringify([
    start,
    independent,
    analysis.functionScope,
    analysis.marks ?? [],
    analysis.textConditions?.filter(c => c.target === start) ?? [],
    analysis.challenge?.targets.includes(start) ? analysis.challenge.given : undefined,
  ]);
}
function restoredReplies(analysis: Analysis, independent: boolean, replies?: PeerReply[]) {
  if (!replies?.length) return;
  const groups: Record<string, PeerReply[]> = {};
  for (const reply of replies) {
    const key = peerKey(analysis, independent, reply.start);
    (groups[key] ??= []).push(reply);
  }
  return groups;
}
function contextDemo(kind: Case): Draft {
  const quoteText = {
    identity: 'Here x denotes the zero element of the real line.',
    mesh: 'Throughout this section, we assume that the function is strictly convex.',
    columns: 'Start the recurrence one step beyond the diagonal.',
  }[kind];
  const text = quoteText + '\n' + (kind === 'identity' ? '$x+x=3x$' : variant(kind));
  const base = reviewManuscript(kind, text, kind === 'identity', [], 'fixed');
  const selected = kind === 'identity' ? 0 : 2;
  const quote = passage(text, 0, quoteText.length)!;
  const target = base.findings[selected]!.at.start;
  return {
    text,
    selected,
    expanded: kind === 'mesh' ? undefined : 'pending',
    responses: {},
    textConditions: [{ quote, target, reading: kind === 'identity' ? 'x=0' : kind === 'mesh' ? strictConvex : '' }],
  };
}
function peerDemo(kind: Case): Draft {
  if (kind !== 'identity') return { text: variant(kind), responses: {} };
  const text = premiseSample.replace('=4y', '=3y');
  const marks: Mark[] = groupedDefinitions(markable(text), text)[0]!.map(at => ({ at, role: 'definition' }));
  return { text, marks, independent: true, responses: {} };
}
export { preferred } from './paperTriage';
function groupOf(queues: ReturnType<typeof triage>, index: number): Group | undefined {
  if (queues.pending.includes(index)) return 'pending';
  if (queues.supported.includes(index)) return 'supported';
}
function Premises({ finding: f, locate, t }: { finding: Finding; locate?: (at: Span) => void; t: Translate }) {
  if (f.assessment)
    return (
      <div class="challenge-evidence">
        <strong>
          {f.assessment.given.length
            ? t('按条件复算', 'Check under these assumptions') + ' · ' + f.assessment.given.join(' , ')
            : t('按本组用途复算', 'Using confirmed roles')}
        </strong>
        {f.premises?.map(p => (
          <p>
            {p.source && locate ? (
              <button class="plain" onClick={() => locate(p.source!)}>
                L{p.source.line} · {p.source.text} ↗
              </button>
            ) : (
              p.source?.text
            )}{' '}
            {t(...p.message)}
          </p>
        ))}
        {f.assessment.details.map(line => (
          <div>{t(...line)}</div>
        ))}
      </div>
    );
  if (!f.premises?.length) return null;
  const rejected = rejectedPoint(f);
  const paired = new Set(f.premises.flatMap(p => (p.related ? [p.related.start] : [])));
  const settings = f.premises.filter(p => rejected && !p.source && p.state !== 'conflict');
  return (
    <section class={rejected ? 'premise-list rejected-point' : 'premise-list'}>
      <strong>
        {rejected
          ? t('已排除这组取值', 'This substitution is ruled out')
          : t('结论所用的前提', 'Premises for this step')}
      </strong>
      {f.point && f.status === 'gap' && !!Object.keys(f.point).length && (
        <p>
          {!rejected && t('候选取值 · ', 'Candidate point · ')}
          {pointLabel(f.point)}
        </p>
      )}
      {f.premises
        .filter(p => !settings.includes(p))
        .map(({ state, message, source }, i) => {
          const pairedSource = source && paired.has(source.start);
          const excerpt = source && (
            <code>
              L{source.line} · {source.text}
            </code>
          );
          return (
            <div class={'premise ' + state} key={i}>
              <span>{pairedSource ? t('推得', 'Requires') : t(...labels[state])}</span>
              <div>
                {t(...message)}
                {source &&
                  (locate ? (
                    <button class="plain" onClick={() => locate(source)}>
                      {rejected && (
                        <span>
                          {source.start === f.at.start
                            ? t('定位原式 · ', 'Locate expression · ')
                            : t('定位前提 · ', 'Locate premise · ')}
                        </span>
                      )}
                      {excerpt} ↗
                    </button>
                  ) : (
                    excerpt
                  ))}
              </div>
            </div>
          );
        })}
      {f.conditional && (
        <div class="conditional-result">
          <strong>{t('按所列条件重新核对', 'Recheck under the listed conditions')}</strong>
          {conditionalLines(f.conditional).map((line, i) => (
            <p key={i}>{t(...line)}</p>
          ))}
        </div>
      )}
      {rejected && !f.conditional && !f.denominator && !f.premises.some(p => p.reading !== undefined) && (
        <p class="fine">
          {t(
            '请核对前文等式的用途。可在「逐式标注」中区分定义、已知条件和要检查的步骤。',
            'Check the roles of earlier equations. Use Annotate formulas to distinguish definitions, assumptions and steps to check.',
          )}
        </p>
      )}
      {!!settings.length && (
        <details>
          <summary>{t('其他条件与设置', 'Other conditions and settings')}</summary>
          {settings.map((p, i) => (
            <p key={i}>{t(...p.message)}</p>
          ))}
        </details>
      )}
    </section>
  );
}
function Summary({ analysis, t }: { analysis: Analysis; t: Translate }) {
  const queues = triage(analysis.findings);
  function rows(indices: number[]) {
    return indices.map(i => {
      const f = analysis.findings[i]!;
      return (
        <div key={i} class={'result ' + f.status}>
          <strong>
            L{f.at.line} · {t(...f.title)} · {t(...states[f.status])}
          </strong>
          <p>{t(...f.reason)}</p>
          <Premises finding={f} t={t} />
        </div>
      );
    });
  }
  return (
    <div class="revision-results">
      {analysis.issue && <p>{t(...analysis.issue)}</p>}
      {rows(queues.alerts)}
      {!!queues.pending.length && (
        <details>
          <summary>
            {t('待确认', 'Pending')} · {queues.pending.length}
          </summary>
          {rows(queues.pending)}
        </details>
      )}
      {!!queues.supported.length && (
        <details>
          <summary>
            {t('有依据', 'Supported')} · {queues.supported.length}
          </summary>
          {rows(queues.supported)}
        </details>
      )}
    </div>
  );
}
function notationHint(text: string, t: Translate) {
  if (/\\sum(?![a-zA-Z])/u.test(text))
    return t(
      '请检查循环变量的顺序、前文定义和求和范围。含变量的上下限需要人工核对。',
      'Check cyclic order, definitions and summation scope. Review variable bounds manually.',
    );
  if (/(?:^|[^a-z\\])[a-z]\s*\(/u.test(text))
    return t(
      '字母后跟括号，可能表示函数调用。如果你想写乘法，请用显式乘号，例如 t\\cdot(t+1)。',
      'A letter before parentheses can denote a function call. For multiplication, use an explicit operator such as t\\cdot(t+1).',
    );
  return t(
    '请单独选取多项式等式。范围、量词与不等式需要另行核对。',
    'Isolate a polynomial identity. Check bounds, quantifiers and inequalities separately.',
  );
}

type ReviewField = {
  asked?: Asked;
  kind: Case;
  source: string;
  target: number;
  previewRoles?: boolean;
  marks?: Mark[];
  locate?: () => void;
  controls: (analysis: Analysis, responses: Responses, replies: PeerReply[], revision?: Analysis) => ComponentChildren;
};
export function Review({ t, field }: { t: Translate; field?: ReviewField }) {
  const query = new URLSearchParams(location.search);
  const chainFile = location.pathname.endsWith('/TheoremOS-Proof-Steps.html');
  const meshFile = location.pathname.endsWith('/TheoremOS-Boundary.html')
    ? 'boundary'
    : location.pathname.endsWith('/TheoremOS-Simpson.html')
      ? 'simpson'
      : null;
  const requested = field?.kind ?? query.get('case') ?? (chainFile ? 'identity' : meshFile ? 'mesh' : null);
  const [kind, setKind] = useState<Case>(requested === 'mesh' || requested === 'identity' ? requested : 'columns');
  const sample = field ? 'own' : (query.get('sample') ?? (chainFile ? 'chain' : meshFile));
  const [mode, setMode] = useState<Mode>(
    field
      ? 'own'
      : sample === 'context'
        ? 'context'
        : sample === 'peer'
          ? 'peer'
          : kind === 'identity' &&
              (sample === 'chain' ||
                sample === 'cyclic' ||
                sample === 'coefficient' ||
                sample === 'roles' ||
                sample === 'premises' ||
                sample === 'changed')
            ? sample
            : sample === 'variant'
              ? 'variant'
              : kind === 'mesh' && query.get('sample') === 'order'
                ? 'order'
                : 'source',
  );
  const gaps =
    sample === 'gaps' ||
    sample === 'author' ||
    (!sample &&
      (location.pathname.endsWith('/TheoremOS-Gaps.html') || location.pathname.endsWith('/TheoremOS-Review.html')));
  const [texProof, showTexProof] = useState(
    !field && (gaps || sample === 'latex' || (!sample && location.pathname.endsWith('/TheoremOS-LaTeX.html'))),
  );
  const [argument, showArgument] = useState(
    !field && (sample === 'argument' || (!sample && location.pathname.endsWith('/TheoremOS-Argument.html'))),
  );
  const [assumptions, showAssumptions] = useState(
    !field && (sample === 'assumptions' || (!sample && location.pathname.endsWith('/TheoremOS-Assumptions.html'))),
  );
  const [compareLean, setCompareLean] = useState<'fixed' | 'simpson' | 'boundary' | undefined>(
    kind === 'mesh' && (sample === 'fixed' || sample === 'simpson' || sample === 'boundary') ? sample : undefined,
  );
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  const [resume, setResume] = useState<{ current?: Previous; demo: boolean } | undefined>(
    sample === 'continue' ? { demo: true } : undefined,
  );
  const [undo, setUndo] = useState<{ kind: Case; mode: Mode; key: string; prior?: Draft }>();
  const [error, setError] = useState('');
  const editor = useRef<HTMLTextAreaElement>(null);
  const activeRead = useRef(0);
  const columns = kind === 'columns';
  const identity = kind === 'identity';
  const key = kind + '-' + mode;
  const cyclic = mode === 'cyclic' || mode === 'coefficient';
  const demo = useMemo(() => peerDemo(kind), [kind]);
  const contextExample = useMemo(() => contextDemo(kind), [kind]);
  const preset = {
    context: contextExample.text,
    peer: demo.text,
    own: field?.source ?? '',
    continued: '',
    order: orderSample,
    variant: variant(kind),
    source: samplePaper(kind),
    chain: chainSample,
    cyclic: cyclicSample,
    roles: roleSample,
    premises: premiseSample,
    changed: premiseSample.replace('=4y', '=3y'),
    coefficient: cyclicSample.replace('-25p', '-24p'),
  }[mode];
  const draft: Draft =
    drafts[key] ??
    (mode === 'context'
      ? contextExample
      : mode === 'peer'
        ? demo
        : { text: preset, responses: {}, marks: field?.marks });
  const { text, responses } = draft;
  const independent = identity && (draft.independent ?? (mode !== 'own' && mode !== 'continued' && text === preset));
  const functionScope =
    draft.functionScope ?? (mode === 'own' || mode === 'continued' || text !== preset ? 'unknown' : 'fixed');
  const analysis = useMemo(
    () => reviewManuscript(kind, text, independent, draft.marks, functionScope, draft.textConditions, draft.challenge),
    [kind, text, independent, draft.marks, functionScope, draft.textConditions, draft.challenge],
  );
  const { findings, conditions, issue } = analysis;
  const groups = Object.entries(draft.peerGroups ?? {});
  const matching = groups.filter(([code, items]) => code === peerKey(analysis, independent, items[0]!.start));
  const replies = matching.flatMap(([, items]) => items);
  const priorReplies = matching.length < groups.length;
  function receive(reply: PeerReply) {
    const code = peerKey(analysis, independent, reply.start);
    const old = draft.peerGroups?.[code] ?? [];
    storeDraft({ ...draft, peerGroups: { ...draft.peerGroups, [code]: [...old, reply] } });
  }
  const { queues, selected: initial, premise, rangeIssue } = reviewStart(analysis, field?.target);
  const { alerts, pending } = queues;
  const unread = findings.filter(f => f.status === 'unread').length;
  const current = draft.selected ?? initial;
  const expanded = draft.expanded ?? (draft.selected === undefined ? groupOf(queues, initial) : undefined);
  const item = findings[current];
  // The reader starts at the author's chosen line, even below the fold.
  const anchor = field?.target;
  useLayoutEffect(() => {
    const box = editor.current;
    if (!box || anchor === undefined || anchor < 0) return;
    const line = text.slice(0, anchor).split(/\r\n?|\n/u).length;
    box.scrollTop = Math.max(0, (line - 1) * parseFloat(getComputedStyle(box).lineHeight) - box.clientHeight * 0.4);
  }, [anchor, text]);
  const chain = useMemo(() => (identity && item ? traceChain(item) : undefined), [identity, item]);
  const citations = item?.uses.filter(s => !item.premises?.some(p => p.source?.start === s.start)) ?? [];
  const itemMark = item && draft.marks?.find(m => m.at.start === item.at.start);
  const earlierEdit =
    item &&
    draft.transfer?.rows.find(
      row =>
        row.reason === 'older' &&
        row.after?.start === item.at.start &&
        row.decision?.choice === 'revise' &&
        (identity || row.decision.replacement === item.replacement),
    )?.decision;
  const decision = item ? (responses[current] ?? initialDecision(item)) : undefined;
  const updated = revised(text, analysis, responses);
  const modified = updated !== undefined && updated !== text;
  const revision = modified ? recheck(kind, updated, analysis, responses, independent) : undefined;
  const decisions = Object.values(responses).filter(r => r.choice).length;
  const name = columns ? 'Columns' : 'Mesh';
  function startTransfer() {
    activeRead.current++;
    const current =
      text.trim() && !issue ? readRecord({ kind, source: text, independent, analysis, responses }) : undefined;
    if (current && replies.length) current.peers = replies;
    setResume({ current, demo: false });
    window.scrollTo(0, 0);
  }
  function applyTransfer({ kind: next, source, plan, independent: confirmed, scope, peers }: Applied) {
    const dest = next + '-continued';
    const restored: Draft = {
      text: source,
      responses: plan.responses,
      marks: plan.marks,
      transfer: plan.transfer,
      textConditions: plan.analysis.textConditions,
      challenge: plan.analysis.challenge,
      peerGroups: restoredReplies(plan.analysis, confirmed, peers),
      independent: confirmed,
      functionScope: scope,
    };
    const focus =
      plan.transfer.rows.find(r => r.after && r.decision)?.after ??
      plan.analysis.findings.find(f => f.premises?.some(p => p.reading !== undefined))?.at;
    const index = plan.analysis.findings.findIndex(f => f.at.start === focus?.start);
    const groups = triage(plan.analysis.findings);
    if (index >= 0 && !groups.alerts.length) {
      restored.selected = index;
      restored.expanded = groupOf(groups, index);
    }
    setUndo({ kind, mode, key: dest, prior: drafts[dest] });
    setDrafts(before => ({ ...before, [dest]: restored }));
    switchTo(next, 'continued');
    setResume(undefined);
    window.scrollTo(0, 0);
  }
  function undoTransfer() {
    if (!undo || undo.key !== key) return;
    setDrafts(before => {
      const all = { ...before };
      if (undo.prior) all[undo.key] = undo.prior;
      else delete all[undo.key];
      return all;
    });
    switchTo(undo.kind, undo.mode);
    setUndo(undefined);
  }
  function storeDraft(next: Draft) {
    if (
      undo?.key === key &&
      (next.responses !== responses || next.text !== text || next.peerGroups !== draft.peerGroups)
    )
      setUndo(undefined);
    activeRead.current++;
    setError('');
    setDrafts(before => ({ ...before, [key]: next }));
  }
  function edit(value: string) {
    storeDraft({ text: value, responses: {} });
  }
  function decide(change: Partial<Decision>) {
    storeDraft({
      ...draft,
      group: draft.group && { impact: draft.group.impact },
      responses: { ...responses, [current]: { ...decision!, ...change } },
    });
  }
  function reconsider(
    changes: Pick<Draft, 'marks' | 'independent' | 'functionScope' | 'textConditions' | 'challenge'>,
    focus?: Span,
  ) {
    const changed = { ...draft, ...changes, group: undefined };
    const next = reviewManuscript(
      kind,
      text,
      changed.independent ?? independent,
      changed.marks,
      changed.functionScope ?? functionScope,
      changed.textConditions,
      changed.challenge,
    );
    if (changed.challenge && !next.challenge) {
      setError(
        t(
          '请先从补充条件中移除这条公式，再改变它的用途。',
          'Remove this step from the added assumptions before changing its role.',
        ),
      );
      return;
    }
    if (changed.textConditions?.some(c => !next.findings.some(f => f.at.start === c.target))) {
      setError(
        t(
          '此公式已关联文字题设。请先从本式移除题设，再更改用途。',
          'Remove the quoted assumption from this step before changing its role.',
        ),
      );
      return;
    }
    const kept = remapResponses(analysis, next, responses);
    if (!kept) {
      setError(
        t(
          '这条公式已有意见。请先保存记录，并清除该条意见再更改用途。',
          'This formula has a review. Save the record and clear that decision or note before changing its role.',
        ),
      );
      return;
    }
    const target =
      field && !('challenge' in changes)
        ? field.target
        : (focus ?? changed.marks?.find(m => m.role === 'check')?.at)?.start;
    const { queues: lists, selected: match, automatic } = reviewStart(next, target);
    const selected = field || match >= 0 ? match : automatic;
    storeDraft({
      ...changed,
      responses: kept,
      selected: selected < 0 ? undefined : selected,
      expanded: groupOf(lists, selected),
    });
  }
  function annotate(marks: Mark[], focus?: Span) {
    reconsider({ marks: marks.sort((a, b) => a.at.start - b.at.start) }, focus);
  }
  function applyGroup(plan: GroupPlan) {
    const { queues, selected } = reviewStart(plan.analysis, plan.focus.start);
    const prior = { marks: draft.marks, responses, selected: draft.selected, expanded: draft.expanded };
    storeDraft({
      ...draft,
      marks: plan.marks,
      responses: plan.responses,
      selected,
      expanded: groupOf(queues, selected),
      group: { impact: plan.impact, prior },
    });
  }
  function goToEffect(at: Span) {
    const selected = findings.findIndex(f => f.at.start === at.start);
    if (selected < 0) locate(at);
    else storeDraft({ ...draft, selected, expanded: groupOf(queues, selected) });
  }
  function switchTo(next: Case, view: Mode) {
    activeRead.current++;
    setError('');
    setKind(next);
    setMode(view);
  }
  function claimList(indices: number[]) {
    return (
      <div class="claim-list">
        {indices.map(i => {
          const f = findings[i]!;
          const sameLine = identity && findings.some(g => g !== f && g.at.line === f.at.line);
          return (
            <button key={i} aria-pressed={i === current} onClick={() => storeDraft({ ...draft, selected: i })}>
              <span>
                L{f.at.line} · {sameLine ? f.at.text : t(...f.title)}
              </span>
              <span class={f.status}>
                {replies.some(p => p.start === f.at.start) ? t('有回执 · ', 'Reply · ') : ''}
                {responses[i]?.choice ? '✓ ' : ''}
                {t(...states[f.status])}
              </span>
            </button>
          );
        })}
      </div>
    );
  }
  function fold(group: Group, label: string) {
    const indices = queues[group];
    if (!indices.length) return null;
    const open = expanded === group;
    return (
      <div class="claim-group">
        <button
          class="plain"
          aria-expanded={open}
          onClick={() =>
            storeDraft({
              ...draft,
              expanded: open ? undefined : group,
              selected: open ? (field ? initial : (alerts[0] ?? -1)) : indices[0],
            })
          }
        >
          <span>
            {label} · {indices.length}
          </span>
          <span aria-hidden="true">{open ? '−' : '+'}</span>
        </button>
        {open && claimList(indices)}
      </div>
    );
  }
  function queueList() {
    return (
      <div class="review-queues">
        <p class="review-status" role="status">
          {alerts.length
            ? t('优先复核', 'Review first') + ' · ' + alerts.length
            : pending.length
              ? t('仍有待确认的公式，需人工复核。', 'Some formulas still need manual review.')
              : t('已读公式均有依据，仍需核对原文条件。', 'Checked formulas agree. Review the manuscript assumptions.')}
        </p>
        {!!unread && (
          <p class="fine">
            {t('超出复核范围', 'Outside the rules')} {unread} / {findings.length} ·{' '}
            {t('可在待确认中查看原句', 'See Pending for the original lines')}
          </p>
        )}
        {!!alerts.length && claimList(alerts)}
        {fold('pending', t('待确认', 'Pending'))}
        {fold('supported', t('有依据', 'Supported'))}
      </div>
    );
  }
  function locate(span: Span) {
    locateSource(editor.current!, text, span);
  }
  async function readFile(file: File) {
    const id = ++activeRead.current;
    try {
      if (file.size > maxSource * 4) throw Error();
      const content = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(await file.arrayBuffer());
      if (!content.trim() || content.length > maxSource || content.includes('\0')) throw Error();
      if (id === activeRead.current) edit(content);
    } catch {
      if (id === activeRead.current)
        setError(
          t('请选择 32,000 字符以内的 UTF-8 文本文件。', 'Choose a UTF-8 text file of up to 32,000 characters.'),
        );
    }
  }
  if (texProof && !field)
    return (
      <TexProofReview
        t={t}
        gaps={gaps}
        close={() => showTexProof(false)}
        initial={mode === 'own' || mode === 'continued' ? text : undefined}
      />
    );
  if (argument && !field) return <ArgumentReview t={t} close={() => showArgument(false)} />;
  if (assumptions && !field) return <AssumptionReview t={t} close={() => showAssumptions(false)} />;
  if (compareLean && !field)
    return (
      <FixedMeshReview
        t={t}
        initial={mode === 'own' || mode === 'continued' ? text : ''}
        sample={compareLean}
        close={() => setCompareLean(undefined)}
      />
    );
  if (resume)
    return (
      <ContinueReview
        kind={kind}
        current={resume.current}
        demo={resume.demo}
        t={t}
        cancel={() => setResume(undefined)}
        apply={applyTransfer}
      />
    );
  return (
    <>
      {field ? (
        field.controls(analysis, responses, replies, revision)
      ) : (
        <>
          <div class="intro">
            <h1>{t('复核一段论文推导', 'Review a proof excerpt')}</h1>
            <p>
              {t(
                identity
                  ? '在原稿下方标出定义或要检查的等号。点复核意见里的依据，回到原句。'
                  : '先看有具体取值的疑点。展开待确认项，可定位原句、写意见或修订。',
                identity
                  ? 'Mark definitions or a step to check below the source. Follow the evidence back to the original text.'
                  : 'Start with concrete discrepancies. Expand Pending to locate the source, comment or revise.',
              )}
            </p>
          </div>
          <div class="tabs proof-mode">
            <a class="quick-link" href={'?sample=quick&lang=' + t('zh', 'en')} target="_blank" rel="noreferrer">
              {t('从原稿选一步', 'Choose a step from your draft')}
            </a>
            <button aria-pressed={columns} onClick={() => switchTo('columns', 'source')}>
              {t('定理 3.4 · 递推下标', 'Theorem 3.4 · indices')}
            </button>
            <button aria-pressed={kind === 'mesh'} onClick={() => switchTo('mesh', 'source')}>
              {t('梯形公式 · 推理方向', 'Trapezoidal rule · implications')}
            </button>
            <button aria-pressed={identity} onClick={() => switchTo('identity', 'source')}>
              {t('多项式恒等式', 'Polynomial identities')}
            </button>
            {kind === 'mesh' && (
              <button onClick={() => setCompareLean('fixed')}>
                {t('对照已有 Lean 稿', 'Compare a fixed Lean draft')}
              </button>
            )}
            <button onClick={() => setCompareLean('simpson')}>{t('Simpson · 偶数条件', 'Simpson · evenness')}</button>
            <button onClick={() => setCompareLean('boundary')}>{t('步长 · 等号边界', 'Step bounds · equality')}</button>
            <button onClick={() => showAssumptions(true)}>{t('检查自稿假设', 'Test assumptions')}</button>
            <button onClick={() => showArgument(true)}>{t('逐行检查证明', 'Check proof steps')}</button>
            <button onClick={() => showTexProof(true)}>{t('复核 LaTeX 证明', 'Review a LaTeX proof')}</button>
            <button class="resume-review" onClick={startTransfer}>
              {t('接续上次复核', 'Continue a review')}
            </button>
          </div>
        </>
      )}
      <div class="spread detail manuscript">
        <section class="sheet">
          <div class="row">
            <h2>
              {identity
                ? t('等号两边相等吗？', 'Do both sides agree?')
                : columns
                  ? t('两层归纳', 'Two inductions')
                  : t('何时能写充要条件？', 'When is the converse valid?')}
            </h2>
            {cyclic && (
              <a href="https://arxiv.org/html/2612.19572v1#S2.E4" target="_blank" rel="noreferrer">
                {t('原文式 (4) ↗', 'Equation (4) ↗')}
              </a>
            )}
            {mode === 'roles' && (
              <a href="https://arxiv.org/html/2612.17697v2#S8.Ex4" target="_blank" rel="noreferrer">
                {t('原文判别式 ↗', 'Discriminant ↗')}
              </a>
            )}
            {columns && (
              <a href={paperURL + '#S3.SS1.3'} target="_blank" rel="noreferrer">
                {t('论文原文 ↗', 'Preprint ↗')}
              </a>
            )}
          </div>
          <p>
            {mode === 'chain'
              ? t(
                  '首尾两式相等。请沿着原稿，找出去括号时出了问题的那一步。',
                  'The endpoints agree. Find the step where the expansion goes wrong.',
                )
              : mode === 'context'
                ? t(
                    '原稿第一句是本步的题设。核对它能否排除候选取值。',
                    'The opening sentence constrains this step. Check whether the candidate is admissible.',
                  )
                : mode === 'premises' || mode === 'changed' || (mode === 'peer' && identity)
                  ? t(
                      'x、y 是任意实数。a、b 分别表示它们的和与差。请核对末式。',
                      'For arbitrary real x and y, a and b are their sum and difference. Check the last equation.',
                    )
                  : mode === 'roles'
                    ? t(
                        'Yang，第 8 节。把 A、B、C 标为定义，核对最后一个等号。',
                        'Yang, Section 8. Define A, B and C to check the final equality.',
                      )
                    : cyclic
                      ? t(
                          'Eydelzon，定理 2.1，式 (4)。保留前文定义，核对循环和中的系数。',
                          'Eydelzon, Theorem 2.1, equation (4). Check the coefficient using the preceding definitions.',
                        )
                      : t(...context[kind])}
          </p>
          {!field && (
            <div class="tabs">
              <button aria-pressed={mode === 'source'} onClick={() => switchTo(kind, 'source')}>
                {columns ? t('论文公式节选', 'Excerpt') : t('例稿', 'Example')}
              </button>
              <button aria-pressed={mode === 'variant'} onClick={() => switchTo(kind, 'variant')}>
                {identity
                  ? t('试改符号', 'Flip a sign')
                  : columns
                    ? t('试改下界', 'Change lower bound')
                    : t('试改为双向', 'Try equivalence')}
              </button>
              {identity && (
                <button aria-pressed={mode === 'chain'} onClick={() => switchTo(kind, 'chain')}>
                  {t('逐个核对等号', 'Check each equality')}
                </button>
              )}
              {identity && (
                <button aria-pressed={mode === 'cyclic'} onClick={() => switchTo(kind, 'cyclic')}>
                  {t('论文循环和', 'Cyclic sum')}
                </button>
              )}
              {identity && (
                <button aria-pressed={mode === 'roles'} onClick={() => switchTo(kind, 'roles')}>
                  {t('标注定义', 'Mark definitions')}
                </button>
              )}
              {identity && (
                <button aria-pressed={mode === 'premises'} onClick={() => switchTo(kind, 'premises')}>
                  {t('检查前提', 'Check premises')}
                </button>
              )}
              {(mode === 'premises' || mode === 'changed') && (
                <button aria-pressed={mode === 'changed'} onClick={() => switchTo(kind, 'changed')}>
                  {t('试改为 3', 'Try coefficient 3')}
                </button>
              )}
              {cyclic && (
                <button aria-pressed={mode === 'coefficient'} onClick={() => switchTo(kind, 'coefficient')}>
                  {t('试改系数', 'Change coefficient')}
                </button>
              )}
              {kind === 'mesh' && (
                <button aria-pressed={mode === 'order'} onClick={() => switchTo(kind, 'order')}>
                  {t('试换参数', 'Swap arguments')}
                </button>
              )}
              <button aria-pressed={mode === 'context'} onClick={() => switchTo(kind, 'context')}>
                {t('文字题设示例', 'Text assumption example')}
              </button>
              <button aria-pressed={mode === 'peer'} onClick={() => switchTo(kind, 'peer')}>
                {t('合作者示例', 'Peer example')}
              </button>
              <button aria-pressed={mode === 'own'} onClick={() => switchTo(kind, 'own')}>
                {t('我的 LaTeX', 'My LaTeX')}
              </button>
              {drafts[kind + '-continued'] && (
                <button aria-pressed={mode === 'continued'} onClick={() => switchTo(kind, 'continued')}>
                  {t('接续稿', 'Resumed draft')}
                </button>
              )}
            </div>
          )}
          {draft.transfer && (
            <div class="transfer-history">
              <details>
                <summary>
                  {t('接续时的对照', 'Transfer history')} · {transferSummary(draft.transfer, t)}
                </summary>
                <p class="fine">{describeAssumptions(draft.transfer, t)}</p>
                <TransferList transfer={draft.transfer} t={t} locate={locate} />
              </details>
              {undo?.key === key && (
                <button class="plain" onClick={undoTransfer}>
                  {t('撤销接续', 'Undo transfer')}
                </button>
              )}
            </div>
          )}
          {(mode === 'context' ||
            mode === 'peer' ||
            mode === 'variant' ||
            mode === 'order' ||
            mode === 'coefficient' ||
            mode === 'roles' ||
            mode === 'changed') && (
            <p class="simulation">{t('人为改动的测试稿', 'Deliberately modified test input')}</p>
          )}
          {(mode === 'source' || mode === 'cyclic') && text !== preset && (
            <p class="simulation">{t('已编辑的副本', 'Edited copy')}</p>
          )}
          {!field && mode === 'own' && (
            <label class="upload">
              {t('打开 .tex 文件', 'Open .tex file')}
              <input
                type="file"
                accept=".tex,.txt,text/plain"
                onChange={e => {
                  const file = e.currentTarget.files?.[0];
                  e.currentTarget.value = '';
                  if (file) void readFile(file);
                }}
              />
            </label>
          )}
          {error && <p role="alert">{error}</p>}
          <textarea
            key={key}
            class="manuscript-source"
            readOnly={!!field}
            aria-label={t('原稿', 'Original')}
            ref={editor}
            rows={identity ? Math.min(10, Math.max(4, text.split(/\r\n?|\n/u).length + 1)) : 12}
            wrap="off"
            spellcheck={false}
            value={text}
            placeholder={t(
              '粘贴对应题型的 LaTeX，或每行写一条公式。',
              'Paste a matching LaTeX passage or enter one formula per line.',
            )}
            onInput={e => edit(e.currentTarget.value)}
          />
          {item && (
            <ContextEditor
              key={key + '-' + item.at.start + '-' + text}
              source={text}
              analysis={analysis}
              item={item}
              editor={editor}
              t={t}
              locate={locate}
              change={textConditions => reconsider({ textConditions }, item.at)}
            />
          )}
          {identity && (
            <MarkEditor key={key} source={text} marks={draft.marks ?? []} t={t} locate={locate} change={annotate} />
          )}
          {identity && (
            <label class="identity-intent">
              <input
                type="checkbox"
                checked={independent}
                onChange={e => reconsider({ independent: e.currentTarget.checked }, item?.at)}
              />
              <span>
                {t(
                  '代入定义后，按独立变量检查恒等式，优先显示两边不等的取值。',
                  'After substitution, treat remaining variables as independent and prioritize mismatches.',
                )}
              </span>
            </label>
          )}
          {kind === 'mesh' && (
            <label>
              {t('步长条件的保证对象', 'Scope of the mesh guarantee')}
              <select
                value={functionScope}
                onChange={e =>
                  reconsider(
                    { functionScope: e.currentTarget.value as FunctionScope },
                    findings.find(f => f.direction)?.at,
                  )
                }
              >
                {(Object.keys(scopeLabels) as FunctionScope[]).map(option => (
                  <option key={option} value={option}>
                    {t(...scopeLabels[option])}
                  </option>
                ))}
              </select>
            </label>
          )}
          {!field && (
            <p class="fine">
              {t(
                '直接编辑原稿会清空标注、意见和回执。换稿时请用「接续上次复核」，并核对原文和量词。',
                'Direct edits clear marks, decisions and replies. Use Continue a review for a new version. Check prose and quantifiers.',
              )}
            </p>
          )}
          <details>
            <summary>
              {identity
                ? t('写法、定义与已知条件', 'Notation, definitions and givens') + ' · ' + conditions.length
                : t('条件与记号', 'Conditions and notation') + ' · ' + conditions.length}
            </summary>
            {identity && (
              <p>
                {t(
                  '用 Let、设、令或 := 给出定义。循环和沿用前文 x,y,z>0 等三元组的顺序。固定整数上下限支持至多 12 项。代入后限三个单字母变量、整数系数、十次以内。函数和乘法有歧义时，可写 x\\cdot(y+1)。',
                  'Introduce definitions with Let or :=. Cyclic sums use the order of a preceding triple such as x,y,z>0. Fixed integer bounds allow up to 12 terms. After substitution use up to three variables, integer coefficients and degree at most 10. Write x\\cdot(y+1) for ambiguous multiplication.',
                )}
              </p>
            )}
            <div class="citations">
              {conditions.map(c => (
                <button key={c.start} onClick={() => locate(c)}>
                  L{c.line} · {c.text}
                </button>
              ))}
            </div>
            <p>
              {t(
                '支持 $…$、\\(…\\)、\\[…\\] 与 align、equation 公式环境。最多 120 条公式，32,000 字符。',
                'Use $…$, \\(…\\), \\[ … \\], align or equation environments. Limit 120 formulas and 32,000 characters.',
              )}
            </p>
          </details>
          {!identity &&
            (columns ? (
              <details>
                <summary>{t('引用的递推式 (23)', 'Cited recurrence (23)')}</summary>
                <pre>{'a(n,1) = a(n,n) = n\na(n+2,k) = 1 + a(n+1,k)\n           + a(n+1,k−1) − a(n,k−1)'}</pre>
                <p>
                  {t(
                    '只用内部下标 n ≥ 1，2 ≤ k ≤ n+1。浏览器按至多二次多项式的恒等式核对等号。',
                    'Interior indices only, n ≥ 1 and 2 ≤ k ≤ n+1. The reader checks polynomial identities of degree at most two.',
                  )}
                </p>
                <a href={paperURL + '#S3.ThmThm3'} target="_blank" rel="noreferrer">
                  {t('命题 3.3 ↗', 'Proposition 3.3 ↗')}
                </a>
              </details>
            ) : (
              <details>
                <summary>{t('补充讨论 · 若要求对所有函数成立', 'Further question · a uniform guarantee')}</summary>
                <p>{t(...uniform)}</p>
                <code>MeshReview.uniform_iff</code>
              </details>
            ))}
          <div class="row read-actions">
            {!identity && (
              <button class="plain" onClick={() => save(name + '.lean', PAPER_REFERENCES[kind])}>
                {t('下载 Lean 参考证明', 'Download Lean reference')}
              </button>
            )}
            {mode !== 'own' && mode !== 'continued' && text !== preset && (
              <button
                class="plain"
                onClick={() =>
                  mode === 'context' ? storeDraft(contextExample) : mode === 'peer' ? storeDraft(demo) : edit(preset)
                }
              >
                {t('恢复示例', 'Reset example')}
              </button>
            )}
          </div>
        </section>
        <section class="paper">
          <div class="row">
            <h2>{field ? t('本次复核', 'Your review') : t('逐项复核', 'Review each claim')}</h2>
            <span>
              {t('已处理', 'Reviewed')} {decisions} / {findings.length}
            </span>
          </div>
          {field?.asked && current === initial && (
            <QuestionReview asked={field.asked} context={{ kind, source: text, analysis }} t={t} />
          )}
          {field && current !== initial && (
            <div class="field-away">
              <span>{t('正在查看其他公式', 'Viewing a different formula')}</span>
              <button onClick={() => storeDraft({ ...draft, selected: undefined, expanded: undefined })}>
                {t('回到所选步骤', 'Back to your step')}
              </button>
            </div>
          )}
          {field && current === initial && !item && (
            <div class="field-basis" role="status">
              {premise ? (
                <>
                  <p>
                    {t(
                      '这条原句目前用作定义或前提。后文引用它时，仍需你核对它本身的依据。',
                      'This line is being used as a definition or premise. You still need to check the basis for the line itself.',
                    )}
                  </p>
                  <button class="plain" onClick={() => locate(premise)}>
                    {t('查看前提原句', 'Locate premise')}
                  </button>
                  {identity && /(?<![:<>])=(?!=)/u.test(premise.text) && (
                    <button
                      onClick={() =>
                        annotate(
                          [
                            ...(draft.marks ?? []).filter(m => m.at.start !== premise.start),
                            { role: 'check', at: premise },
                          ],
                          premise,
                        )
                      }
                    >
                      {t('改作待查等式并重算后文', 'Check this equality and recompute later steps')}
                    </button>
                  )}
                </>
              ) : rangeIssue ? (
                <>
                  <p>
                    {t(
                      '所选递推式还需核对。请先检查前文的下标范围。',
                      'The selected recurrence is still open. Check its index range first.',
                    )}
                  </p>
                  <p>{t(...rangeIssue.reason)}</p>
                  <button class="plain" onClick={() => locate(rangeIssue.at)}>
                    {t('定位下界', 'Locate bound')} · L{rangeIssue.at.line} · {rangeIssue.at.text}
                  </button>
                </>
              ) : (
                <p>
                  {t(
                    '没有匹配到所选步骤。你可以在反馈中注明遗漏，或查看其他公式。',
                    'No match for the chosen step. You can report a miss or inspect other formulas.',
                  )}
                </p>
              )}
            </div>
          )}
          {issue && !premise && <p role="status">{t(...issue)}</p>}
          {priorReplies && (
            <p class="fine">
              {t(
                '其他设置下的回执已暂存。恢复对应的标注、文字题设与量词即可查看。导出仅含当前设置的回执。',
                'Replies for other settings are set aside. Restore those annotations and assumptions to see them. Only matching replies are exported.',
              )}
            </p>
          )}
          {!!findings.length &&
            (field
              ? (findings.length > 1 || initial < 0) && (
                  <details class="field-queue">
                    <summary>
                      {t('查看全部公式', 'Browse all formulas')} · {findings.length}
                    </summary>
                    {queueList()}
                  </details>
                )
              : queueList())}
          {draft.group && (
            <GroupChanges
              source={text}
              impact={draft.group.impact}
              select={goToEffect}
              t={t}
              undo={
                draft.group.prior ? () => storeDraft({ ...draft, ...draft.group!.prior, group: undefined }) : undefined
              }
            />
          )}
          {item && decision && (
            <div class={field ? 'field-step' : undefined} key={key + '-' + current}>
              {field && (
                <strong class="field-step-heading">
                  L{item.at.line} · {t(...item.title)} · {t(...states[item.status])}
                </strong>
              )}
              {itemMark && !(itemMark.role === 'check' && itemMark.group && !itemMark.range) && (
                <strong class="mark-title">{describeMark(itemMark, t)}</strong>
              )}
              <button
                class="source-jump"
                onClick={() => {
                  locate(item.at);
                  if (field?.target === item.at.start) field.locate?.();
                }}
              >
                <code>{chain ? chain.sides[0]!.text : item.at.text}</code>
                <small>{t('定位原句', 'Locate source')} ↗</small>
              </button>
              {identity && (
                <GroupEditor
                  key={JSON.stringify([
                    text,
                    analysis.marks,
                    analysis.challenge,
                    analysis.textConditions,
                    item.at.start,
                  ])}
                  target={item.at}
                  initiallyOpen={field?.previewRoles && item.at.start === anchor && !draft.marks && !draft.challenge}
                  source={text}
                  analysis={analysis}
                  independent={independent}
                  responses={responses}
                  t={t}
                  locate={locate}
                  apply={applyGroup}
                  select={goToEffect}
                />
              )}
              {identity && (
                <ChallengeEditor
                  key={text + JSON.stringify(analysis.challenge)}
                  source={text}
                  analysis={analysis}
                  item={item}
                  t={t}
                  change={challenge => reconsider({ challenge }, item.at)}
                  select={selected => storeDraft({ ...draft, selected, expanded: groupOf(queues, selected) })}
                />
              )}
              {!chain?.canCertify && (
                <p class={'reason ' + item.status}>
                  {identity && item.title === manualTitle ? notationHint(item.at.text, t) : t(...item.reason)}
                </p>
              )}
              {chain && (
                <ChainReview
                  chain={chain}
                  item={item}
                  source={text}
                  analysis={analysis}
                  decision={decision}
                  responses={responses}
                  revision={revision}
                  decide={decide}
                  locate={locate}
                  t={t}
                />
              )}
              <Premises finding={item} locate={locate} t={t} />
              {item.interpretation && (
                <div class="reading-steps">
                  <strong>{t('复核时的代入', 'How this was read')}</strong>
                  <ul>
                    {item.interpretation.steps.map(step => (
                      <li key={step[0]}>{t(...step)}</li>
                    ))}
                  </ul>
                  <details>
                    <summary>{t('查看展开式', 'See expansion')}</summary>
                    <code>{item.interpretation.formula}</code>
                  </details>
                </div>
              )}
              {item.lemma && (
                <p class="fine">
                  {t('参考引理', 'Reference')} · <code>{item.lemma}</code>
                </p>
              )}
              {!!citations.length && (
                <div class="citations">
                  <span>{t('依据', 'Uses')}</span>
                  {citations.map(c => (
                    <button key={c.start} onClick={() => locate(c)}>
                      L{c.line} · {c.text}
                    </button>
                  ))}
                </div>
              )}
              <div class="tabs decisions">
                {(Object.keys(choices) as Choice[]).map(choice => (
                  <button
                    key={choice}
                    aria-pressed={decision.choice === choice}
                    onClick={() => decide({ choice: decision.choice === choice ? undefined : choice })}
                  >
                    {t(...choices[choice])}
                  </button>
                ))}
              </div>
              {earlierEdit && !decision.choice && earlierEdit.replacement !== item.at.text && (
                <div class="reading-steps">
                  <strong>{t('上次修订，待重新确认', 'Earlier edit, awaiting confirmation')}</strong>
                  <code>{earlierEdit.replacement}</code>
                  <button
                    class="plain"
                    onClick={() => decide({ choice: 'revise', replacement: earlierEdit.replacement })}
                  >
                    {t('载入上次修订', 'Load earlier edit')}
                  </button>
                </div>
              )}
              {decision.choice === 'revise' && (
                <label>
                  {t('替换这段公式', 'Replacement formula')}
                  <textarea
                    class="patch"
                    rows={2}
                    spellcheck={false}
                    value={decision.replacement}
                    onInput={e => decide({ replacement: e.currentTarget.value })}
                  />
                </label>
              )}
              <label class="comment">
                {t('作者意见', 'Author note')}
                <textarea rows={2} value={decision.note} onInput={e => decide({ note: e.currentTarget.value })} />
              </label>
              <PeerExchange
                input={{ kind, source: text, independent, analysis }}
                item={item}
                decision={decision}
                replies={replies}
                attach={receive}
                t={t}
                demo={mode === 'peer' || mode === 'context'}
              />
            </div>
          )}
          {updated === undefined && (
            <p role="alert">
              {t(
                '请填入与原句不同的修订内容，或取消修订。',
                'Enter a replacement that differs from the original or cancel the edit.',
              )}
            </p>
          )}
          {modified && revision && (
            <div key={updated} class="preview" aria-live="polite">
              <h3>{t('修订稿已重新分析', 'Revision rechecked')}</h3>
              <Summary analysis={revision} t={t} />
              <details>
                <summary>{t('预览修订稿', 'Preview revision')}</summary>
                <pre>{updated}</pre>
              </details>
            </div>
          )}
          {(!!findings.length || !!draft.marks?.length) && (
            <div class="row read-actions">
              <button
                class="primary"
                onClick={() =>
                  save(
                    'Review.md',
                    report(kind, text, analysis, responses, t, independent) +
                      (draft.group ? impactReport(text, draft.group.impact, t) : '') +
                      transferReport(draft.transfer, t) +
                      peerReport(replies, analysis, t),
                  )
                }
              >
                {t('下载复核报告', 'Download report')}
              </button>
              {modified && (
                <button onClick={() => save('Revised.tex', updated)}>{t('下载修订稿', 'Download revision')}</button>
              )}
              {(!!draft.marks?.length || !!chain) && (
                <button onClick={() => save('Original.tex', text)}>{t('下载原稿', 'Download original')}</button>
              )}
              <button
                class="plain"
                onClick={() =>
                  save(
                    'Record.json',
                    JSON.stringify(
                      {
                        kind,
                        mode,
                        source: text,
                        independent,
                        queues,
                        analysis,
                        responses,
                        updated,
                        revision,
                        transfer: draft.transfer,
                        peers: replies.length ? replies : undefined,
                      },
                      null,
                      2,
                    ) + '\n',
                  )
                }
              >
                {field ? t('完整记录（仅自存）', 'Private record') : t('完整记录 JSON', 'Record JSON')}
              </button>
            </div>
          )}
        </section>
      </div>
    </>
  );
}
