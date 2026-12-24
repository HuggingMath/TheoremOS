import { locale } from '../i18nLocale';
import {
  openWork,
  actions,
  type subproblemProgress,
  workLabel,
  isProblemKey,
  type Contribution,
  type Subproblem,
  type ProblemKey,
  type Work,
} from './readerThreads';
import { Rich, RichProse } from './richText';
import type { ReadingDeclaration } from './readingGuide';

const en = locale === 'en';
const tr = (zh: string, english: string) => (en ? english : zh);

// The two arguments are alternatives. Checks on an example or a Lean line are supporting work.
export const routes = {
  boundary: {
    title: tr('定位多出的一枚筹码', 'Locate the extra chip'),
    status: tr('有条件推导', 'Conditional argument'),
    summary: tr('投影后补一枚，成本恰为 L + 1。', 'The projected placement costs L + 1.'),
    current: tr(
      '假设预算 L 内无解，且已知只在一个目标上差一枚。oneSlack 补足这枚筹码，tightBill 在相应条件下给出成本等式。',
      'Assume the budget L is infeasible and a placement is short by one chip at a single target. Under the stated hypotheses, oneSlack repairs the shortfall and tightBill gives the cost identity.',
    ),
    need: tr(
      '列出投影、目标集与短缺配置的假设，说明哪些能从原图推出，哪些仍需额外引理。',
      'List the hypotheses on the projection, targets and deficient placement. Identify which follow from the graph and which need additional lemmas.',
    ),
    evidence: [157, 244],
  },
  gap: {
    title: tr('省下最后一枚筹码', 'Save one chip'),
    status: tr('关键缺口', 'Open step'),
    summary: tr('把成本降到 L，同时保住每个目标。', 'Reach L while keeping every target feasible.'),
    current: tr(
      '固定发放向量时，邻域互不相交的标记点可以合并各处的节省量，但每一处都可能省不下一枚。',
      'For fixed firing vectors, savings at disjoint marked neighborhoods add. All individual savings may be zero.',
    ),
    need: tr(
      '联合调整两个标记点的存量与发放向量。给出使总成本严格下降的充分条件，并检查无解分支能否保证这些条件。',
      'Adjust two marked vertices and the firing vectors together. Give sufficient conditions for a strict cost decrease and check that the infeasible branch guarantees them.',
    ),
    evidence: [320],
  },
  lift: {
    title: tr('把构造推回任意原图', 'Lift to every graph'),
    status: tr('待证明', 'Open'),
    summary: tr('同一个初始除子 D 要覆盖所有顶点。', 'One initial divisor D must cover all vertices.'),
    current: tr(
      '前两步讨论带标记的辅助问题。主命题要求对任意给定的原图构造一个度数受限的有效除子。',
      'The preceding steps concern a marked auxiliary problem. The theorem requires an effective divisor of bounded degree for every input graph.',
    ),
    need: tr(
      '证明归约覆盖所有情形，处理不满足局部交换条件的分支，并将辅助结论还原为同一个 D 对每个目标 q 都存在相应的有效等价除子。',
      'Justify the reduction in every case, handle graphs outside the exchange hypotheses and recover one D with an effective equivalent reaching each target q.',
    ),
    evidence: [538, 543],
  },
  scan: {
    title: tr('扩展两遍扫描的搜索', 'Extend the two-pass search'),
    status: tr('已有实验', 'Experiments'),
    summary: tr('360 个实例均有配置通过筛选。', 'All 360 trials had a surviving placement.'),
    current: tr(
      '已试的加弦细分环图都留下了候选配置。公共阈值和扫描稳定性的推导各带有前提。',
      'Each tested subdivided cycle with chords retained a candidate. The common-threshold and stabilization arguments are conditional.',
    ),
    need: tr(
      '给出新图族、标记集 M 和端点 a、b，记录两种端点顺序下所有候选配置的检查结果。两种顺序都失败只说明这套筛选方法遇到障碍。',
      'Provide a new family, marks M and endpoints a, b. Record every candidate in both orders. Failure in both orders only obstructs this filter.',
    ),
    evidence: [398, 459],
  },
  exhaust: {
    title: tr('排除预算内全部除子', 'Exclude every divisor within budget'),
    status: tr('反例所需', 'Required for a counterexample'),
    summary: tr('给出一张图，逐一排除所有合格的 D。', 'Find a graph where every eligible D fails.'),
    current: tr(
      '候选图可以来自扫描，也可以独立提出。要先核对有限、非空、连通、无自环等条件，并按重数计算圈秩。',
      'A candidate may come from the search or another source. Check finiteness, nonemptiness, connectivity and absence of loops. Count edges with multiplicity.',
    ),
    need: tr(
      '给出一张符合条件的 G，证明对每个度数不超过 ⌊(g + 3) / 2⌋ 的有效 D，都存在一个它无法覆盖的 q。说明论证或枚举为何穷尽所有 D。',
      'Exhibit an admissible G and show that every effective D of degree at most ⌊(g + 3) / 2⌋ misses some target q. Justify the completeness of the argument or enumeration.',
    ),
    evidence: [538],
  },
};
const forward = ['boundary', 'gap', 'lift'] as const;
const reverse = ['scan', 'exhaust'] as const;
type Step = keyof typeof routes;
export function isStep(work: Work): work is Step {
  return Object.hasOwn(routes, work);
}
type Problems = Map<ProblemKey, Subproblem>;
export function labelFor(work: Work, problems: Problems) {
  if (isProblemKey(work)) return problems.get(work)?.title ?? workLabel(work, en);
  return isStep(work) ? routes[work].title : workLabel(work, en);
}

