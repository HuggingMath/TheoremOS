export type Excerpt = { text: string; line: number; page: number };
export type Proposition = {
  title: string;
  statement: Excerpt;
  proof: Excerpt[];
  label?: string;
};
export type Manuscript = { title: string; pages: string[]; sections: Proposition[]; pdf?: Blob; arxiv?: string };

export const arxivNumber = (input: string) => {
  const value = input
    .trim()
    .replace(/^(?:arxiv:\s*|https?:\/\/(?:www\.)?arxiv\.org\/(?:abs|pdf|html)\/)/iu, '')
    .split(/[?#]/u)[0]!
    .replace(/\.pdf$/iu, '');
  return /^(?:\d{4}\.\d{4,5}|[a-z-]+(?:\.[A-Za-z]{2})?\/\d{7})(?:v[1-9]\d*)?$/u.test(value) ? value : '';
};

// Preserve math delimiters for the same KaTeX renderer used by the proof workspace.
export function plainTeX(text: string) {
  return text
    .replace(/\\(?:label|tag)\{[^{}]*\}/gu, '')
    .replace(/\\(?:emph|textbf|textit|ref|eqref|cite)\{([^{}]+)\}/gu, '$1')
    .replace(/\\\[([\s\S]+?)\\\]/gu, (_, formula) => '$$' + formula + '$$')
    .replace(/\\\(([\s\S]+?)\\\)/gu, (_, formula) => '$' + formula + '$')
    .replace(/\\begin\{(equation|align|gather)\*?\}([\s\S]+?)\\end\{\1\*?\}/gu, (_, kind, formula) =>
      kind === 'equation' ? '$$' + formula + '$$' : '$$\\begin{aligned}' + formula + '\\end{aligned}$$',
    )
    .replace(/\\(?:par|medskip|smallskip)\b/gu, '\n')
    .trim();
}

const names: Record<string, string> = {
  theorem: 'Theorem',
  thm: 'Theorem',
  lemma: 'Lemma',
  lem: 'Lemma',
  prop: 'Proposition',
  proposition: 'Proposition',
  corollary: 'Corollary',
  cor: 'Corollary',
  definition: 'Definition',
  defn: 'Definition',
  claim: 'Claim',
};
const texHeading =
  /\\begin\{(theorem|thm|lemma|lem|proposition|prop|corollary|cor|definition|defn|claim)\*?\}(?:\[([^\]\n]*)\])?/giu;
// Printed articles put the number on either side. Lower-case references often start a wrapped line.
const textHeading =
  /^[ \t]*(?:#{1,4}[ \t]*)?(?:(\d+(?:\.\d+)*)\.?[ \t]+)?(Theorem|Lemma|Proposition|Corollary|Definition|Claim|THEOREM|LEMMA|PROPOSITION|COROLLARY|DEFINITION|CLAIM|定理|命题|引理|推论|定义)(?:[ \t]*((?:[A-Z]\.)?\d+(?:\.\d+)*)[.．:： \t]*|[.．:：]+[ \t]*|(?=[ \t]*[（(]|$))/gmu;

/** Index source coordinates before cleaning any markup, including a proof spanning PDF pages. */
export function indexManuscript(pages: string[], fallback: string, pdf?: Blob, arxiv?: string): Manuscript {
  const raw = pages.join('\n\n');
  const title =
    raw.match(/\\title\{([^{}]+)\}/u)?.[1]?.trim() ||
    (pdf &&
      pages[0]
        ?.split('\n')
        .find(l => l.trim().length > 14 && !l.includes('arXiv:') && l.length < 145)
        ?.trim()) ||
    fallback;
  const clean = pdf ? raw : raw.replace(/(?<!\\)%[^\n]*/gu, comment => ' '.repeat(comment.length));
  const lineStarts = [0];
  for (const line of raw.matchAll(/\n/gu)) lineStarts.push(line.index + 1);
  const pageStarts: number[] = [];
  let offset = 0;
  for (const page of pages) {
    pageStarts.push(offset);
    offset += page.length + 2;
  }
  const excerpt = (from: number, to: number): Excerpt => {
    const part = clean.slice(from, to);
    const pos = from + part.length - part.trimStart().length;
    let lo = 0,
      hi = lineStarts.length;
    while (lo < hi) {
      const mid = Math.floor((lo + hi) / 2);
      if (lineStarts[mid]! <= pos) lo = mid + 1;
      else hi = mid;
    }
    return {
      text: pdf ? part.trim() : plainTeX(part),
      line: lo,
      page: pageStarts.findLastIndex(start => start <= pos) + 1,
    };
  };
  const sections: Proposition[] = [];
  const tex = [...clean.matchAll(texHeading)];
  const bibliography = clean.search(/^(?:References|Bibliography|参考文献)[ \t]*$/imu);
  const endOfText = bibliography === -1 ? clean.length : bibliography;
  const headings = tex.length ? tex : [...clean.slice(0, endOfText).matchAll(textHeading)];
  for (const [i, heading] of headings.entries()) {
    const from = heading.index + heading[0].length;
    const end = headings[i + 1]?.index ?? (tex.length ? clean.length : endOfText);
    const block = clean.slice(from, end);
    const proofMatch = tex.length
      ? /\\begin\{proof\*?\}(?:\[[^\]]*\])?/iu.exec(block)
      : /(?:^|\s)(?:(?:Proof|PROOF)(?: of [^\n]{1,48}?)?|证明)(?:[.．:：]|[ \t]*$)/mu.exec(block);
    const marker = proofMatch?.index ?? block.length;
    const close = tex.length
      ? block.search(/\\end\{(?:theorem|thm|lemma|lem|proposition|prop|corollary|cor|definition|defn|claim)\*?\}/iu)
      : -1;
    const statement = excerpt(from, from + (close >= 0 ? Math.min(close, marker) : marker));
    if (!statement.text) continue;
    const kind = tex.length ? heading[1]! : heading[2]!;
    const label = names[kind.toLowerCase()] ?? kind;
    const number = heading[1] || heading[3];
    const location = pdf ? `p. ${statement.page}` : `L. ${statement.line}`;
    const name = tex.length
      ? `${label} ${i + 1}${heading[2] ? ' · ' + heading[2] : ''}`
      : `${label} ${number || '· ' + location}`;
    const proof: Excerpt[] = [];
    if (proofMatch) {
      const start = from + marker + proofMatch[0].length;
      const body = clean
        .slice(start, end)
        .split(/\\end\{proof\*?\}|[□∎]|^\s*(?:References|Bibliography|参考文献)\s*$/imu)[0]!;
      const segments = body.split(/\n\s*\n|(?=^\s*(?:Step\s+\d|第[一二三四五六七八九十\d]+步|\\item\b))/gimu);
      let cursor = 0;
      for (const segment of segments) {
        const pos = body.indexOf(segment, cursor);
        cursor = pos + segment.length;
        const part = excerpt(start + pos, start + cursor);
        if (part.text) proof.push(part);
      }
    }
    sections.push({ title: name, statement, proof, label: block.slice(0, marker).match(/\\label\{([^{}]+)\}/u)?.[1] });
  }
  // Unnumbered manuscripts are still readable and searchable; don't claim a page is a theorem.
  if (!sections.length) {
    for (const [i, page] of pages.entries()) {
      const pos = pageStarts[i]!;
      if (!page.trim()) continue;
      const pieces = page.matchAll(/[\s\S]{1,2300}(?:\n|$)|[\s\S]{1,2300}/gu);
      for (const part of pieces) {
        const statement = excerpt(pos + part.index, pos + part.index + part[0].length);
        if (statement.text)
          sections.push({ title: pdf ? `p. ${i + 1}` : `L. ${statement.line}`, statement, proof: [] });
      }
    }
  }
  return { title, pages, sections, pdf, arxiv };
}

export function references(paper: Manuscript, section: Proposition) {
  const proof = section.proof.map(step => step.text).join(' ');
  const citations = new Set(
    [
      ...proof.matchAll(
        /(?:Theorem|Lemma|Corollary|Proposition|Definition|定理|引理|推论|命题|定义)\s*(?:[A-Z]\.)?\d+(?:\.\d+)*/giu,
      ),
    ].map(match => normalizeCitation(match[0])),
  );
  return paper.sections.filter(
    item =>
      item !== section &&
      ((item.label && proof.includes(item.label)) || citations.has(normalizeCitation(item.title.split(' · ')[0]!))),
  );
}

const sectionNames = [
  { zh: '定理', en: 'Theorem' },
  { zh: '引理', en: 'Lemma' },
  { zh: '命题', en: 'Proposition' },
  { zh: '推论', en: 'Corollary' },
  { zh: '定义', en: 'Definition' },
  { zh: '断言', en: 'Claim' },
];

export function sectionTitle(title: string, language: 'zh' | 'en') {
  const type = title.split(' ', 1)[0]!;
  const name = sectionNames.find(({ zh, en }) => type === zh || type === en);
  return name ? name[language] + title.slice(type.length) : title;
}

function normalizeCitation(text: string) {
  const compact = text.replace(/\s+/gu, '');
  const name = sectionNames.find(({ zh }) => compact.startsWith(zh));
  return (name ? name.en + compact.slice(name.zh.length) : compact).toLowerCase();
}

export function sourceMarker(paper: Manuscript, excerpt: Excerpt) {
  return paper.pdf ? `p. ${excerpt.page}` : `L. ${excerpt.line}`;
}

export function sourceForAI(paper: Manuscript, section?: Proposition, step?: Excerpt) {
  const marked = (part: Excerpt) => `[${sourceMarker(paper, part)}] ${part.text}`;
  if (section) {
    const selected = step ? `\nSelected passage: ${marked(step)}` : '';
    const related = references(paper, section).map(r => r.title + ' ' + marked(r.statement));
    return [paper.title, section.title, marked(section.statement), selected, ...related, ...section.proof.map(marked)]
      .join('\n')
      .slice(0, 96_000);
  }
  const full = paper.pdf
    ? paper.pages.map((page, i) => `[p. ${i + 1}]\n${page}`).join('\n')
    : paper.pages[0]!.split('\n')
        .map((line, i) => `[L. ${i + 1}] ${line}`)
        .join('\n');
  if (full.length <= 96_000) return full;
  const selected = paper.sections.slice(0, 100);
  const budget = Math.floor(92_000 / selected.length);
  return (
    'Excerpts only, truncated across sections.\n' +
    selected
      .map(item => [item.title, marked(item.statement), ...item.proof.map(marked)].join('\n').slice(0, budget))
      .join('\n')
  );
}
