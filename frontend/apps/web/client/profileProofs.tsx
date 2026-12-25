import { useState } from 'preact/hooks';
import { locale } from '../i18n';
import { leanModules, localResults, localResultsFile, verificationExamples, verificationReport } from './localProofs';
import { tx } from './researchShared';
import { Icon } from './ui/Icon';

const archive = 'https://theoremos.huggingmath.com/archive.html';
const reader = locale === 'en' ? 'https://theoremos.huggingmath.com/en/archive.html' : archive;

// A member opts into a collection by linking its index. These records do not count as workbench activity.
const publicArchive = [
  {
    href: archive + '#status=accepted',
    name: 'Lean-Eval',
    status: tx('官方通过', 'Officially accepted'),
    records: [
      {
        id: 'annals_improved_bounds_sunflower_lemma',
        title: tx('向日葵引理的改进界', 'Improved bounds for the sunflower lemma'),
        field: tx('组合数学', 'Combinatorics'),
        date: '2026-10-16',
      },
      {
        id: 'hopf_rinow',
        title: tx('Hopf–Rinow 定理', 'Geodesic and metric completeness'),
        field: tx('微分几何', 'Riemannian geometry'),
        date: '2026-10-16',
      },
      {
        id: 'annals_equiangular_lines_fixed_angle',
        title: tx('固定夹角等角线', 'Equiangular lines with a fixed angle'),
        field: tx('离散几何', 'Discrete geometry'),
        date: '2026-10-15',
      },
      {
        id: 'annals_rademacher_enflo_type',
        title: tx('Rademacher 型与 Enflo 型的一致性', 'Rademacher type and Enflo type coincide'),
        field: tx('泛函分析', 'Functional analysis'),
        date: '2026-10-14',
      },
      {
        id: 'annals_lorentzian_polynomials',
        title: tx('Lorentzian 多项式的闭包刻画', 'Closure of strictly Lorentzian polynomials'),
        field: tx('代数组合', 'Algebraic combinatorics'),
        date: '2026-10-16',
      },
      {
        id: 'annals_optimal_moebius',
        title: tx('纸带 Möbius 环的长宽比下界', 'An aspect-ratio bound for paper Möbius bands'),
        field: tx('几何', 'Geometry'),
        date: '2026-10-16',
      },
      {
        id: 'annals_algebraic_integers',
        title: tx('代数整数 λₛₛₛ 的上界', 'An upper bound for λ_SSS'),
        field: tx('代数数论', 'Algebraic number theory'),
        date: '2026-10-16',
      },
      {
        id: 'dimitrov',
        title: tx('Dimitrov 的代数整数 house 下界', 'A lower bound for the house of algebraic integers'),
        field: tx('数论', 'Number theory'),
        date: '2026-10-16',
      },
      {
        id: 'annals_fractional_expectation_thresholds',
        title: tx('分数期望阈值', 'Threshold bounds for up-closed families'),
        field: tx('概率组合', 'Probabilistic combinatorics'),
        date: '2026-10-15',
      },
      {
        id: 'annals_unit_conjecture',
        title: tx('群环单位猜想的反例', 'A nontrivial unit in a group ring'),
        field: tx('代数', 'Algebra'),
        date: '2026-08-22',
      },
    ],
  },
  {
    href: archive + '#status=verified',
    name: 'OpenAI Math',
    status: tx('本地核验', 'Locally verified'),
    records: [
      {
        id: 'openai_plane_coloring',
        title: tx('欧氏平面的七色着色', 'A seven-coloring of the Euclidean plane'),
        field: tx('离散几何', 'Discrete geometry'),
        date: '2026-10-28',
      },
      {
        id: 'openai_three_state_tree_clauses',
        title: tx('三状态树信道的超临界重构', 'Supercritical reconstruction for three-state tree channels'),
        field: tx('概率论', 'Probability'),
        date: '2026-11-08',
      },
      {
        id: 'openai_snaky_conditional',
        title: tx('Snaky 的 35 步获胜策略', 'A 35-move winning strategy for Snaky'),
        field: tx('组合博弈', 'Combinatorial games'),
        date: '2026-10-24',
      },
      {
        id: 'openai_brennan_sharp',
        title: tx('Koebe 映射的锐端点发散', 'Sharp endpoint divergence for the Koebe map'),
        field: tx('复分析', 'Complex analysis'),
        date: '2026-11-04',
      },
      {
        id: 'openai_three_state_supercritical',
        title: tx('正则树与泊松树上的超临界重构', 'Supercritical reconstruction on regular and Poisson trees'),
        field: tx('概率论', 'Probability'),
        date: '2026-11-05',
      },
      {
        id: 'openai_triangle_face',
        title: tx('三角展开下匹配多面体的面对应', 'Face correspondence under triangle expansion'),
        field: tx('组合优化', 'Combinatorial optimization'),
        date: '2026-11-05',
      },
      {
        id: 'openai_hilbert_crouzeix',
        title: tx('数值域几何与有限压缩辅助结果', 'Numerical-range geometry and finite-compression support'),
        field: tx('泛函分析', 'Functional analysis'),
        date: '2026-11-05',
      },
      {
        id: 'openai_planar_anderson_spectrum',
        title: tx('平面 Anderson 算子的几乎必然谱', 'Almost-sure spectrum of the planar Anderson operator'),
        field: tx('随机算子', 'Random operators'),
        date: '2026-11-04',
      },
      {
        id: 'openai_ising_finiteness',
        title: tx('Ising 感知器变分值的有限性', 'Finiteness of the Ising-perceptron variational value'),
        field: tx('概率与统计物理', 'Probability and statistical physics'),
        date: '2026-11-04',
      },
      {
        id: 'openai_totient_companion_zero',
        title: tx('欧拉函数伴随定理的零值情形', 'Totient companion: zero case'),
        field: tx('数论', 'Number theory'),
        date: '2026-11-02',
      },
      {
        id: 'openai_cartier_chart_compactness_support',
        title: tx('归一化 Cartier 坐标回缩的紧致性', 'Normalized Cartier chart retractions'),
        field: tx('代数几何与拓扑', 'Algebraic geometry and topology'),
        date: '2026-11-02',
      },
      {
        id: 'openai_finite_congruence_graph',
        title: tx('有限同余格的彩色图判据', 'A colored-graph criterion for congruence lattices'),
        field: tx('泛代数与格论', 'Universal algebra and lattice theory'),
        date: '2026-10-28',
      },
      {
        id: 'openai_honeycomb_free_energy',
        title: tx('蜂窝格自由能极限的存在性', 'The honeycomb free-energy limit'),
        field: tx('概率与统计物理', 'Probability and statistical physics'),
        date: '2026-10-28',
      },
      {
        id: 'openai_character_varieties_all_seams_support',
        title: tx('曲面全部接缝上的标记迹值', 'Marked trace values across all surface seams'),
        field: tx('代数几何', 'Algebraic geometry'),
        date: '2026-10-24',
      },
      {
        id: 'openai_snaky_certificate',
        title: tx('Snaky 的 35 步证书核验', 'The 35-move Snaky certificate'),
        field: tx('组合博弈', 'Combinatorial games'),
        date: '2026-10-23',
      },
      {
        id: 'openai_hadamard_cube_fiber',
        title: tx('六阶 Hadamard 行比值的立方纤维消去', 'Hadamard cube-fiber cancellation'),
        field: tx('线性代数', 'Linear algebra'),
        date: '2026-10-22',
      },
      {
        id: 'openai_surface_cone_candidate_support',
        title: tx('三维完备局部候选环', 'A three-dimensional complete local candidate ring'),
        field: tx('交换代数', 'Commutative algebra'),
        date: '2026-10-22',
      },
      {
        id: 'openai_truffet_counterexample',
        title: tx('Truffet 优化程序的有限反例', 'A finite counterexample to Truffet’s procedure'),
        field: tx('热带优化', 'Tropical optimization'),
        date: '2026-10-22',
      },
    ],
  },
];