export function StepDetail({ work }: { work: Step }) {
  const step = routes[work];
  const path: readonly Step[] = work === 'scan' || work === 'exhaust' ? reverse : forward;
  const position = path.indexOf(work);
  const previous = path[position - 1];
  const next = path[position + 1];
  return (
    <div class="road-detail">
      {(work === 'boundary' || work === 'gap') && (
        <p>
          {tr(
            '标记集 Z 中的目标各需两枚筹码，其余指定目标各需一枚。辅助预算 L = ⌊(g + 3 + |Z|) / 2⌋。',
            'Targets in the marked set Z need two chips each. Other designated targets need one each. The auxiliary budget is L = ⌊(g + 3 + |Z|) / 2⌋.',
          )}
        </p>
      )}
      <p>{step.current}</p>
      <div class="road-need">
        <strong>{tr('还需要什么', 'What remains')}</strong>
        <p>{step.need}</p>
      </div>
      <div class="reader-links">
        {step.evidence.map(n => (
          <a key={n} href={'#L' + n}>
            Main.lean · L{n}
          </a>
        ))}
        {(work === 'gap' || work === 'boundary') && <a href="#gap">{tr('为什么是 L + 1？', 'Why L + 1?')}</a>}
        {work === 'boundary' && <a href="#work-lemma-shortfall">{tr('单目标短缺引理', 'Single-target shortfall')}</a>}
        {work === 'gap' && (
          <>
            <a href="#work-lemma-overlap">{tr('重叠邻域的节省量', 'Overlapping neighborhoods')}</a>
            <a href="#work-lemma-exchange">{tr('双点交换引理', 'Two-mark exchange')}</a>
          </>
        )}
        {work === 'scan' && <a href="#example">{tr('实验记录', 'Experiments')}</a>}
      </div>
      <div class="work-bar road-neighbors">
        {previous && <a href={'#work-' + previous}>← {routes[previous].title}</a>}
        {next ? (
          <a href={'#work-' + next}>{routes[next].title} →</a>
        ) : (
          <a href="#claim">{tr('对照主命题', 'Compare with the statement')} →</a>
        )}
      </div>
    </div>
  );
}

type Progress = ReturnType<typeof subproblemProgress>;
function Descendants({ progress, work }: { progress: Progress; work: Work }) {
  const status = progress.get(work);
  if (!status) return null;
  const labels = [status.count + tr(' 个子问题', status.count === 1 ? ' subproblem' : ' subproblems')];
  if (status.active) labels.push(status.active + tr(' 个进行中', ' in progress'));
  if (status.review) labels.push(status.review + tr(' 个待复核', ' for review'));
  return <small>{labels.join(' · ')}</small>;
}

export function ResearchRoadmap({ rows, progress }: { rows: Contribution[]; progress: Progress }) {
  function column(title: string, steps: readonly Step[]) {
    return (
      <div class="road-path">
        <h3>{title}</h3>
        <ol>
          {steps.map(key => {
            const step = routes[key];
            const activity = rows.filter(row => row.key === key);
            const pending = openWork(activity);
            const latest = activity.at(-1);
            return (
              <li key={key} class={key === 'gap' || key === 'exhaust' ? 'road-critical' : ''}>
                <a href={'#work-' + key}>
                  <span class="road-stage">{step.status}</span>
                  <strong>
                    {step.title} <span aria-hidden="true">→</span>
                  </strong>
                  <span>{step.summary}</span>
                  {pending.length > 0 ? (
                    <small>
                      {pending.map(r => r.entry.author.displayName).join(', ')}
                      {tr(' 在做', ' working')}
                    </small>
                  ) : (
                    latest && (
                      <small>
                        {latest.action === 'result'
                          ? tr('有结果待复核', 'Result to review')
                          : activity.length + tr(' 条进展', ' updates')}
                      </small>
                    )
                  )}
                  <Descendants progress={progress} work={key} />
                </a>
              </li>
            );
          })}
        </ol>
      </div>
    );
  }
  return (
    <div class="road-map">
      <a class="road-goal" href="#claim">
        <strong>{tr('主命题', 'Conjecture')}</strong>
        <span>gon(G) ≤ ⌊(g + 3) / 2⌋</span>
        <span>{tr('未解决', 'Open')} ↓</span>
      </a>
      <div class="road-branches">
        {column(tr('正向 · 对任意图构造除子', 'Proof · Construct a divisor for every graph'), forward)}
        {column(tr('反向 · 找到一张反例图', 'Disproof · Find one counterexample'), reverse)}
      </div>
      <div class="road-checks">{tr('可并行核查', 'Independent checks')}</div>
    </div>
  );
}

