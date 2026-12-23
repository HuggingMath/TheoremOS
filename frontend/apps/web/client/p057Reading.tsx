import { locale } from '../i18nLocale';
import { ExampleGraph } from './p057Materials';
import type { ParticipationTopic } from './theoremParticipation';

const en = locale === 'en';
const tr = (zh: string, english: string) => (en ? english : zh);

export function Conjecture() {
  return (
    <>
      <p>
        {tr(
          '把所有能应付任意目标的初始摆法放在一起，筹码总数最少的那一种用了几枚？这个最小值记作 gon(G)。刚才的摆法说明，三角图的 gon(G) 至多是 2。',
          'Among the starting placements that work for every target, how few chips can we use? Call this minimum gon(G). Our placement shows that gon(G) is at most two on a triangle.',
        )}
      </p>
      <p>
        {tr(
          'Baker 猜想用一个数来估计这个最小值。把图的边数减去顶点数，再加 1，就得到圈秩 g。比如三角图有 3 条边、3 个点，所以 g = 3 − 3 + 1 = 1。',
          'Baker proposed a bound in terms of the genus g. Count the edges, subtract the number of vertices and add one. The triangle has three edges and three vertices, so g = 3 − 3 + 1 = 1.',
        )}
      </p>
      <p>
        {tr(
          '对每张有限、非空、连通且没有自环的图，猜想给出的上界如下。两点间允许有多条边，计数时每条都算。',
          'The conjecture applies to every finite, nonempty, connected graph without loops. Parallel edges are allowed and counted separately.',
        )}
      </p>
      <div class="reader-equation">
        <math
          display="block"
          aria-label={tr(
            '图的 gonality 不超过 g 加三之和除以二再向下取整',
            'The gonality of G is at most the floor of the quantity g plus three divided by two',
          )}
        >
          <mrow>
            <mrow>
              <mi mathvariant="normal">gon</mi>
              <mo>(</mo>
              <mi>G</mi>
              <mo>)</mo>
            </mrow>
            <mo>≤</mo>
            <mo>⌊</mo>
            <mfrac>
              <mrow>
                <mi>g</mi>
                <mo>+</mo>
                <mn>3</mn>
              </mrow>
              <mn>2</mn>
            </mfrac>
            <mo>⌋</mo>
            <mo>.</mo>
          </mrow>
        </math>
      </div>
      <p>
        {tr(
          '外面的括号表示向下取整。代入三角图的 g = 1，得到 (1 + 3) / 2 = 2。上面的两枚筹码正好落在这个预算内。三角图只要检查三个目标。换到下面这张有 38 个点的图，怎样检查一种摆法能否照顾每一个点？',
          'The brackets round down. With g = 1 the budget is (1 + 3) / 2 = 2, exactly what we used. The triangle has just three possible targets. On the 38-vertex graph below, how can we check that one placement within its budget works for every target?',
        )}
      </p>
      <details>
        <summary>{tr('怎样用除子写出这条规则？', 'How does this translate into divisors?')}</summary>
        <p>
          {tr(
            '除子 D 给每个顶点 v 指定整数 D(v)，表示该点的筹码数。有效是指每个 D(v) ≥ 0，度数是所有顶点筹码数的总和。',
            'A divisor D assigns an integer chip count D(v) to each vertex v. It is effective if every D(v) ≥ 0. Its degree is the sum of the chip counts.',
          )}
        </p>
        <p>
          {tr(
            '顶点发放一次，就沿每条关联边给邻点一枚筹码，重边逐条计数。两个除子的差若是这些发放向量的整数线性组合，就称它们线性等价，记为 ∼。',
            'Firing a vertex sends one chip along each incident edge, counting parallel edges separately. Two divisors are linearly equivalent (∼) if their difference is an integer linear combination of firing vectors.',
          )}
        </p>
        <p>
          {tr(
            '用 f(v) 表示点 v 的净发放次数，m(v,u) 表示两点之间的边数。点 v 从 u 收到 m(v,u)f(u) 枚，又沿这些边送出 m(v,u)f(v) 枚，因此最终余额为',
            'Let f(v) count net firings and m(v,u) count the edges between two vertices. Vertex v receives m(v,u)f(u) from u and sends m(v,u)f(v) back along those edges. Its final balance is',
          )}
        </p>
        <p class="chip-formula">
          E(v) = D(v) + ∑<sub>u</sub> m(v,u) · (f(u) − f(v)).
        </p>
        <p>
          {tr(
            '先选定一个有效除子 D。对任意顶点 q，如果都能找到一个与 D 线性等价的有效除子 E，使 E(q) ≥ 1，就称 D 的秩至少为 1。这样的 D 的最小度数就是 gon(G)。',
            'Fix an effective divisor D. It has rank at least one if for each vertex q some effective E equivalent to D satisfies E(q) ≥ 1. The minimum degree of such a D is gon(G).',
          )}
        </p>
        <a href="#L69">{tr('核对 Lean 定义', 'Read the Lean definitions')} · Main.lean 69–124</a>
      </details>
    </>
  );
}