const index = 'https://app.huggingmath.com/' + localResultsFile;
const collections = [
  ...localResults.map(group => ({
    name: tx(group.zh, group.en),
    href: index,
    status: tx('本地核验', 'Locally verified'),
    records: group.records.map(record => ({
      href: record.proof ?? record.source,
      destination: record.proof ? tx('Lean 证明', 'Lean proof') : tx('题目来源', 'Source'),
      title: tx(record.zh, record.en),
      field: record.label,
      date: record.date,
    })),
  })),
  ...publicArchive.map(group => ({
    ...group,
    records: group.records.map(record => ({
      ...record,
      href: reader + '#proof=' + record.id + '&tab=overview',
      destination: tx('证明档案', 'Proof archive'),
    })),
  })),
];

export const linkedProofs = (links: string[]) => collections.filter(group => links.includes(group.href));

function ProofResources() {
  const count = leanModules.reduce((sum, item) => sum + item.count, 0);
  return (
    <div class="profile-proof-resources">
      <details>
        <summary>
          {tx('自建 Lean 定理库', 'Lean library')}
          <span>
            {tx(
              leanModules.length + ' 个模块 · ' + count + ' 条定理',
              leanModules.length + ' modules · ' + count + ' theorems',
            )}
          </span>
          <Icon name="chevron-down" />
        </summary>
        <ul>
          {leanModules.map(item => (
            <li key={item.source}>
              <a href={item.source} target="_blank" rel="noopener noreferrer">
                {tx(item.zh, item.en)} <span>{item.count}</span>
                <Icon name="arrow-up-right" />
              </a>
            </li>
          ))}
        </ul>
      </details>
      <details>
        <summary>
          {tx('程序验证样例', 'Verification examples')}
          <span>{tx(verificationExamples.length + ' 项通过', verificationExamples.length + ' passed')}</span>
          <Icon name="chevron-down" />
        </summary>
        <ul>
          {verificationExamples.map(example => (
            <li key={example.en}>{tx(example.zh, example.en)}</li>
          ))}
        </ul>
        <a href={verificationReport} target="_blank" rel="noopener noreferrer">
          {tx('查看评测报告', 'Evaluation report')} <Icon name="arrow-up-right" />
        </a>
      </details>
    </div>
  );
}

