import { useState } from 'preact/hooks';
import type { ReadingDeclaration } from './readingGuide';
import { Rich } from './richText';
import { locale } from '../i18nLocale';
import type { ResearchFeedback } from '../researchProjectTypes';
import { localLemmas } from './p057Reading';
import { ReaderComposer } from './ReaderComposer';
import { ExerciseActions } from './ReaderGuide';
import { FirstCheck } from './GuideDraftEditor';
import {
  openWork,
  workLabel,
  type Work,
  type CandidateKey,
  type Subproblem,
  type Contribution,
  type ReaderAttempt,
} from './readerThreads';

const en = locale === 'en';
const tr = (zh: string, english: string) => (en ? english : zh);

// Proposed intermediate claims, scoped to the published P057 version.
const candidates: Record<
  CandidateKey,
  {
    summary: string;
    context: string;
    given: string;
    goal: string;
    check: string;
    lines: number[];
    step: 'boundary' | 'gap';
  }
> = {
  'lemma-shortfall': {
    summary: tr(
      '只把一个目标的需求减一，能否找到恰好用满预算的配置？',
      'Can reducing one target by one chip give a placement that uses the exact budget?',
    ),
    context: tr(
      '草稿想在一个点上补一枚就能满足全部要求。为此，先要找到一种摆法，让其余目标都能达到，唯独选中的 x 差一枚。这正是 oneSlack 要用的短缺条件。',
      'The draft repairs a shortfall by adding one chip. It first needs a layout that meets all demands except at a chosen x, where it falls exactly one short. This is the gap assumed by oneSlack.',
    ),
    given: tr(
      '给定有限非空连通无自环多重图，预算 L 为非负整数。w(v) 是选中 v 时要送到那里的筹码数。若有同一种初始摆法，总数至多 L，每个目标都可分别满足，称 w 可行。假设 w 不可行，但逐点降低需求、且至少一处严格降低后，任何这样的非负整数需求都可行。',
      'Fix a finite nonempty connected loopless multigraph and a nonnegative integer budget L. The demand w(v) is how many chips v needs when selected. A vector w is feasible if one effective starting placement of at most L chips meets each target separately. Assume w is infeasible but every strictly smaller nonnegative integer vector in the coordinatewise order is feasible.',
    ),
    goal: tr(
      '对每个 w(x) > 0 的 x，能否找到初始有效除子 D，总数恰为 L，能满足其余所有目标，并且在 x 能达到 w(x) − 1 却达不到 w(x)？',
      'For each x with w(x) > 0, is there an effective placement D of exactly L chips meeting all other targets, reaching w(x) − 1 at x but unable to reach w(x)?',
    ),
    check: tr(
      '比如 w(x) = 2，先分清两件事。能送到一枚，需要给出一种走法。送不到两枚，需要排除所有走法。请说明你的论证分别覆盖了哪一项，以及怎样处理“至多 L”与“恰好 L”。',
      'For w(x) = 2, reaching one chip needs a witness. Ruling out two requires excluding every possible firing plan. State which part your argument covers and how it treats “at most L” versus “exactly L”.',
    ),
    lines: [149, 157],
    step: 'boundary',
  },
  'lemma-overlap': {
    summary: tr(
      '两个标记点有共同邻点时，两处节省量还能相加吗？',
      'Do local savings still add when two marked vertices share a neighbor?',
    ),
    context: tr(
      '每个普通点要预留多少筹码，由最难应付的目标决定。两个标记点各自多存一点，都可能让同一个邻点少备筹码。把两次节省直接相加时，需要查清同一份余量会不会被算了两次。',
      'The most demanding target determines the reserve at each ordinary vertex. Adding chips at either mark might reduce the reserve at the same neighbor. Could adding both savings count the same reduction twice?',
    ),
    given: tr(
      '固定各目标的发放方案。选两个不同的标记点 i、j，它们的普通邻点集合恰好共享一个点。给 i 多存 a 枚，给 j 多存 b 枚，a 和 b 各取 1 或 2。总成本包括标记点的存量和普通点的预留量。',
      'Keep the firing plans fixed. Distinct marks i and j share exactly one ordinary neighbor. Increase their deposits by a and b chips respectively, each in {1, 2}. Total cost includes both deposits at marks and reserves at ordinary vertices.',
    ),
    goal: tr(
      '同时调整两处时，总成本的降幅是否至少等于单独调整 i 与单独调整 j 时的降幅之和？草稿的 parallelDiscount 处理的是邻域互不相交的情形。',
      'When both marks change, is the drop in total cost at least the sum of the two separate drops? The draft’s parallelDiscount treats disjoint neighborhoods.',
    ),
    check: tr(
      '给出原始、只改 i、只改 j、同时改四种成本。尤其请标出共同邻点在每种情形下由哪个目标决定预留量。若找到了反例，附上边的重数、需求、存量与发放次数，别人就能复算。',
      'Report the costs before changes, after changing i alone, j alone and both. Identify the target determining the common neighbor’s reserve in each case. For a counterexample include edge multiplicities, demands, deposits and firing counts.',
    ),
    lines: [298, 320],
    step: 'gap',
  },
  'lemma-exchange': {
    summary: tr(
      '单点调整都省不下筹码时，联合调整两处能否省下一枚？',
      'Can changing two marks save a chip when every single-mark discount is zero?',
    ),
    context: tr(
      '在一个标记点上多存一枚，如果只让周围少备一枚，总成本仍然一样。这条引理问，能否让两个点配合，再换一套走法，真的把总成本降下来。',
      'If adding a chip at one mark saves only one chip among its neighbors, the total stays the same. Can changing two marks together and replanning the moves give a genuine reduction?',
    ),
    given: tr(
      '辅助预算为 L。考虑 oneSlack 给出的可行配置，总成本恰为 L + 1。至少有两个标记点，它们两两不相邻，在核心内度数都为 3，选作目标时各需两枚。固定走法时，每个标记点单独增存 0、1 或 2 枚的最佳净节省都为 0。',
      'Take a feasible placement as in oneSlack with total cost L + 1 for auxiliary budget L. There are at least two pairwise nonadjacent marks, each of degree three in the core and requiring two chips when targeted. Keeping the plans fixed, the best saving from adding zero, one or two chips at any single mark is zero.',
    ),
    goal: tr(
      '能否只改变至多两个标记点的存量，重新选择每个目标的发放方案，重新计算普通点的预留量，使总成本不超过 L 且每个目标仍可满足？',
      'Can we change deposits at at most two marks, replan the firings for each target and recompute the ordinary reserves so the total is at most L and every target remains feasible?',
    ),
    check: tr(
      '请列出调整前后的存量和总成本，逐一核对目标。若某个目标失败，写清是哪一个点余额不足。要否定这条候选引理，还要排除该实例中其余允许的双点调整。',
      'List deposits and total costs before and after, then check each target. If a plan fails, identify the vertex with a shortfall. A counterexample must also rule out the other allowed adjustments for that instance.',
    ),
    lines: [157, 244, 320],
    step: 'gap',
  },
};