export function P057Progress({ topics }: { topics: ParticipationTopic[] }) {
  const construction = topics.find(t => t.focus === 'construction');
  return (
    <section id="gap">
      <h2>{tr('证明卡在哪里？', 'Where does the argument get stuck?')}</h2>
      <p>
        {tr(
          '即使把 38 个目标全部核对完，也只说明这张图用六枚就够。猜想还要求我们对任意一张满足条件的图，找到一套预算内的初始摆法。怎样从已经会处理的小图出发，构造出大图的摆法？',
          'Checking all 38 targets would show that six chips suffice for this graph. The conjecture asks for a placement within budget on every eligible graph. Could we build a placement for a larger graph from one we already know how to handle?',
        )}
      </p>
      <p>
        {tr(
          '草稿尝试把大图缩小，先解决小图上的摆放问题，再把摆法还原到原图。小图上的要求更高。有些点被标了出来，轮到它们当目标时，需要拿到两枚筹码。',
          'The draft proposes shrinking the graph, finding a placement on the smaller graph and lifting it back. On the smaller graph some vertices are marked. A marked vertex needs two chips when it is the target.',
        )}
      </p>
      <p>
        {tr(
          '假设有一种摆法，用完了小图的预算。选其他点都能达到要求，唯独选中标记点 x 时，怎么走都只能凑到一枚。如果开局就在 x 多放一枚，原来的走法就够了，可总数也超出预算一枚。',
          'Suppose a placement uses the entire budget. Every other target can be met, but at one marked vertex x we can get only one chip. An extra chip at x makes the same moves work, at the cost of exceeding the budget by one.',
        )}
      </p>
      <div class="reader-gap">
        <strong>{tr('能把别处的一枚筹码挪给 x 吗？', 'Could we move a chip from somewhere else to x?')}</strong>
        <p>
          {tr(
            '回看 37 号点的走法。9 号开局有两枚，最后恰好归零。如果开局从 9 号挪走一枚，仍让 37 号以外的点各发放一次，9 号就只剩 1 − 4 + 1 + 1 = −1 枚。要让新摆法成立，得为 37 号另找走法，还要逐个检查其他目标。小图上的难处也在这里。',
            'Recall the plan for target 37. Vertex 9 starts with two chips and ends at zero. Move one of its starting chips elsewhere and repeat those firings. Vertex 9 now owes one chip. We would need a new plan for 37 and a check for every other target. The smaller graph presents the same difficulty.',
          )}
        </p>
        <p>
          {tr(
            '两个标记点共用一个邻点时，谁决定这个邻点要备几枚？先从两组数字算起。',
            'When two marks share a neighbor, what determines its reserve? Try comparing two pairs of numbers.',
          )}
        </p>
        <div class="reader-links">
          <a href="#work-lemma-overlap">{tr('试算共同邻点的预留量', 'Check the reserve at a shared neighbor')} →</a>
          {construction && <a href="#work-gap">{tr('讨论怎样调整摆法', 'Discuss a new placement')} →</a>}
        </div>
      </div>
      <p>
        {tr(
          '这里把“只差一枚”当作假设。要沿这条路线证明猜想，还得说明哪些图能这样缩小、这个假设何时成立，以及怎样把小图上的摆法还原。',
          'The one-chip shortfall is a hypothesis. This route still needs a justification of the reduction, conditions giving that shortfall and a way to lift the placement back to the original graph.',
        )}
      </p>
      <details>
        <summary>
          {tr('展开推导，核对预算和三个条件结论', 'Check the budget and the three conditional results')}
        </summary>
        <p>
          {tr(
            '把保留下来的顶点集记为 W，其中的标记点组成集合 Z。草稿给小图的预算是 L = ⌊(g + 3 + |Z|) / 2⌋。下面的 Lean 推导把 L 作为给定参数。',
            'Write W for the retained vertices and Z for the marked ones. The draft proposes L = ⌊(g + 3 + |Z|) / 2⌋. The Lean arguments below take L as a parameter.',
          )}
        </p>
        <dl class="chip-derivation">
          <dt>{tr('合并筹码后为什么还有 L 枚？', 'Why does pooling preserve L?')}</dt>
          <dd>
            {tr(
              '假设每个点都映到 W 中的一个点，W 中的点保持原位，每条边要么两端映到同一点，要么两端原本就在 W。把映到同一点的筹码合并，每枚恰好计数一次。若指定的 x 在 W 中且满足短缺假设，给 x 补一枚就得到总数为 L + 1 的方案。',
              'Map each vertex to W, fixing W. Each edge either collapses or already lies in W. Pool the chips at each image, counting every chip once. For a designated x in W under the shortfall hypothesis, adding one chip at x gives a plan of total cost L + 1.',
            )}{' '}
            <a href="#L157">oneSlack · L157</a>
          </dd>
          <dt>{tr('为什么取最大值？', 'Why take a maximum?')}</dt>
          <dd>
            {tr(
              '每次只检验一个目标。假设某个普通点应付甲的走法需要两枚，应付乙的走法需要一枚，同时备好 max(2, 1) = 2 枚就够。固定每个目标的走法后，对每个普通点这样取最大值，再把它们相加并计入标记点的筹码，得到总成本。',
              'Targets are tested separately. If an ordinary vertex needs two chips for plan A and one for plan B, then max(2, 1) = 2 chips suffice for both. Fix a plan per target, sum these maxima over unmarked vertices and add the deposits at the marks.',
            )}
          </dd>
          <dd>
            {tr(
              '若标记点的度数都是 3、彼此不相邻，并满足草稿中的其余条件，重算的成本至多为 L + 1。再假设任何方案都要超过 L 枚，成本是整数，就只剩 L + 1 这一种可能。',
              'If the marks have degree three, are pairwise nonadjacent and satisfy the other hypotheses, the recalculated cost is at most L + 1. Assume every plan costs more than L. The cost is an integer, so it must equal L + 1.',
            )}{' '}
            <a href="#L244">tightBill · L244</a>
          </dd>
          <dt>{tr('两处节省的筹码能相加吗？', 'When do two savings add?')}</dt>
          <dd>
            {tr(
              '固定走法时，若各标记点接触的普通点互不重叠，各处净节省量就能相加。若两个标记点共用一个邻点，改变两处存量后需要重算这个邻点的最大需求。',
              'For fixed plans the net savings add when the sets of ordinary neighbors are disjoint. If two marks share a neighbor, its maximum requirement must be recalculated after both adjustments.',
            )}{' '}
            <a href="#L320">parallelDiscount · L320</a>
          </dd>
        </dl>
        <div class="reader-links">
          <a href="#work-lemma-shortfall">{tr('核对短缺假设', 'Check the shortfall hypothesis')} →</a>
          <a href="#work-lemma-overlap">{tr('核对共同邻点', 'Check a shared neighbor')} →</a>
          <a href="#work-lemma-exchange">{tr('尝试同时调整两处', 'Try changing two marks')} →</a>
        </div>
      </details>
    </section>
  );
}