export function ProfileProofs({ groups, total }: { groups: typeof collections; total: number }) {
  const [open, setOpen] = useState<string[]>([]);
  const expanded = groups.every(group => open.includes(group.name));
  const previewCount = groups.length > 2 ? 2 : 4;
  return (
    <section class="profile-proofs" id="profile-proofs" aria-labelledby="profile-proofs-heading">
      <header class="profile-section-title">
        <h2 id="profile-proofs-heading">
          {tx('TheoremOS 研究成果', 'TheoremOS results')}
          <span>{total}</span>
        </h2>
        <button
          type="button"
          class="text-button"
          aria-expanded={expanded}
          aria-controls="profile-proof-list"
          onClick={() => setOpen(expanded ? [] : groups.map(group => group.name))}
        >
          {expanded ? tx('收起', 'Show less') : tx('展开全部', 'Show all')}
          <Icon name={expanded ? 'chevron-up' : 'chevron-down'} />
        </button>
      </header>
      {groups.some(group => group.href === index) && <ProofResources />}
      <div id="profile-proof-list">
        {groups.map(group => {
          const shown = open.includes(group.name);
          const archived = group.href !== index;
          const listId = 'proofs-' + group.name.replaceAll(' ', '-');
          return (
            <div key={group.name} class="profile-proof-group">
              <h3>
                <a
                  href={group.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  title={archived ? tx('查看证明档案', 'Open proof archive') : tx('查看核验清单', 'Open results index')}
                >
                  <Icon name="circle-check" /> {group.name}
                  <span>
                    {group.status} · {group.records.length}
                  </span>
                </a>
              </h3>
              <ul id={listId}>
                {(shown ? group.records : group.records.slice(0, previewCount)).map(record => (
                  <li key={record.href}>
                    <a href={record.href} target="_blank" rel="noopener noreferrer">
                      <strong>{record.title}</strong>
                      <small>
                        {record.field} · <time dateTime={record.date}>{record.date}</time>
                        {' · '}
                        {record.destination}
                      </small>
                      <Icon name="arrow-up-right" />
                    </a>
                  </li>
                ))}
              </ul>
              {group.records.length > previewCount && (
                <button
                  type="button"
                  class="text-button"
                  aria-expanded={shown}
                  aria-controls={listId}
                  aria-label={(shown ? tx('收起', 'Collapse') : tx('展开', 'Expand')) + ' ' + group.name}
                  onClick={() => setOpen(shown ? open.filter(name => name !== group.name) : [...open, group.name])}
                >
                  {shown
                    ? tx('收起', 'Show less')
                    : tx(
                        '再看 ' + (group.records.length - previewCount) + ' 条',
                        'Show ' + (group.records.length - previewCount) + ' more',
                      )}
                  <Icon name={shown ? 'chevron-up' : 'chevron-down'} />
                </button>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