type Lemma = {
  key: Work;
  title: string;
  summary: string;
  review?: boolean;
  step?: Work;
  source?: string;
  details?: string;
  lines?: number[];
};
export function lemmaList(p057: boolean, problems: Iterable<Subproblem>, outline: ReadingDeclaration[]) {
  const items: Lemma[] = [];
  if (p057) {
    for (const key of Object.keys(candidates) as CandidateKey[]) {
      const item = candidates[key];
      items.push({
        key,
        title: workLabel(key, en),
        summary: item.summary,
        details: [item.context, item.given, item.goal, item.check].join('\n'),
        lines: item.lines,
        step: item.step,
      });
    }
    for (const [line, title, summary] of localLemmas)
      items.push({ key: ('L' + line) as Work, title, summary, review: true });
  }
  for (const item of outline) {
    if (item.keyword !== 'lemma' || !item.sorry || item.target) continue;
    items.push({
      key: ('L' + item.line) as Work,
      title: item.qualifiedName,
      lines: [item.line],
      details: item.signature,
      summary:
        item.doc?.split('\n\n')[0] || tr('补全 Lean 引理的证明', 'Complete this Lean lemma') + ' · L' + item.line,
    });
  }
  for (const problem of problems)
    if (problem.lemma)
      items.push({ key: problem.key, title: problem.title, summary: problem.deliverable, source: problem.entry.id });
  return items;
}
function BillGuide({ overlap }: { overlap: boolean }) {
  return (
    <details class="lemma-explanation">
      <summary>
        {tr('逐项看存量、发放次数和总成本怎么算', 'How to calculate the deposits, firing counts and total cost')}
      </summary>
      <dl>
        <dt>{tr('哪些点相互影响？', 'Which vertices interact?')}</dt>
        <dd>
          {tr(
            '把标记点集合记作 Z，其余参与计算的普通点集合记作 U。m(v,u) 是两点间的边数，重边逐条计数。标记点 z 的 contact 是与它相连的普通点集合。',
            'Write Z for marks and U for ordinary vertices in the calculation. The multiplicity m(v,u) counts edges, including parallel edges. The contact set of mark z consists of its neighbors in U.',
          )}
        </dd>
        <dt>{tr('先算标记点可以发放几次', 'Compute how many times a mark can fire')}</dt>
        <dd>
          {tr(
            '选定目标 q，r(v) 是这次在 v 需要留下的筹码数。d(z) 是标记点 z 的初始存量，f(v) 是针对 q 的普通点净发放次数。标记点每发放一次送出三枚，草稿用下面的整数除法计算响应。',
            'Fix a target q. Let r(v) be the chips required at v this time, d(z) the deposit at mark z and f(v) the net firings of each ordinary vertex for q. A degree-three mark sends three chips per firing. The draft computes its response by integer division.',
          )}
        </dd>
        <dd class="chip-formula">
          s(z) = ⌊(d(z) + ∑<sub>u∈U</sub> m(z,u) f(u) − r(z)) / 3⌋
        </dd>
        <dt>{tr('再算普通点要预留几枚', 'Compute the reserve at an ordinary vertex')}</dt>
        <dd>
          {tr(
            '把目标所需加上净送出的筹码，就是普通点 v 针对 q 的需求。对所有 q 分别计算，取最大值作为 v 的预留量 bareCost。',
            'Add the chips needed at v to its net outgoing chips for q. Compute this for each q and take the maximum to obtain the reserve bareCost at v.',
          )}
        </dd>
        <dd class="chip-formula">
          r(v) + ∑<sub>u∈U</sub> m(v,u)(f(v) − f(u)) + ∑<sub>z∈Z</sub> m(v,z)(f(v) − s(z))
        </dd>
        <dt>{tr('最后比较总成本', 'Compare total costs')}</dt>
        <dd>
          {tr(
            'bill 是所有普通点的预留量之和加上标记点的存量之和。单点增存 a 枚时，saving 等于它的邻点少备的总数再减去 a。分别试增存 0、1、2 枚，最佳净节省记作 discount。',
            'The bill sums ordinary reserves and marked deposits. If a deposit increases by a, the net saving is the drop in its neighbors’ reserves minus a. The best net saving over increments 0, 1 and 2 is called discount.',
          )}
        </dd>
        {overlap && (
          <>
            <dt>{tr('把四种成本放在一起', 'Compare the four cases')}</dt>
            <dd>
              {tr(
                '用 C₀、Cᵢ、Cⱼ、Cᵢⱼ 分别表示原始、只改 i、只改 j、两处都改的成本。要检验的不等式为',
                'Let C₀, Cᵢ, Cⱼ and Cᵢⱼ be the costs originally, after adjusting i, after adjusting j and after adjusting both. The proposed inequality is',
              )}
            </dd>
            <dd class="chip-formula">C₀ − Cᵢⱼ ≥ (C₀ − Cᵢ) + (C₀ − Cⱼ).</dd>
          </>
        )}
      </dl>
    </details>
  );
}

