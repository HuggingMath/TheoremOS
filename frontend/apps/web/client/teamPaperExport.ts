import { proofAuthors } from '../communityTypes';
import type { ResearchQuestion } from '../communityTypes';

export function paperSections(question: ResearchQuestion) {
  const notes = new Map(question.paper?.edits.map(edit => [edit.section, edit]));
  const ready = new Set<number>();
  const chapters = (question.board?.lemmas ?? []).flatMap(lemma => {
    const proof = lemma.versions.at(-1);
    const review = proof?.reviews.at(-1);
    if (
      !proof ||
      review?.verdict !== 'confirmed' ||
      review.superseded ||
      !lemma.dependsOn.every(number => ready.has(number))
    )
      return [];
    ready.add(lemma.number);
    const note = notes.get(lemma.number);
    return [{ lemma, proof, review, note, outdated: !!note?.body && note.proofVersion !== lemma.versions.length }];
  });
  return { chapters, notes, omitted: (question.board?.lemmas.length ?? 0) - chapters.length };
}

const specials: Record<string, string> = {
  '\\': '\\textbackslash{}',
  '~': '\\textasciitilde{}',
  '^': '\\textasciicircum{}',
};
const escapeText = (text: string) =>
  text
    .replace(/[\x00-\x09\x0b-\x1f\x7f]/gu, ' ')
    .replace(/[\\{}%#&_$~^]/gu, symbol => specials[symbol] ?? '\\' + symbol);
const operators = new Set(
  (
    'alpha beta gamma delta epsilon varepsilon zeta eta theta vartheta iota kappa lambda mu nu xi pi varpi rho varrho sigma varsigma tau upsilon phi varphi chi psi omega Gamma Delta Theta Lambda Xi Pi Sigma Upsilon Phi Psi Omega ' +
    'frac dfrac tfrac sqrt binom sum prod coprod int iint iiint oint bigcup bigcap bigoplus lim limsup liminf sup inf max min log ln exp sin cos tan gcd det dim arg ker deg mod pmod bmod mathrm mathbf mathbb mathcal mathsf mathit mathfrak operatorname text ' +
    'le leq ge geq neq ne lt gt lvert rvert lVert rVert mid nmid sim simeq asymp approx equiv ll gg propto pm mp times div cdot cdots dots ldots vdots ddots circ ast star bullet otimes oplus wedge vee cap cup setminus in notin ni subset subseteq supset supseteq emptyset varnothing forall exists nexists neg land lor iff implies to mapsto gets rightarrow leftarrow leftrightarrow Rightarrow Leftarrow Leftrightarrow longrightarrow hookrightarrow infty partial nabla ell hbar angle perp parallel cong triangle triangleq left right big Big bigg Bigg bigl bigr Bigl Bigr langle rangle lceil rceil lfloor rfloor overline underline bar hat widehat vec dot ddot tilde widetilde underbrace overbrace overset underset quad qquad limits nolimits displaystyle nonumber'
  ).split(' '),
);
function safeMath(source: string) {
  if (!source.trim() || /[%#$&~\x00-\x1f]|\^\^/u.test(source)) return false;
  let depth = 0;
  for (const token of source.match(/\\[A-Za-z]+|\\.|[\s\S]/gu) ?? []) {
    if (token === '{') depth++;
    if (token === '}' && --depth < 0) return false;
    if (token.startsWith('\\') && !operators.has(token.slice(1)) && !/^\\[{}!,;:| ]$/u.test(token)) return false;
  }
  return depth === 0;
}
export function paperProse(text: string) {
  return text
    .split(/(\$\$[^$]+\$\$|\$[^$\n]+\$|\\\([\s\S]*?\\\)|\\\[[\s\S]*?\\\])/gu)
    .map((part, index) => {
      if (index % 2 === 0) return escapeText(part);
      const display = part.startsWith('$$') || part.startsWith('\\[');
      const delimiter = part.startsWith('$') && !display ? 1 : 2;
      const formula = part.slice(delimiter, -delimiter).trim().replace(/\s+/gu, ' ');
      if (!safeMath(formula)) return escapeText(part);
      return display ? '\\[' + formula + '\\]' : '$' + formula + '$';
    })
    .join('');
}
export function paperLatex(question: ResearchQuestion, language: 'zh' | 'en') {
  const tx = (zh: string, en: string) => (language === 'zh' ? zh : en);
  const { chapters, notes } = paperSections(question);
  const signatures = question.paper?.signatures ?? [];
  const out = [
    '\\documentclass[11pt]{article}',
    '\\usepackage{amsmath,amssymb,amsthm}',
    '\\usepackage[UTF8,scheme=plain]{ctex}',
    '\\title{' + escapeText(question.title) + '}',
    '\\author{' + signatures.map(item => escapeText(item.author.name)).join(' \\and ') + '}',
    '\\date{}',
    '\\begin{document}',
    '\\maketitle',
  ];
  if (notes.get(0)?.body) out.push('\\begin{abstract}', paperProse(notes.get(0)!.body), '\\end{abstract}');
  out.push('\\section*{' + tx('研究问题', 'Research question') + '}', paperProse(question.body));
  for (const { lemma, note, proof, outdated } of chapters) {
    out.push('\\section*{L' + lemma.number + ' ' + escapeText(lemma.title) + '}');
    if (lemma.dependsOn.length)
      out.push(
        '\\noindent ' + tx('前提：', 'Premises: ') + lemma.dependsOn.map(number => 'L' + number).join(', ') + '\\par',
      );
    if (note?.body && !outdated) out.push(paperProse(note.body));
    out.push(
      paperProse(lemma.statement),
      '\\begin{proof}[' + tx('证明', 'Proof') + ']',
      paperProse(proof.body),
      '\\end{proof}',
    );
    if (proof.routes?.length)
      out.push(
        '\\noindent ' +
          tx('证明贡献：', 'Proof contributors: ') +
          proofAuthors(lemma, proof)
            .map(person => escapeText(person.name))
            .join(', ') +
          '\\par',
      );
  }
  if (notes.get(-1)?.body)
    out.push(
      '\\section*{' + tx('结论与未决问题', 'Conclusions and open questions') + '}',
      paperProse(notes.get(-1)!.body),
    );
  if (signatures.length)
    out.push(
      '\\section*{' + tx('作者贡献', 'Author contributions') + '}',
      ...signatures.map(
        item => '\\textbf{' + escapeText(item.author.name) + '} ' + paperProse(item.contribution) + '\\par',
      ),
    );
  out.push(
    '\\medskip\\noindent\\emph{' +
      tx(
        '研究组工作稿。引理经过组内复核，未经形式化验证。',
        'Working draft. Lemmas were reviewed within the group, not formally verified.',
      ) +
      '}',
    '\\end{document}',
  );
  return out.join('\n\n') + '\n';
}