export function P057Example({ topics }: { topics: ParticipationTopic[] }) {
  const graph = topics.find(t => t.focus === 'graph');
  return (
    <section id="example">
      <h2>{tr('同样的六枚筹码，怎样应付不同的目标？', 'How can the same six chips serve different targets?')}</h2>
      <p>
        {tr(
          '这张图有 38 个点、47 条边，圈秩是 47 − 38 + 1 = 10。把 (10 + 3) / 2 向下取整，预算就是 6 枚。我们在 0 号和 9 号各放两枚，5 号和 6 号各放一枚。',
          'This graph has 38 vertices and 47 edges, giving genus 47 − 38 + 1 = 10. Rounding (10 + 3) / 2 down gives a budget of six chips. Put two each at 0 and 9, and one each at 5 and 6.',
        )}
      </p>
      <p>
        {tr(
          '37 号只有一个邻点 9，两点之间有两条边。9 号还连着 2 号和 10 号。先试着只让 9 号发放一次，看看谁会欠筹码。',
          'Vertex 37 has just one neighbor, 9, joined to it by two edges. Vertex 9 also touches 2 and 10. Try firing 9 alone. Does any vertex end up in debt?',
        )}
      </p>
      <ExampleGraph walkthrough />
      <h3>{tr('为什么可以让 9 号点变空？', 'Why can vertex 9 end up empty?')}</h3>
      <p>
        {tr(
          '如果目标是 9 号，开局那里就有两枚，所有点都可以不动。换成 37 号时，仍从同一摆法出发，让除 37 号以外的点各发放一次。9 号剩零枚，37 号收到两枚。其余点沿每条边送出一枚，也收回一枚。',
          'When 9 is the target it already has two chips, so nobody needs to fire. For target 37, start over and fire every vertex except 37 once. Vertex 9 ends with zero chips and 37 gets two. At each remaining vertex, every chip sent along an edge is matched by one coming back.',
        )}
      </p>
      <p>
        <strong>{tr('每次只指定一个目标。', 'We test one target at a time. ')}</strong>
        {tr(
          '初始摆法必须相同，发放次数可以随目标改变。要把这张图检查完，还要从这六枚筹码出发，为其余 36 个目标分别找到可行的走法。',
          'The starting placement stays fixed, while the firing counts may depend on the target. To finish checking this graph we still need plans for the other 36 targets, each starting from these six chips.',
        )}
      </p>
      <details>
        <summary>{tr('复算给 37 号送筹码的两种走法', 'Compare the two firing plans for vertex 37')}</summary>
        <p>
          {tr(
            '记 f(v) 为顶点 v 发放的次数。37 号起初为空，每条边从 9 号收到 f(9) 枚，送回 f(37) 枚。两条边合计，余额是 2 × (f(9) − f(37))。只让 9 号发放一次，或让 37 号以外的点各发放一次，都有 f(9) = 1、f(37) = 0。',
            'Write f(v) for the number of firings at v. Vertex 37 starts empty. On each of its two edges it receives f(9) chips and sends back f(37). Its balance is 2 × (f(9) − f(37)). Both plans have f(9) = 1 and f(37) = 0.',
          )}
        </p>
        <p>
          {tr(
            '两种走法的差别在 9 号。它要送出四枚。只让它发放时，余额是 2 − 4 = −2。其余点也发放、只有 37 号不动时，2 号和 10 号各送回一枚，9 号就有 2 − 4 + 1 + 1 = 0 枚。',
            'The difference is at 9. It sends out four chips, leaving 2 − 4 = −2 if it fires alone. When all vertices except 37 fire, 2 and 10 each send one back. Vertex 9 ends with 2 − 4 + 1 + 1 = 0.',
          )}
        </p>
      </details>
      <h3>{tr('换成 10 号点，第一步怎么算？', 'What changes if the target is 10?')}</h3>
      <p>
        {tr(
          '回到最初的六枚筹码。10 号起初为空，只和 9 号、3 号各连一条边。先写出它从两边收到的总数，再减去它送出的数量。你可以只交这一步的计算，或继续检查其他点的余额。',
          'Reset the six chips. Vertex 10 starts empty, with one edge to 9 and one to 3. Add what it receives and subtract what it sends. You can share this calculation or go on to check the other balances.',
        )}
      </p>
      <div class="reader-links">
        <a href="#work-q10">{tr('试算 10 号点', 'Try vertex 10')} →</a>
        <a href="#work-q37">{tr('讨论 37 号点', 'Discuss vertex 37')} →</a>
      </div>
      <details>
        <summary>{tr('这张图和反例搜索有什么关系？', 'How does this example relate to the search?')}</summary>
        <p>
          {tr(
            '实验记录称，这种初始摆法能应付这张图的所有目标。上面直接核对了其中两个。',
            'The experiment reports that this placement works for every target on the graph. The calculation above directly checks two of them.',
          )}
        </p>
        <p>
          {tr(
            '项目还用两遍扫描筛选了 360 个加弦细分环图实例。每个实例至少有一个候选摆法通过。即使某张图的全部候选都没通过，要把它作为反例，还得排除预算内的每一种摆法。',
            'The project also screened 360 instances of subdivided cycles with chords. At least one candidate passed the two-pass test on each. Even if every candidate failed on a graph, a counterexample would require ruling out every placement within budget.',
          )}
        </p>
        <details>
          <summary>{tr('两遍扫描分别在检查什么？', 'What do the two passes check?')}</summary>
          <p>
            {tr(
              '先固定一组候选筹码和两个端点，把其中一个端点当作根。扣掉目标的需求后，第一遍让所有欠款点同步向邻点收取筹码。选定目标和轮次，若根的余额已用尽或为负，就取另一端已收取的轮数作为阈值，否则阈值为零。',
              'Fix a candidate placement and two endpoints, with one endpoint as the root. Subtract the target demand. In the first pass, all vertices in debt borrow from their neighbors simultaneously. Choose a target and a round. If the root has no chips left or is in debt, use the other endpoint’s borrowing count as the threshold. Otherwise use zero.',
            )}
          </p>
          <p>
            {tr(
              '第二遍从头开始，可以换目标。另一端的收取轮数还没达到阈值时，要在那里多保留一枚。记录根是否也被迫收取，再交换两个端点的角色重复检查。',
              'Restart for the second pass, possibly with a new target. Until the other endpoint reaches the threshold, it must retain an extra chip. Record whether the root is forced to borrow, then swap the endpoint roles and repeat.',
            )}{' '}
            <a href="#work-scan">{tr('查看精确规则与实验记录', 'Read the exact rules and experiments')} →</a>
          </p>
        </details>
      </details>
      <details>
        <summary>{tr('展开图的构造', 'Graph construction')}</summary>
        <ol>
          <li>
            {tr(
              '把 1 至 6 按环排列。从奇数点到后继点画两条长 2 的路径，从偶数点到后继点画一条长 3 的路径。',
              'Arrange vertices 1 to 6 cyclically. Connect each odd vertex to its successor by two paths of length 2, and each even vertex to its successor by one path of length 3.',
            )}
          </li>
          <li>
            {tr(
              '每个环点再以长 4 的路径连到中心 0。所有路径的内部顶点互异。',
              'Connect each cycle vertex to the center 0 by a path of length 4. All paths have distinct internal vertices.',
            )}
          </li>
          <li>
            {tr(
              '从 2 到 3 的第一个内部顶点为 u = 9。加入新点 37，用两条平行边与 9 相连。',
              'The first internal vertex on the path from 2 to 3 is u = 9. Join the new vertex 37 to 9 by two parallel edges.',
            )}
          </li>
        </ol>
      </details>
      {graph && (
        <a class="reader-action" href="#work-graph">
          {tr('提交算例复核', 'Report a check')} →
        </a>
      )}
    </section>
  );
}