export function VersionRoadmap({
  outline,
  rows,
  problems,
}: {
  outline: ReadingDeclaration[];
  rows: Contribution[];
  problems: Problems;
}) {
  const gaps = outline.filter(item => item.sorry && item.kind === 'theorem');
  const recent = new Map<Work, Contribution>();
  for (const row of rows) {
    if (row.action === 'handoff' || row.action === 'result' || row.action === 'obstacle') recent.set(row.key, row);
    if (row.action === 'start' && recent.get(row.key)?.action === 'handoff') recent.delete(row.key);
  }
  const updates = [...recent.values()].reverse().slice(0, 3);
  return (
    <div id="gap" class="version-road">
      {!!updates.length && (
        <div class="road-path">
          <h3>{tr('近期进展与卡点', 'Recent progress and obstacles')}</h3>
          <ol>
            {updates.map(row => (
              <li key={row.entry.id}>
                <a href={'#work-' + row.key}>
                  <small>
                    {labelFor(row.key, problems)} · {row.entry.author.displayName} · {actions[row.action][en ? 1 : 0]}
                  </small>
                  <span class="road-excerpt">
                    <Rich text={row.body} inline />
                  </span>
                </a>
              </li>
            ))}
          </ol>
        </div>
      )}
      {gaps.length > 0 && (
        <div class="road-path">
          <h3>{tr('源码中留有占位符的步骤', 'Steps containing Lean placeholders')}</h3>
          <ol>
            {gaps.map(item => {
              const key: Work = `L${item.line}`;
              const people = openWork(rows.filter(row => row.key === key));
              return (
                <li key={key}>
                  <a href={'#work-' + key}>
                    <small>
                      {item.target ? tr('主目标', 'Target') : item.keyword} · {key}{' '}
                      {people.length > 0 &&
                        ' · ' + people.map(r => r.entry.author.displayName).join(', ') + tr(' 在做', ' working')}
                    </small>
                    <strong>{item.qualifiedName} →</strong>
                    {item.doc && (
                      <span class="road-excerpt">
                        <Rich text={item.doc} inline />
                      </span>
                    )}
                  </a>
                </li>
              );
            })}
          </ol>
        </div>
      )}
      {!gaps.length && !updates.length && !problems.size && (
        <p>
          {tr(
            '可以先给出一组满足条件的例子，指出从假设到结论最难的一步，再把这一步拆成子问题。',
            'Work through a case satisfying the assumptions. Identify the hardest implication and open it as a subproblem.',
          )}
        </p>
      )}
    </div>
  );
}

type ChildProps = { problems: Problems; rows: Contribution[]; progress: Progress; parent?: Work };
export function SubproblemList({ problems, rows, progress, parent }: ChildProps) {
  const shown = [...problems.values()].filter(p => !parent || p.parent === parent);
  if (!shown.length) return null;
  return (
    <div class="road-children">
      <h3>
        {tr('子问题', 'Subproblems')} · {shown.length}
      </h3>
      {shown.map(problem => {
        const activity = rows.filter(r => r.key === problem.key);
        const working = openWork(activity);
        const result = activity.some(r => r.action === 'result');
        const status = working.length
          ? working.map(r => r.entry.author.displayName).join(', ') + tr(' 在做', ' working')
          : result
            ? tr('结果待复核', 'For review')
            : tr('可接手', 'Open');
        return (
          <a class="work-choice" key={problem.key} href={'#work-' + problem.key}>
            <div>
              {!parent && <small>{labelFor(problem.parent, problems)} › </small>}
              <strong>{problem.title}</strong>
              <div class="road-excerpt">
                <Rich text={problem.deliverable} inline />
              </div>
              <Descendants progress={progress} work={problem.key} />
            </div>
            <span>{status}</span>
            <b aria-hidden="true">→</b>
          </a>
        );
      })}
    </div>
  );
}

export function SubproblemDetail({ problem, problems }: { problem: Subproblem; problems: Problems }) {
  const trail: Work[] = [];
  let ancestor: Work | undefined = problem.parent;
  // Parents are already public, earlier records from this version.
  while (ancestor) {
    trail.push(ancestor);
    ancestor = isProblemKey(ancestor) ? problems.get(ancestor)?.parent : undefined;
  }
  return (
    <div class="road-detail">
      <div class="reader-links">
        {trail.reverse().map(item => (
          <a key={item} href={'#work-' + item}>
            ← {labelFor(item, problems)}
          </a>
        ))}
      </div>
      <p class="road-by">
        {tr('提出者', 'Proposed by')} · {problem.entry.author.displayName}
      </p>
      <RichProse text={problem.question} />
      <div class="road-need">
        <strong>{tr('完成条件', 'Expected result')}</strong>
        <RichProse text={problem.deliverable} />
      </div>
    </div>
  );
}