const audit: Record<string, string> = {
  L157: tr(
    '检查投影把哪些点合并到核心 W，筹码总数是否保留。再分目标是 x 和目标不是 x 两种情况，核对补的一枚分别用在哪里。',
    'Check which vertices project to each core vertex and whether their totals are preserved. Trace the extra chip separately when x is the target and when another vertex is chosen.',
  ),
  L244: tr(
    '核对上界用了哪些条件，再找到排除成本 ≤ L 的假设 affordable。它在草稿中带否定号。请标出从上界得到等式时究竟用到了哪一步。',
    'Check the hypotheses for the upper bound. Locate affordable, the negated existence of a plan costing at most L, and identify where it turns the bound into equality.',
  ),
  L320: tr(
    '任选一个普通点，写出哪些标记点的存量会影响它的预留量。请找出证明中使用邻域互不相交的那一步，核对同一处节省是否只计了一次。',
    'Pick an ordinary vertex and list the marks whose deposits affect its reserve. Locate the use of disjoint contacts and check that each saving is counted once.',
  ),
};
function ReserveCheck({
  discuss,
  attempts,
}: {
  discuss: (text: string, question?: boolean) => void;
  attempts: ReaderAttempt[];
}) {
  const questions = [
    '用两组数字练习取最大值。只考虑目标甲和乙，每次从同一摆法开始。共同邻点 v 对甲、乙的需求从（3，2）变成（1，2）。调整前后，v 各要预留几枚筹码？',
    'Practice taking a maximum. Consider only targets A and B, each tested from the same starting placement. The requirements at their shared vertex v change from (3, 2) to (1, 2). How many chips must v reserve before and after the change?',
  ] as const;
  const question = questions[en ? 1 : 0];
  return (
    <>
      <strong>{tr('先算一个共同邻点', 'Start with one shared neighbor')}</strong>
      <FirstCheck
        question={question}
        hint={tr(
          '同一份预留量要能应付任一目标。先比较 3 和 2，再比较 1 和 2。',
          'The same reserve must cover either target. Compare 3 with 2, then 1 with 2.',
        )}
        report={tr(
          '写下两个最大值，标出各自由哪个目标决定。这样就能看出，单个目标的需求降了多少，和这个点实际省下多少，有什么区别。',
          'Give the two maxima and the target determining each. Compare the drop in one target’s requirement with the actual saving at v.',
        )}
      />
      <details class="lemma-explanation">
        <summary>{tr('核对我的计算', 'Check my calculation')}</summary>
        <p>
          {tr(
            '原来要备 max(3, 2) = 3 枚，由甲决定。调整后要备 max(1, 2) = 2 枚，由乙决定。甲少要两枚，乙仍需要两枚，所以 v 只省了一枚。',
            'Initially A sets the reserve at max(3, 2) = 3. After the change B sets it at max(1, 2) = 2. A needs two fewer chips, but B still needs two, so v saves just one chip.',
          )}
        </p>
        <p>
          {tr(
            '回到引理，还要从同一张图和固定的发放方案算出四组需求，并计入标记点新增的筹码。',
            'For the lemma, compute the four sets of requirements from the same graph and fixed firing plans, and include the additional chips deposited at the marks.',
          )}
        </p>
      </details>
      <ExerciseActions questions={questions} attempts={attempts} discuss={discuss} />
    </>
  );
}

