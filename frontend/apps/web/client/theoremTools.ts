import type { Citation, ResponseNote } from './derivationNotebook';
import { runTrial, trialBound, usesParameter, type Trial } from './integerTrial';

type Reference = {
  id: string;
  names: [string, string];
  aliases: string;
  statement: [string, string];
};

// These are self-contained summaries. Keep them distinct from the user's original paper excerpts.
const references: Reference[] = [
  {
    id: 'dominated',
    names: ['控制收敛定理', 'Dominated convergence theorem'],
    aliases: '支配收敛 勒贝格 DCT Lebesgue 交换极限与积分',
    statement: [
      '可测函数 $f_n$ 几乎处处收敛到 $f$，且存在与 $n$ 无关的可积函数 $g$，使 $|f_n|\\le g$ 几乎处处成立，则 $\\lim_n\\int f_n=\\int f$。',
      'If measurable $f_n$ converge almost everywhere to $f$ and $|f_n|\\le g$ a.e. for one integrable $g$ independent of $n$, then $\\lim_n\\int f_n=\\int f$.',
    ],
  },
  {
    id: 'monotone',
    names: ['单调收敛定理', 'Monotone convergence theorem'],
    aliases: 'Beppo Levi MCT 积分',
    statement: [
      '若 $0\\le f_n\\uparrow f$ 几乎处处成立且各函数可测，则 $\\lim_n\\int f_n=\\int f$，允许取值 $+\\infty$。',
      'For measurable functions with $0\\le f_n\\uparrow f$ almost everywhere, $\\lim_n\\int f_n=\\int f$, allowing $+\\infty$.',
    ],
  },
  {
    id: 'fatou',
    names: ['法图引理', 'Fatou’s lemma'],
    aliases: 'Fatou 下极限 积分',
    statement: [
      '非负可测函数列满足 $\\int\\liminf_n f_n\\le\\liminf_n\\int f_n$。',
      'For nonnegative measurable functions, $\\int\\liminf_n f_n\\le\\liminf_n\\int f_n$.',
    ],
  },
  {
    id: 'vitali',
    names: ['维塔利收敛定理', 'Vitali convergence theorem'],
    aliases: 'Vitali 一致可积 积分',
    statement: [
      '在有限测度空间上，可积函数列 $f_n$ 依测度收敛到 $f$ 且一致可积，则 $f$ 可积且 $\\int |f_n-f|\\to 0$。',
      'On a finite measure space, if integrable $f_n$ converge in measure to $f$ and are uniformly integrable, then $f$ is integrable and $\\int |f_n-f|\\to 0$.',
    ],
  },
  {
    id: 'schwarz',
    names: ['柯西–施瓦茨不等式', 'Cauchy–Schwarz inequality'],
    aliases: '柯西不等式 内积 范数 Cauchy Schwarz inner product',
    statement: [
      '在实或复内积空间中，$|\\langle u,v\\rangle|\\le\\|u\\|\\,\\|v\\|$，等号成立当且仅当两向量线性相关。',
      'In a real or complex inner product space, $|\\langle u,v\\rangle|\\le\\|u\\|\\,\\|v\\|$, with equality exactly for linearly dependent vectors.',
    ],
  },
  {
    id: 'holder',
    names: ['赫尔德不等式', 'Hölder’s inequality'],
    aliases: 'Holder Hölder 积分 范数 共轭指数',
    statement: [
      '若 $1<p,q<\\infty$，$1/p+1/q=1$，且 $f\\in L^p$、$g\\in L^q$，则 $\\int |fg|\\le\\|f\\|_p\\|g\\|_q$。',
      'If $1<p,q<\\infty$, $1/p+1/q=1$, $f\\in L^p$ and $g\\in L^q$, then $\\int |fg|\\le\\|f\\|_p\\|g\\|_q$.',
    ],
  },
  {
    id: 'extrema',
    names: ['极值定理', 'Extreme value theorem'],
    aliases: '最值 最大值 最小值 Weierstrass maximum minimum',
    statement: [
      '非空紧空间上的连续实值函数有界，且取到最大值和最小值。',
      'A continuous real-valued function on a nonempty compact space is bounded and attains its maximum and minimum.',
    ],
  },
  {
    id: 'uniform',
    names: ['海涅–康托尔定理', 'Heine–Cantor theorem'],
    aliases: '紧集 一致连续 uniform continuity',
    statement: [
      '从紧度量空间到度量空间的连续映射必一致连续。',
      'A continuous map from a compact metric space to a metric space is uniformly continuous.',
    ],
  },
  {
    id: 'roots',
    names: ['算术平方根的唯一性', 'Uniqueness of the nonnegative square root'],
    aliases: '开平方 正根 负根 平方根 绝对值 x^2 sqrt',
    statement: [
      '对实数 $x$，$\\sqrt{x^2}=|x|$。若 $x\\ge 0$ 且 $x^2=a$，则 $x=\\sqrt a$。',
      'For real $x$, $\\sqrt{x^2}=|x|$. If $x\\ge 0$ and $x^2=a$, then $x=\\sqrt a$.',
    ],
  },
];