export const localLemmas = [
  [
    157,
    'oneSlack',
    tr(
      '假设在一个目标上恰差一枚，并给定投影。补一枚后得到核心上的可行配置。',
      'Given the projection and an exact one-chip shortfall, one extra chip gives a feasible placement on the core.',
    ),
  ],
  [
    244,
    'tightBill',
    tr(
      '在预算 L 内无解的假设下，成本等于 L + 1。',
      'The bill equals L + 1 under the assumption that budget L is infeasible.',
    ),
  ],
  [
    320,
    'parallelDiscount',
    tr(
      '固定发放向量且接触范围互不相交时，各处节省量可相加。',
      'For fixed firing scripts and disjoint contacts, local savings add.',
    ),
  ],
] as const;
export function ReviewNotes() {
  const statements = [
    ...localLemmas,
    [
      398,
      tr('公共阈值', 'Common threshold'),
      tr(
        '在两组方案满足可行性和阈值条件时，合并固定根点的方案。',
        'Combines root-pinned scripts subject to feasibility and threshold conditions.',
      ),
    ],
    [
      459,
      tr('扫描稳定性', 'Stabilization'),
      tr(
        '假设根点的发放向量分量始终非负，推出扫描最终稳定。',
        'The sweep stabilizes if the root coordinate never becomes negative.',
      ),
    ],
    [538, 'P057', tr('主命题。第 543 行仍留有 sorry。', 'The open target. Line 543 still contains sorry.')],
  ] as const;
  return (
    <>
      <p>
        {tr(
          '发布者记录的检查环境为 Lean 4.34.1 和 mathlib d13f23b723b8。前两个 example 的外层结论是 True，前三项是其中带假设的局部推导。后两个 example 给出了扫描的条件命题。',
          'The contributor reports checking with Lean 4.34.1 and mathlib d13f23b723b8. The first two examples have outer goal True. The first three entries below are conditional local derivations inside them. Two further examples give conditional results about the sweep.',
        )}
      </p>
      <div class="reader-evidence">
        {statements.map(([line, label, body]) => (
          <a key={line} href={'#L' + line}>
            <span>{label}</span>
            <span>{body}</span>
            <code>L{line} ↗</code>
          </a>
        ))}
      </div>
    </>
  );
}
export function References() {
  return (
    <section id="references">
      <h2>{tr('原文与出处', 'References')}</h2>
      <p>
        M. Baker.{' '}
        <a href="https://doi.org/10.2140/ant.2008.2.613">Specialization of linear systems from curves to graphs</a>.
        2008, Conjecture 3.10.
      </p>
      <p>
        V. Bajpai et al. <a href="https://doi.org/10.5281/zenodo.24195212">LPBench</a>. 2026.{' '}
        <a href="https://github.com/lp-bench/lp-bench/tree/b7131873b6040f3e4fbb466c3c831fff969de4f1/ProofBench/PROBLEMS/P057">
          P057 · Divisorial Gonality of Finite Graphs
        </a>
        .
      </p>
    </section>
  );
}
