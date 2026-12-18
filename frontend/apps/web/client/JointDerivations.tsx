import { useRef, useState } from 'preact/hooks';
import {
  currentRouteRound,
  pendingCitations,
  proofAuthors,
  routeAuthors,
  routeRoundLimit,
  wroteLemma,
  type LemmaRoute,
  type ResearchQuestion,
  type StudyGroup,
  type TeamLemma,
} from '../communityTypes';
import { ExternalRequests } from './ExternalReview';
import type { FindPeers } from './GapPeerPicker';
import { DerivationCanvas } from './DerivationCanvas';
import type { Passage, RoutePair } from './derivationPlan';
import { ProofAssembly } from './ProofAssembly';
import { CiteClarification, PassageContext, ProofClarifications, RouteTranscript } from './ProofClarifications';
import { deskTarget } from './collaborationFeed';
import { ProofEvolution } from './ProofEvolution';
import { ContinuationReview } from './ContinuationReview';
import { RouteComparison } from './RouteComparison';
import { RichProse } from './richText';
import { Icon } from './ui/Icon';

type Props = {
  findPeers: FindPeers;
  group: StudyGroup;
  question: ResearchQuestion;
  lemma: TeamLemma;
  language: 'zh' | 'en';
  busy: boolean;
  write: (body: Record<string, unknown>) => Promise<boolean>;
  select: (number: number) => void;
  inspect: () => void;
  onWriting: (editing: boolean) => void;
};

type Intent =
  | { kind: 'propose'; source?: number }
  | ({ kind: 'challenge'; route: number } & Anchor)
  | { kind: 'objectCitation'; route: number; step: number; challenge: number }
  | { kind: 'answerRoute' | 'followUpRoute'; route: number; challenge: number }
  | { kind: 'submit' };
type Draft = { intent: Intent; generation: number; version: number; inline: boolean; round?: number };
type Anchor = Pick<LemmaRoute['challenges'][number], 'step' | 'sourceStep' | 'comparison'>;

const clear = (route: LemmaRoute) => route.challenges.every(issue => issue.resolvedAt);

function focusRoute(number: number) {
  const card = document.getElementById('derivation-' + number);
  card?.focus({ preventScroll: true });
  card?.scrollIntoView({ block: 'nearest' });
}