export function standardReferences(language: string): Citation[] {
  const index = language === 'zh' ? 0 : 1;
  return references.map(item => ({
    book: 'standard:' + item.id,
    section: 0,
    label: item.names[index],
    quote: item.statement[index],
  }));
}

function normalize(text: string) {
  return text
    .toLowerCase()
    .replaceAll('∫', ' integral ')
    .replace(/\\int(?![a-z])/gu, ' integral ')
    .replaceAll('²', '^2')
    .replace(/\\(left|right)\b|[{}$]/gu, '')
    .replace(/[–—]/gu, '-');
}

// Only order the list by overlap. A close match says nothing about whether the hypotheses hold.
function features(text: string) {
  const words = normalize(text).match(/[a-z]{3,}|\w\^\d|[\u3400-\u9fff]{2,}/gu) ?? [];
  const keys = new Set<string>();
  for (const word of words) {
    if (/^[\u3400-\u9fff]/u.test(word)) {
      for (let i = 1; i < word.length; i++) keys.add(word.slice(i - 1, i + 1));
    } else if (!['the', 'and', 'for', 'then', 'with', 'that', 'this'].includes(word)) keys.add(word);
  }
  return keys;
}

export function rankReferences(refs: Citation[], query: string, selected = '') {
  const terms = normalize(query).trim().split(/\s+/u);
  const focus = features(selected.slice(-3000));
  const hits: { ref: Citation; score: number }[] = [];
  for (const ref of refs) {
    const standard = references.find(item => ref.book === 'standard:' + item.id);
    const title = [ref.label, ref.arxiv, standard?.names.join(' '), standard?.aliases].join(' ');
    const haystack = normalize(title + ' ' + ref.quote);
    if (!terms.every(term => haystack.includes(term))) continue;
    let score = 0;
    for (const token of focus) if (haystack.includes(token)) score++;
    hits.push({ ref, score });
  }
  hits.sort((a, b) => b.score - a.score);
  return { results: hits.map(hit => hit.ref), related: hits.filter(hit => hit.score > 0).length };
}

export function hypothesisReview(note: ResponseNote) {
  if (note.kind !== 'conditions' || !note.citations.length) return;
  const lines = note.answer
    .trim()
    .split(/\r?\n/u)
    .map(line => line.trim())
    .filter(Boolean);
  const application = /^@application\s+(.+)$/u.exec(lines.pop() ?? '')?.[1];
  if (!application || lines.length % 3) return;
  const checks: { source: number; status: string; condition: string; basis: string; next: string }[] = [];
  const seen = new Set<number>();
  for (let i = 0; i < lines.length; i += 3) {
    const row = /^@hypothesis\(S([1-9]\d*),(supported|missing|contradicted|uncertain)\)\s+(.+)$/u.exec(lines[i]!);
    const basis = /^@basis\s+(.+)$/u.exec(lines[i + 1]!)?.[1];
    const next = /^@next\s+(.+)$/u.exec(lines[i + 2]!)?.[1];
    if (!row || !basis || !next) return;
    const source = Number(row[1]) - 1;
    if (!note.citations[source]) return;
    seen.add(source);
    checks.push({ source, status: row[2]!, condition: row[3]!, basis, next });
  }
  if (seen.size !== note.citations.length) return;
  return { checks, application };
}

// Use the same integer grid on both sides, and leave incompatible domains to the full experiment panel.
export function compareAssumptions(before: string, after: string, conclusion: string) {
  if (!before.trim() || before.trim() === after.trim()) return;
  const parameter = usesParameter(before, conclusion) || usesParameter(after, conclusion);
  function evaluate(assumption: string) {
    const trial: Trial = { assumption, conclusion, x: [-trialBound, trialBound] };
    if (parameter) trial.a = [1, 3];
    if (parameter && !usesParameter(assumption, conclusion)) return;
    const result = runTrial(trial);
    return result && { trial, result: result.summary };
  }
  const original = evaluate(before);
  const variant = evaluate(after);
  if (original && variant) return { original, variant };
}