export function LemmaDetail({
  lemma,
  discuss,
  attempts,
}: {
  lemma: Lemma;
  attempts: ReaderAttempt[];
  discuss: (text: string, question?: boolean) => void;
}) {
  if (lemma.review)
    return (
      <div class="road-detail">
        <strong>{tr('已有推导的结论', 'Existing conditional result')}</strong>
        <p>{lemma.summary}</p>
        <div class="road-need">
          <strong>{tr('建议先核对', 'Where to check first')}</strong>
          <p>{audit[lemma.key]}</p>
        </div>
        <p>
          {tr(
            '可以贴出相关行号和检查意见，或把局部推导提取成独立的 Lean 引理。',
            'Post your findings with line references or extract the local argument as a standalone Lean lemma.',
          )}
        </p>
        <div class="reader-links">
          <a href="#guide">{tr('筹码规则图解', 'Chip-firing walkthrough')}</a>
          <a href="#gap">{tr('推导背景', 'Context for the derivation')}</a>
        </div>
      </div>
    );
  if (!Object.hasOwn(candidates, lemma.key)) return null;
  const item = candidates[lemma.key as CandidateKey];
  return (
    <div class="road-detail">
      <p class="lemma-question">{item.summary}</p>
      <p>{item.context}</p>
      {lemma.key === 'lemma-overlap' && <ReserveCheck discuss={discuss} attempts={attempts} />}
      <strong>{tr('候选引理 · 假设', 'Candidate lemma · Assumptions')}</strong>
      <p>{item.given}</p>
      {lemma.key !== 'lemma-shortfall' && <BillGuide overlap={lemma.key === 'lemma-overlap'} />}
      <div class="road-need">
        <strong>{tr('要验证的结论', 'Claim to check')}</strong>
        <p>{item.goal}</p>
      </div>
      <strong>
        {lemma.key === 'lemma-overlap'
          ? tr('怎样核对完整引理？', 'How do I check the full lemma?')
          : tr('可以从这里入手', 'Where to start')}
      </strong>
      <p>{item.check}</p>
      <div class="reader-links">
        <a href="#guide">{tr('筹码规则图解', 'Chip-firing walkthrough')}</a>
        <a href="#gap">{tr('为什么是 L + 1？', 'Why L + 1?')}</a>
        {item.lines.map(n => (
          <a key={n} href={'#L' + n}>
            Main.lean · L{n}
          </a>
        ))}
        <a href={'#work-' + item.step}>{tr('对应研究步骤', 'Related step')} →</a>
      </div>
    </div>
  );
}