export function JointDerivations({
  group,
  question,
  lemma,
  language,
  busy,
  write,
  select,
  inspect,
  onWriting,
  findPeers,
}: Props) {
  const tx = (zh: string, en: string) => (language === 'zh' ? zh : en);
  const { lemmas, generation } = question.board!;
  const { number, versions, routes = [] } = lemma;
  const version = versions.length;
  const proof = versions.at(-1);
  const me = group.members.find(member => member.mine)!;
  const assignee = group.members.find(member => member.id === lemma.assignee?.id);
  const current = routes.filter(route => route.base === version);
  const history = routes.filter(route => route.base !== version);
  const ready = current.filter(clear);
  const people = new Set(current.map(route => route.author.id)).size;
  const [requesting, setRequesting] = useState(false);
  const [assembling, setAssembling] = useState(false);
  const [canvasPair, setCanvasPair] = useState<RoutePair>();
  const [assemblySource, setAssemblySource] = useState<Passage>();
  const [marking, setMarking] = useState(false);
  const [draft, setDraft] = useState<Draft>();
  const [body, setBody] = useState('');
  const [title, setTitle] = useState('');
  const [summary, setSummary] = useState('');
  const [chosen, setChosen] = useState<number[]>([]);
  const [preview, setPreview] = useState(false);
  const [notice, setNotice] = useState('');
  const routeBase = '#research-' + group.id + '-' + question.id + '@routes-' + number;
  const [branch, setBranch] = useState(() => {
    const target = deskTarget(location.hash);
    return target?.base === routeBase ? target.branch : undefined;
  });
  const [selectedStage, setEvolution] = useState(() => {
    const target = deskTarget(location.hash);
    return target?.base === routeBase ? target.evolution : undefined;
  });
  const selectedRoute = branch ? routes[branch - 1] : undefined;
  const evolution = branch
    ? !selectedRoute
      ? 'missing'
      : selectedRoute.base === version
        ? 'draft'
        : 'v' + (selectedRoute.base + 1)
    : selectedStage;
  const link = (key?: string, focus?: number) => routeBase + (focus ? '/branch-' + focus : key ? '/' + key : '');
  const chooseView = (key?: string, focus?: number) => {
    setNotice('');
    setBranch(focus);
    setEvolution(key);
    window.history.replaceState(window.history.state, '', link(key, focus));
  };
  const editor = useRef<HTMLFormElement>(null);
  const bar = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLElement | null>(null);
  const intent = draft?.intent;
  const target = intent && 'route' in intent ? routes[intent.route - 1] : undefined;
  const challenge = intent && 'challenge' in intent ? target?.challenges[intent.challenge - 1] : undefined;
  const following = intent?.kind === 'followUpRoute';
  const disputing = intent?.kind === 'objectCitation';
  const merging = intent?.kind === 'submit';
  const proposing = intent?.kind === 'propose';
  const origin = intent?.kind === 'propose' && intent.source ? routes[intent.source - 1] : undefined;
  const unchanged = origin && body.trim().replace(/\s+/gu, ' ') === origin.body.replace(/\s+/gu, ' ');
  const limit = merging || proposing ? 8000 : 2000;
  const locked = busy || !!draft || marking || assembling || requesting;
  const shared = lemma.assembly?.base === version ? lemma.assembly : undefined;
  const disputed = disputing
    ? shared?.blocks.find(block => block.route === intent.route && block.step === intent.step)
    : undefined;
  const rechecks = shared?.blocks.flatMap(pendingCitations).length ?? 0;
  const toggleAssembly = (value: boolean, passage?: Passage) => {
    setAssemblySource(passage);
    setAssembling(value);
    onWriting(value);
    setNotice('');
    requestAnimationFrame(() => {
      const selected =
        value && passage && document.querySelector<HTMLElement>('.proof-assembly [data-source-selected]');
      if (selected) {
        selected.focus({ preventScroll: true });
        selected.scrollIntoView({ block: 'center' });
      } else
        document
          .querySelector<HTMLElement>(value ? '.proof-assembly' : evolution ? '.evo-inspect' : '.assembly-open')
          ?.scrollIntoView({ block: 'start' });
    });
  };
  const stale = !!draft && draft.generation !== generation;
  const legal =
    draft?.version === version &&
    (merging
      ? assignee?.mine && chosen.every(id => ready.some(route => route.number === id))
      : proposing
        ? routes.length < 40
        : disputing
          ? !stale && !!disputed && pendingCitations(disputed).some(item => item.number === intent.challenge)
          : intent && 'challenge' in intent
            ? !!challenge &&
              !challenge.resolvedAt &&
              draft.round === (challenge.followUps?.length ?? 0) + 1 &&
              (following
                ? challenge.author.id === me.id &&
                  draft.round < routeRoundLimit &&
                  !!currentRouteRound(challenge).answer
                : target?.author.id === me.id && !currentRouteRound(challenge).answer)
            : !!target && target.challenges.length < 20);
  const canSubmit =
    !busy &&
    !stale &&
    legal &&
    !!body.trim() &&
    body.length <= limit &&
    (!proposing || !!title.trim()) &&
    (!origin || (!!summary.trim() && !unchanged)) &&
    (!merging || (chosen.length > 0 && proof?.body !== body.trim()));
  const credits = new Map([[me.id, me.name]]);
  for (const selected of chosen)
    for (const writer of routeAuthors(lemma, selected)) credits.set(writer.id, writer.name);
  const hasReader = group.members.some(person => !credits.has(person.id) && !wroteLemma(lemma, person.id));
  const start = (action: Intent, inline = false) => {
    trigger.current = document.activeElement as HTMLElement;
    setNotice('');
    const round =
      'challenge' in action
        ? (routes[action.route - 1]?.challenges[action.challenge - 1]?.followUps?.length ?? 0) + 1
        : undefined;
    setDraft({ intent: action, generation, version, inline, round });
    const prior = action.kind === 'propose' && action.source ? routes[action.source - 1] : undefined;
    setBody(action.kind === 'submit' ? (proof?.body ?? '') : (prior?.body ?? ''));
    setTitle(prior?.title ?? '');
    setSummary('');
    setChosen([]);
    setPreview(false);
    onWriting(true);
    requestAnimationFrame(() => {
      editor.current?.querySelector<HTMLElement>('input,textarea')?.focus({ preventScroll: true });
      editor.current?.scrollIntoView({ block: 'start' });
    });
  };
  const close = (saved = false) => {
    setDraft(undefined);
    setBody('');
    setChosen([]);
    onWriting(false);
    requestAnimationFrame(() => {
      if (evolution) {
        if (disputing) {
          const citation = document.getElementById(
            'draft-cite-' + intent.route + '-' + intent.step + '-' + intent.challenge,
          );
          if (citation) {
            citation.setAttribute('open', '');
            citation.focus({ preventScroll: true });
            citation.scrollIntoView({ block: 'nearest' });
            return;
          }
        }
        const anchor = intent?.kind === 'challenge' ? intent : challenge;
        const step = anchor?.sourceStep ?? anchor?.step;
        const attribute = anchor?.sourceStep ? 'data-review-source-step' : 'data-review-step';
        const panel =
          (step && document.querySelector<HTMLElement>('[' + attribute + '="' + step + '"]')) ||
          document.querySelector<HTMLElement>('.evo-inspect');
        panel?.focus({ preventScroll: true });
        panel?.scrollIntoView({ block: 'nearest' });
      } else if (!saved && trigger.current?.isConnected) trigger.current.focus();
      else if (draft?.inline) document.querySelector<HTMLElement>('.der-canvas [data-current]')?.focus();
      else if (target) focusRoute(target.number);
      else bar.current?.focus();
    });
  };
  const save = async (change: Record<string, unknown>, base: number, message: string) => {
    if (busy || base !== generation) return;
    setNotice('');
    if (await write({ action: 'lemma', questionId: question.id, generation: base, change: { number, ...change } })) {
      if (origin) chooseView('draft', routes.length + 1);
      setNotice(message);
      if (draft) close(true);
    } else
      setNotice(
        tx('未能保存，请核对小组最新内容后再试。', 'Could not save. Check the latest group activity and try again.'),
      );
  };
  const submit = () => {
    if (!draft || !canSubmit) return;
    const change = proposing
      ? {
          kind: 'propose',
          title,
          body,
          ...(origin ? { continuation: { route: origin.number, summary: summary.trim() } } : {}),
        }
      : { ...draft.intent, body, ...(merging ? { routes: chosen } : {}) };
    void save(
      change,
      draft.generation,
      merging
        ? tx(
            '已提交 v' + (version + 1) + '，等待独立复核。',
            'Submitted v' + (version + 1) + ' for independent review.',
          )
        : proposing
          ? tx('路线已发布到组内。', 'Shared with the group.')
          : disputing
            ? tx('已将异议发给改稿人，修订后再复查。', 'Objection sent to the editor for revision.')
            : following
              ? tx('已追问，等待路线作者回应。', 'Follow-up sent to the route author.')
              : challenge
                ? tx('已回应，等待提问人确认。', 'Answered. Awaiting confirmation.')
                : tx('已向路线作者提出质疑。', 'Question sent to the route author.'),
    );
  };
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(
        location.origin + location.pathname + location.search + link(evolution, branch),
      );
      setNotice(tx('已复制引理链接，仅组员可查看。', 'Link copied. Group members only.'));
    } catch {
      setNotice(tx('请从地址栏复制本页链接。', 'Copy the link from your address bar.'));
    }
  };
  const state = (route: LemmaRoute) => {
    const unresolved = route.challenges.filter(issue => !issue.resolvedAt);
    if (!unresolved.length) return tx('可合并', 'Ready');
    if (unresolved.some(issue => issue.author.id === me.id && currentRouteRound(issue).answer))
      return tx('待我核对', 'Your review');
    if (unresolved.some(issue => !currentRouteRound(issue).answer))
      return route.author.id === me.id ? tx('待我回应', 'Your reply') : tx('待回应', 'Needs reply');
    return tx('待确认', 'In review');
  };
  const versionName = (index: number) => (index ? 'v' + index : tx('初稿前', 'Pre-draft'));
  const heading = proposing
    ? origin
      ? tx('接续路线', 'Continue route')
      : tx('提出新路线', 'Propose a route')
    : merging
      ? tx('合并到证明', 'Merge into proof')
      : disputing
        ? tx('提出引用异议', 'Raise a citation objection')
        : following
          ? tx('继续追问', 'Follow up')
          : challenge
            ? tx('回应质疑', 'Reply')
            : tx('提出质疑', 'Question this route');
  const exchange = (route: LemmaRoute, past = false, anchor?: Pick<Anchor, 'step' | 'sourceStep'>) =>
    route.challenges.map((issue, index) => {
      if (anchor && (issue.step !== anchor.step || issue.sourceStep !== anchor.sourceStep)) return null;
      const author = route.author.id === me.id;
      const resolved = !!issue.resolvedAt;
      const { answer } = currentRouteRound(issue);
      const round = (issue.followUps?.length ?? 0) + 1;
      const address = { route: route.number, challenge: index + 1 };
      const discussion = (
        <>
          <RouteTranscript {...{ route, issue, lemma, language }} />
          {!past &&
            !resolved &&
            (answer ? (
              issue.author.id === me.id ? (
                <div class="der-decision">
                  <button
                    type="button"
                    class="community-link"
                    disabled={locked}
                    onClick={() =>
                      void save(
                        { kind: 'resolveRoute', ...address },
                        generation,
                        tx('已确认释疑。', 'Question resolved.'),
                      )
                    }
                  >
                    <Icon name="circle-check" />
                    {tx('确认释疑', 'Mark resolved')}
                  </button>
                  {round < routeRoundLimit ? (
                    <button
                      type="button"
                      class="community-link"
                      disabled={locked}
                      onClick={() => start({ kind: 'followUpRoute', ...address }, !!anchor)}
                    >
                      <Icon name="message-square" />
                      {tx('继续追问', 'Follow up')}
                    </button>
                  ) : (
                    <span class="team-muted">{tx('已达追问上限', 'Round limit reached')}</span>
                  )}
                </div>
              ) : (
                <span class="team-muted">
                  {tx('待 ', 'Waiting for ')}
                  <bdi>{issue.author.name}</bdi>
                  {tx(' 核对回应', ' to review')}
                </span>
              )
            ) : author ? (
              <button
                type="button"
                class="community-link"
                disabled={locked}
                onClick={() => start({ kind: 'answerRoute', ...address }, !!anchor)}
              >
                <Icon name="message-square" />
                {round > 1 ? tx('回应追问', 'Reply to follow-up') : tx('回应质疑', 'Reply')}
              </button>
            ) : (
              <span class="team-muted">
                {tx('待 ', 'Waiting for ')}
                <bdi>{route.author.name}</bdi>
                {tx(' 回应', ' to reply')}
              </span>
            ))}
        </>
      );
      return resolved ? (
        <details class="der-exchange resolved" key={index}>
          <summary>
            {tx('已释疑', 'Resolved')} · <bdi>{issue.author.name}</bdi>
          </summary>
          {discussion}
          {!past && version < 20 && (
            <CiteClarification
              {...{ lemma, language, route, locked }}
              number={index + 1}
              open={passage => toggleAssembly(true, passage)}
            />
          )}
        </details>
      ) : (
        <div
          class="der-exchange"
          key={index}
          id={past || anchor ? undefined : 'der-issue-' + route.number + '-' + (index + 1)}
        >
          {discussion}
        </div>
      );
    });
  const draftEditor = draft && (
    <form
      class="der-editor"
      ref={editor}
      onSubmit={event => {
        event.preventDefault();
        submit();
      }}
    >
      <strong>
        {heading} ·{' '}
        {target ? 'R' + target.number + ' ' + target.title : 'L' + number + ' / ' + versionName(draft.version)}
      </strong>
      {target && intent?.kind === 'challenge' && (
        <PassageContext route={target} anchor={intent} lemma={lemma} language={language} />
      )}
      {disputing && disputed && (
        <div class="citation-objection">
          <div>
            {tx('合稿段落', 'Draft passage')} · R{intent.route} §{intent.step} · {tx('释疑', 'Citation')} #
            {intent.challenge}
          </div>
          <RichProse text={disputed.body} />
        </div>
      )}
      {target && challenge && (
        <div class="der-exchange">
          <RouteTranscript {...{ lemma, language }} route={target} issue={challenge} />
        </div>
      )}
      {origin && (
        <>
          <div class="route-origin">
            <div class="origin-track">
              <span>
                v{origin.base + 1} · R{origin.number} · <bdi>{origin.author.name}</bdi>
              </span>
              <Icon name="arrow-right" />
              <span>
                {tx('基于', 'Based on ')} v{version} · <bdi>{me.name}</bdi>
              </span>
            </div>
            <details>
              <summary>
                {tx('对照原路线', 'Read original')} · {origin.title}
              </summary>
              <RichProse text={origin.body} />
            </details>
            <span>
              {tx(
                '新路线被采用后，原作者与接续者共同署名。',
                'If adopted, the original and continuing authors share credit.',
              )}
            </span>
          </div>
          <label class="origin-summary">
            {tx('改动说明', 'What changed')}
            <input
              type="text"
              maxLength={300}
              required
              disabled={busy}
              value={summary}
              placeholder={tx('指出修正的假设、缺口或推导步骤', 'Which assumption or step did you revise?')}
              onInput={event => setSummary(event.currentTarget.value)}
            />
          </label>
        </>
      )}
      {proposing && (
        <input
          type="text"
          maxLength={100}
          required
          value={title}
          aria-label={tx('路线标题', 'Route title')}
          placeholder={tx('路线标题：指出方法或关键步骤', 'Route title: method or key step')}
          disabled={busy}
          onInput={event => setTitle(event.currentTarget.value)}
        />
      )}
      {merging && (
        <>
          <fieldset disabled={busy}>
            <legend>{tx('选择采用的路线，最多 8 条', 'Choose up to 8 routes')}</legend>
            {ready.map(route => (
              <label key={route.number}>
                <input
                  type="checkbox"
                  checked={chosen.includes(route.number)}
                  disabled={chosen.length >= 8 && !chosen.includes(route.number)}
                  onChange={event =>
                    setChosen(
                      event.currentTarget.checked
                        ? [...chosen, route.number]
                        : chosen.filter(item => item !== route.number),
                    )
                  }
                />
                <span>
                  R{route.number} · {route.title} · <bdi>{route.author.name}</bdi>
                </span>
              </label>
            ))}
          </fieldset>
          <div class="team-muted">
            {tx('证明署名：', 'Proof credit: ')}
            <bdi>{[...credits.values()].join(' · ')}</bdi> ·{' '}
            {hasReader
              ? tx('提交后需独立复核', 'Independent review required')
              : tx('请另邀未撰写本引理的组员复核', 'Invite a member who has not written this lemma to review it.')}
          </div>
          <span>
            {tx(
              '请整理出完整证明。未采用的路线和组内讨论将留在历史记录中。',
              'Write the complete proof. Other routes and discussion stay in the group history.',
            )}
          </span>
        </>
      )}
      {preview ? (
        <div class="der-preview">
          <RichProse text={body} />
        </div>
      ) : (
        <textarea
          rows={merging || proposing ? 7 : 4}
          aria-label={heading}
          required
          maxLength={limit}
          value={body}
          disabled={busy}
          placeholder={
            merging
              ? tx('写下合并后的证明', 'Write the merged proof')
              : proposing
                ? tx(
                    '写明假设、推导和待核对的环节。用 $…$ 输入公式。',
                    'State assumptions, derivation and open steps. Use $…$ for math.',
                  )
                : disputing
                  ? tx(
                      '指出原回应无法支持的条件或公式，并说明需要补充的论证。',
                      'Identify the unsupported assumption or formula and explain what is missing.',
                    )
                  : following
                    ? tx(
                        '哪一步还需要论证？可以用 $…$ 引用公式。',
                        'Which step still needs justification? Use $…$ for math.',
                      )
                    : tx('请具体说明涉及的条件或推导步骤。', 'Specify the assumption or step in question.')
          }
          onInput={event => setBody(event.currentTarget.value)}
        />
      )}
      {unchanged && (
        <span class="team-muted">{tx('请修改推导正文后再发布。', 'Revise the derivation before publishing.')}</span>
      )}
      {stale && (
        <div role="alert" class="der-notice">
          {tx('组内有更新，已保留草稿。', 'The group has updates. Draft kept. ')}
          {legal ? (
            <button
              class="community-link"
              type="button"
              disabled={busy}
              onClick={() => setDraft({ ...draft, generation })}
            >
              {tx('已核对最新内容，继续编辑', 'I checked the updates. Continue editing')}
            </button>
          ) : (
            tx(
              '原路线或版本已改变，请复制草稿后重新选择。',
              'The original route or version changed. Copy the draft and reopen the editor.',
            )
          )}
        </div>
      )}
      {merging && proof && proof.body === body.trim() && (
        <span class="team-muted">
          {tx('请先修订原文，再提交新版本。', 'Revise the proof before submitting a new version.')}
        </span>
      )}
      <div class="der-tools">
        <span class="team-muted">
          {body.length} / {limit}
        </span>
        <button
          type="button"
          class="community-link"
          disabled={busy || !body.trim()}
          onClick={() => setPreview(!preview)}
        >
          {preview ? tx('继续编辑', 'Edit') : tx('预览', 'Preview')}
        </button>
        <button type="button" class="community-link" disabled={busy} onClick={() => close()}>
          {tx('取消', 'Cancel')}
        </button>
        <button class="button primary" type="submit" disabled={!canSubmit}>
          <Icon name="send" />
          {merging
            ? tx('提交证明', 'Submit proof')
            : proposing
              ? origin
                ? tx('发布接续路线', 'Share continuation')
                : tx('发布路线', 'Share route')
              : disputing
                ? tx('提交异议', 'Send objection')
                : following
                  ? tx('提交追问', 'Send follow-up')
                  : challenge
                    ? tx('提交回应', 'Send reply')
                    : tx('提交质疑', 'Send question')}
        </button>
      </div>
    </form>
  );
  const headingPanel = (
    <>
      <div class="der-tools">
        <select
          disabled={locked}
          aria-label={tx('选择引理', 'Choose lemma')}
          value={number}
          onChange={event => select(Number(event.currentTarget.value))}
        >
          {lemmas.map(item => (
            <option key={item.number} value={item.number}>
              L{item.number} · {item.title}
            </option>
          ))}
        </select>
        <button type="button" disabled={locked} class="community-link" onClick={inspect}>
          {tx('返回证明', 'View proof')}
        </button>
        <button type="button" class="community-link" onClick={() => void copy()}>
          <Icon name="copy" />
          {tx('复制链接', 'Copy link')}
        </button>
      </div>
      <div class="der-banner">
        <div class="der-info">
          <div class="der-kicker">
            <Icon name="git-branch" /> L{number} · {versionName(version)}{' '}
            <span>
              {tx('负责人', 'Lead')} · <bdi>{assignee?.name ?? tx('待认领', 'Unassigned')}</bdi>
            </span>
          </div>
          <h4>{lemma.title}</h4>
          <RichProse text={lemma.statement} />
          <div class="der-meta">
            {tx(
              people + ' 位作者 · ' + current.length + ' 条路线',
              people + ' contributors · ' + current.length + ' routes',
            )}
            <span>{tx(ready.length + ' 条可合并', ready.length + ' ready to merge')}</span>
          </div>
        </div>
      </div>
      <div class="der-modes" role="group" aria-label={tx('推导视图', 'Derivation view')}>
        <button type="button" aria-pressed={!evolution} disabled={locked} onClick={() => chooseView()}>
          <Icon name="route" />
          {tx('推导画布', 'Canvas')}
        </button>
        <button
          type="button"
          aria-pressed={!!evolution}
          disabled={locked}
          onClick={() => chooseView(current.length || shared || !version ? 'draft' : 'v' + version)}
        >
          <Icon name="git-branch" />
          {tx('证明演化', 'Evolution')}
        </button>
      </div>
    </>
  );
  const assemblyEditor = assembling && (
    <ProofAssembly
      source={assemblySource}
      {...{ lemma, group, language, busy, generation }}
      close={() => toggleAssembly(false)}
      save={async (change, base) => {
        if (
          !(await write({
            action: 'lemma',
            questionId: question.id,
            generation: base,
            change: { ...change, number },
          }))
        )
          return false;
        toggleAssembly(false);
        setNotice(
          change.kind === 'submitAssembly'
            ? tx('已提交合稿，等待独立复核。', 'Submitted for independent review.')
            : tx('组员现在可以接续修订。', 'Saved. Members can continue editing.'),
        );
        return true;
      }}
    />
  );
  if (evolution)
    return (
      <section class="derivations" aria-label={tx('联合推导', 'Joint derivations')}>
        {headingPanel}
        {notice && (
          <div class="der-notice" role="status">
            {notice}
          </div>
        )}
        {draft ? (
          draftEditor
        ) : assembling ? (
          assemblyEditor
        ) : (
          <ProofEvolution
            {...{ lemma, language }}
            citationReview={{
              viewer: me.id,
              member: id => group.members.some(person => person.id === id),
              object: (block, challenge) =>
                start({ kind: 'objectCitation', route: block.route, step: block.step, challenge }),
              focus: deskTarget(location.hash)?.exchange,
              confirm: (block, challenge) =>
                void save(
                  { kind: 'checkCitation', route: block.route, step: block.step, challenge },
                  generation,
                  tx('已核对这条引用，原回应仍适用。', 'Citation checked. The reply still applies.'),
                ),
              edit: passage => toggleAssembly(true, passage),
            }}
            selected={evolution}
            choose={chooseView}
            route={branch}
            setRoute={focus => chooseView(evolution, focus)}
            compare={(source, revision) => (
              <ContinuationReview
                {...{ source, revision, language, locked }}
                viewer={me.id}
                current={revision.base === version}
                ask={anchor => start({ kind: 'challenge', route: revision.number, ...anchor })}
                discussion={anchor => exchange(revision, revision.base !== version, anchor)}
              />
            )}
            locked={locked}
            resume={source => start({ kind: 'propose', source })}
          />
        )}
      </section>
    );
  return (
    <section class="derivations" aria-label={tx('联合推导', 'Joint derivations')}>
      {headingPanel}
      <DerivationCanvas
        key={number + ':' + version}
        {...{ lemma, lemmas, language, locked, state, select }}
        inspect={focusRoute}
        propose={() => start({ kind: 'propose' })}
        compare={pair => setCanvasPair(pair)}
        assemble={passage => toggleAssembly(true, passage)}
        viewer={me.id}
        ask={(route, step, comparison) => start({ kind: 'challenge', route, step, comparison }, true)}
        discussion={(route, step) => (
          <>
            {exchange(route, false, { step })}
            {draft?.inline && draftEditor}
          </>
        )}
      />
      {proof && (
        <details class="der-proof">
          <summary>
            {tx('对照当前证明', 'Compare with proof')} · v{version} ·{' '}
            <bdi>
              {proofAuthors(lemma, proof)
                .map(person => person.name)
                .join(' · ')}
            </bdi>
          </summary>
          <RichProse text={proof.body} />
        </details>
      )}
      {proof && !assembling && !marking && !draft && (
        <ExternalRequests
          {...{ question, lemma, language, busy, write, findPeers }}
          owner={group.role === 'owner'}
          members={group.members}
          reviews={group.externalReviews?.filter(item => item.number === number) ?? []}
          onWriting={value => {
            setRequesting(value);
            onWriting(value);
            if (value) setNotice('');
          }}
        />
      )}
      {assembling
        ? assemblyEditor
        : current.length > 0 &&
          version < 20 && (
            <div class="assembly-entry">
              <div>
                <strong>{tx('证明合稿', 'Shared draft')}</strong>
                <div class="team-muted">
                  {shared
                    ? tx(
                        shared.blocks.length + ' 段 · 最近保存：' + shared.editor.name,
                        shared.blocks.length + ' passages · Saved by ' + shared.editor.name,
                      )
                    : tx('从路线中选段，由组员共同修订。', 'Assemble passages with the group.')}
                </div>
              </div>
              {rechecks > 0 && (
                <button type="button" class="community-link" disabled={locked} onClick={() => chooseView('draft')}>
                  <Icon name="git-compare" />
                  {tx(rechecks + ' 条引用待核对', 'Check citations · ' + rechecks)}
                </button>
              )}
              <button class="button assembly-open" type="button" disabled={locked} onClick={() => toggleAssembly(true)}>
                <Icon name="git-branch" />
                {shared ? tx('打开合稿', 'Open draft') : tx('开始合稿', 'Start draft')}
              </button>
            </div>
          )}
      {versions.some(item => item.blocks) && (
        <details class="der-proof">
          <summary>{tx('合稿来源与修订者', 'Draft sources and editors')}</summary>
          {versions.map(
            (item, index) =>
              item.blocks && (
                <section key={index}>
                  <strong>v{index + 1}</strong>
                  {item.blocks.map(block => (
                    <div key={block.route + ':' + block.step}>
                      R{block.route} §{block.step} · <bdi>{routes[block.route - 1]?.author.name}</bdi>
                      {block.editors?.length
                        ? ' · ' + tx('修订：', 'Edited by ') + block.editors.map(person => person.name).join(' · ')
                        : ''}
                      <RichProse text={block.body} />
                      <ProofClarifications {...{ lemma, language, block }} />
                    </div>
                  ))}
                </section>
              ),
          )}
        </details>
      )}
      {!assembling && (
        <RouteComparison
          fromCanvas={canvasPair}
          {...{ lemma, language, generation, busy }}
          viewer={me.id}
          disabled={!!draft || requesting}
          onEditing={value => {
            setMarking(value);
            if (!value) setCanvasPair(undefined);
            onWriting(value);
            if (value) setNotice('');
          }}
          publish={async (note, base) => {
            const saved = await write({
              action: 'lemma',
              questionId: question.id,
              generation: base,
              change: { kind: 'compareRoutes', number, ...note },
            });
            if (saved) setNotice(tx('标注已在组内共享。', 'Note shared with the group.'));
            return saved;
          }}
          question={(route, step, comparison) => start({ kind: 'challenge', route, step, comparison })}
        />
      )}
      <div class="der-tools der-actions" ref={bar} tabIndex={-1}>
        <strong>
          {tx('并行路线', 'Parallel routes')} <span>{current.length}</span>
        </strong>
        {!shared && assignee?.mine && !!ready.length && version < 20 && (
          <button type="button" class="button" disabled={locked} onClick={() => start({ kind: 'submit' })}>
            <Icon name="git-branch" />
            {tx('合并路线', 'Merge routes')}
          </button>
        )}
        {version < 20 && routes.length < 40 ? (
          <button type="button" class="button primary" disabled={locked} onClick={() => start({ kind: 'propose' })}>
            <Icon name="plus" />
            {tx('提出路线', 'Propose route')}
          </button>
        ) : (
          <span class="team-muted">{tx('已达路线或版本上限', 'Route or version limit reached')}</span>
        )}
      </div>
      {notice && (
        <div class="der-notice" role="status">
          {notice}
        </div>
      )}
      {!current.length && !draft && (
        <div class="der-empty">
          <Icon name="route" />
          {tx(
            '从一个关键估计、反例或新思路开始。组员可以逐条质疑，负责人整理后提交证明。',
            'Start with an estimate, counterexample or idea. Members can question each route before the lead submits a proof.',
          )}
        </div>
      )}
      {!draft?.inline && draftEditor}
      <div class="der-grid">
        {current.map(route => (
          <article
            id={'derivation-' + route.number}
            class={'der-card ' + (clear(route) ? 'ready' : 'pending')}
            key={route.number}
            tabIndex={-1}
          >
            <div class="der-byline">
              <strong>R{route.number}</strong>
              <bdi>{route.author.name}</bdi>
              <span>{state(route)}</span>
            </div>
            <h4>{route.title}</h4>
            {route.continuation && (
              <div class="route-origin">
                <button
                  type="button"
                  class="community-link"
                  disabled={locked}
                  onClick={() => chooseView('draft', route.number)}
                >
                  <Icon name="git-branch" />
                  {tx('接续自 ', 'Continued from ')}R{route.continuation.route} ·{' '}
                  <bdi>{routes[route.continuation.route - 1]?.author.name}</bdi>
                </button>
                <div>{route.continuation.summary}</div>
              </div>
            )}
            <div class="der-body">
              <RichProse text={route.body} />
            </div>
            {exchange(route)}
            {route.author.id !== me.id && route.challenges.length < 20 && (
              <button
                type="button"
                class="community-link"
                disabled={locked}
                onClick={() => start({ kind: 'challenge', route: route.number })}
              >
                <Icon name="message-square" />
                {tx('提出质疑', 'Question this route')}
              </button>
            )}
          </article>
        ))}
      </div>
      {!!history.length && (
        <div class="der-history">
          <strong>
            {tx('历史路线', 'Route history')} · {history.length}
          </strong>
          {history
            .slice()
            .reverse()
            .map(route => {
              const accepted = versions[route.base]?.routes?.includes(route.number);
              return (
                <details key={route.number}>
                  <summary>
                    R{route.number} · {route.title} · <bdi>{route.author.name}</bdi>{' '}
                    <span>
                      {accepted
                        ? tx('并入 v', 'Merged into v') + (route.base + 1)
                        : versionName(route.base) + ' · ' + tx('未采用', 'Not used')}
                    </span>
                  </summary>
                  <RichProse text={route.body} />
                  {exchange(route, true)}
                </details>
              );
            })}
        </div>
      )}
    </section>
  );
}