// Use the same author-scoped starts and handoffs as the discussion for this work item.
export function lemmaStatus(rows: Contribution[], key: Work) {
  const activity = rows.filter(r => r.key === key);
  const people = openWork(activity).map(r => r.entry.author.displayName);
  const result = activity.some(r => r.action === 'result');
  if (result) return tr('结果待复核', 'For review');
  if (people.length) return people.join(', ') + tr(' 在做', ' working');
  return '';
}

type ListProps = {
  lemmas: Lemma[];
  rows: Contribution[];
  projectId: string;
  versionId: string;
  permalink: string;
  published: (item: ResearchFeedback) => void;
  update: () => Promise<void>;
  busy: boolean;
  posted: string;
  proposing: boolean;
  propose: () => void;
};
export function ReaderLemmas({
  lemmas,
  rows,
  projectId,
  versionId,
  permalink,
  published,
  update,
  busy,
  posted,
  proposing,
  propose,
}: ListProps) {
  const [claim, setClaim] = useState<Work>();
  const started = rows.find(row => row.entry.id === posted && row.action === 'start');
  const claimed = lemmas.find(item => item.key === started?.key);
  const entries = lemmas.map(item => ({ item, status: lemmaStatus(rows, item.key) }));
  const available = entries.filter(e => !e.item.review && !e.status);
  const taken = entries.filter(e => !e.item.review && e.status);
  const reviews = entries.filter(e => e.item.review);
  function row({ item, status }: (typeof entries)[number]) {
    const href = '#work-' + item.key;
    const expanded = claim === item.key && !status;
    const label = item.review ? tr('认领复核', 'Review') : tr('认领', 'Claim');
    return (
      <div key={item.key} class="lemma-row">
        <a class="lemma-info" href={href}>
          <strong>
            {item.title}{' '}
            <span class="lemma-read">{item.source ? tr('查看详情', 'Details') : tr('看讲解', 'Explanation')} →</span>
          </strong>
          <span>
            <Rich text={item.summary} inline />
          </span>
        </a>
        {status ? (
          <a class="lemma-status" href={href}>
            {status} →
          </a>
        ) : (
          <button
            class="lemma-claim"
            type="button"
            aria-label={(expanded ? tr('取消', 'Cancel') : label) + ' · ' + item.title}
            aria-expanded={expanded}
            onClick={() => {
              setClaim(expanded ? undefined : item.key);
              if (!expanded) void update();
            }}
          >
            {expanded ? tr('取消', 'Cancel') : label}
          </button>
        )}
        {expanded && (
          <ReaderComposer
            key={item.key}
            work={item.key}
            projectId={projectId}
            versionId={versionId}
            source={item.source}
            subject={item.title}
            url={permalink + href}
            hint=""
            intent={{ action: 'start', claim: true }}
            done={entry => {
              setClaim(undefined);
              if (entry) published(entry);
            }}
          />
        )}
      </div>
    );
  }
  return (
    <div class="reader-lemmas">
      <div class="work-bar">
        <h2>
          {tr('可认领的引理', 'Open lemmas')} · {available.length}
        </h2>
        <button type="button" aria-expanded={proposing} onClick={propose}>
          {proposing ? tr('收起提议', 'Cancel proposal') : tr('＋ 提出引理', '+ Propose a lemma')}
        </button>
        {entries.length > 0 && (
          <button type="button" disabled={busy} onClick={() => void update()}>
            {busy ? tr('刷新中…', 'Refreshing…') : tr('刷新状态', 'Refresh status')}
          </button>
        )}
      </div>
      {claimed && (
        <p role="status">
          <a href={'#work-' + claimed.key}>
            {tr('已认领', 'Claimed')} · {claimed.title} →
          </a>
        </p>
      )}
      {available.map(row)}
      {!available.length && !proposing && (
        <p>
          {!entries.length
            ? tr(
                '把一个能推动主命题的小结论写成引理，邀请别人认领。',
                'Propose a smaller claim that would help the main question and invite someone to prove it.',
              )
            : tr('当前没有待认领的候选引理。', 'No candidate lemmas are currently available.')}
        </p>
      )}
      {taken.length > 0 && (
        <div class="lemma-taken">
          <h3>{tr('进行中与待复核', 'In progress and for review')}</h3>
          {taken.map(row)}
        </div>
      )}
      {reviews.length > 0 && (
        <details>
          <summary>
            {tr('复核已有的条件引理', 'Check existing conditional lemmas')} · {reviews.length}
          </summary>
          {reviews.map(row)}
        </details>
      )}
    </div>
  );
}
