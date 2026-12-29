import { checkPoint, replayPoint } from './paperPoint';
import type { Analysis, Finding, Premise, Span, TextCondition, Words } from './paperTex';

// Textarea selections count CRLF as one character. All saved anchors refer to
// the original source, including its line endings and UTF-16 offsets.
export function selectedPassage(source: string, start: number, end: number): Span | undefined {
  if (!Number.isInteger(start) || !Number.isInteger(end) || start < 0 || end <= start) return;
  const display = source.replace(/\r\n?/gu, '\n');
  if (end > display.length) return;
  const part = display.slice(start, end);
  const selected = part.trim();
  if (!selected) return;
  const offset = start + part.indexOf(selected);
  function original(n: number) {
    let pos = n;
    for (const match of source.matchAll(/\r\n/gu)) {
      if (match.index >= pos) break;
      pos++;
    }
    return pos;
  }
  return passage(source, original(offset), original(offset + selected.length));
}

export function passage(source: string, start: number, end: number): Span | undefined {
  if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start < 0 || end > source.length || end <= start)
    return;
  const text = source.slice(start, end);
  if (!text.trim() || text.length > 1000 || text.includes('\0')) return;
  // Do not silently include an editorial TeX comment in a shared quote.
  const lineStart = Math.max(source.lastIndexOf('\n', start - 1), source.lastIndexOf('\r', start - 1)) + 1;
  if (/(?<!\\)(?:\\\\)*%/u.test(source.slice(lineStart, end))) return;
  return { start, end, line: source.slice(0, start).split(/\r\n?|\n/u).length, text, formula: '' };
}

export const strictConvex = 'StrictConvex(f)';

// A reading is an explicit author assertion. Never infer one from a substring
// of the selected prose, which may contain a negation or a different quantifier.
export function normalizeReading(raw: string) {
  if (raw.length > 64 || /\d\s+\d/u.test(raw)) return undefined;
  const s = raw
    .replace(/\s+/gu, '')
    .replaceAll('!=', '≠')
    .replaceAll('>=', '≥')
    .replaceAll('<=', '≤')
    .replaceAll('−', '-');
  if (!s) return '';
  if (s === strictConvex) return s;
  if (
    /^[a-z][=<>≤≥≠](?:-?\d{1,10}|[a-z])$/u.test(s) ||
    /^-?\d{1,10}[=<>≤≥≠][a-z]$/u.test(s) ||
    /^-?\d{1,10}(?:[<≤][a-z][<≤]|[>≥][a-z][>≥])-?\d{1,10}$/u.test(s)
  )
    return s;
}

export function readConditions(raw: unknown, source: string, targets: Set<number>): TextCondition[] {
  if (raw === undefined) return [];
  if (!Array.isArray(raw) || raw.length > 1200) throw Error('text conditions');
  const seen = new Set<string>();
  const result: TextCondition[] = [];
  for (const row of raw) {
    const quote = row?.quote;
    const at = quote && passage(source, quote.start, quote.end);
    const target = row?.target;
    if (
      !at ||
      at.text !== quote.text ||
      at.line !== quote.line ||
      !targets.has(target) ||
      at.end > target ||
      typeof row.reading !== 'string' ||
      normalizeReading(row.reading) !== row.reading
    )
      throw Error('invalid text condition');
    const key = [at.start, at.end, target].join('/');
    if (seen.has(key)) throw Error('duplicate text condition');
    seen.add(key);
    result.push({ quote: at, target, reading: row.reading });
  }
  return result;
}

export function checkReading(reading: string, point?: Record<string, string>): Premise['state'] {
  if (!reading || !point || !/[a-z]/u.test(reading) || normalizeReading(reading) !== reading) return 'pending';
  if ([...reading.matchAll(/[a-z]/gu)].some(([name]) => point[name] === undefined)) return 'pending';
  const rule = { start: 0, end: reading.length, line: 1, text: reading, formula: reading };
  return checkPoint(point, [rule])[0]!.state;
}

function conditionPremise(item: Finding, condition: TextCondition): Premise {
  const { reading, quote } = condition;
  if (reading === strictConvex && item.lemma === 'fixed_counterexample')
    return {
      source: quote,
      reading,
      state: 'checked',
      message: [
        '零函数不满足严格凸。改用 f(x)=x²/16，二阶导数为 1/8，严格为正且不超过 M=1。',
        'Zero is not strictly convex. For f(x)=x²/16 the second derivative is 1/8, positive and bounded by M=1.',
      ],
    };
  const state = checkReading(reading, item.point);
  let message: Words;
  if (reading === strictConvex)
    message = ['请核对本步是否对严格凸函数成立。', 'Check this step for strictly convex functions.'];
  else if (!reading) message = ['文字题设需人工核对。', 'Check the quoted assumption manually.'];
  else if (state === 'pending')
    message = [
      '作者读法 ' + reading + '。缺少对应取值，请人工核对。',
      'Author reading ' + reading + '. Check manually because a value is missing.',
    ];
  else if (state === 'checked')
    message = ['候选取值满足作者读法 ' + reading + '。', 'The point satisfies the author reading ' + reading + '.'];
  else {
    const [zh, en] = checkPoint(item.point!, [{ ...quote, formula: reading, text: reading }])[0]!.message;
    message = ['按作者读法 ' + reading + '，' + zh, 'Author reading ' + reading + '. ' + en];
  }
  return { source: quote, reading, state, message };
}

function reviseCandidate(item: Finding, conditions: TextCondition[]) {
  if (
    !item.point ||
    item.denominator ||
    item.uses.length ||
    item.premises?.some(p => p.source || p.state === 'conflict')
  )
    return;
  const point = { ...item.point };
  for (const { reading } of conditions) {
    const pair = /^([a-z])=(-?\d+)$/u.exec(reading);
    if (pair && Object.hasOwn(point, pair[1]!)) point[pair[1]!] = pair[2]!;
  }
  if (conditions.some(c => checkReading(c.reading, point) !== 'checked')) return;
  const result = replayPoint(item.interpretation?.formula ?? item.at.formula, point);
  if (!result) return;
  const values = Object.entries(point)
    .map(([x, n]) => x + '=' + n)
    .join(', ');
  return values + ' → ' + result;
}

export function withTextConditions(analysis: Analysis, conditions: TextCondition[]): Analysis {
  if (!conditions.length || analysis.issue) return analysis;
  const findings = analysis.findings.map(f => {
    const active = conditions.filter(c => c.target === f.at.start);
    if (!active.length) return f;
    const extra = active.map(c => conditionPremise(f, c));
    const item: Finding = { ...f, conditional: undefined, premises: [...extra, ...(f.premises ?? [])] };
    if (f.lemma === 'fixed_counterexample' && active.some(c => c.reading === strictConvex)) {
      item.lemma = 'strict_counterexample';
      item.reason = [
        '在 [0,1] 上取 f(x)=x²/16，M=1，ε=1/48。分一段时误差 1/96 小于容差，步长 1 却大于阈值 1/2。',
        'Take f(x)=x²/16 on [0,1], M=1 and ε=1/48. With one panel the error 1/96 is below tolerance, yet the step 1 exceeds the threshold 1/2.',
      ];
    }
    if (extra.some(p => p.state === 'conflict')) {
      const limited = analysis.marks?.some(m => m.at.start === f.at.start && m.role === 'check' && m.range);
      const retry = limited ? undefined : reviseCandidate(f, active);
      item.status = 'gap';
      item.reason = [
        '候选取值违反文字题设，不能据此否定原式。' + (retry ? '按作者读法代入 ' + retry + '。这只核对该次代入。' : ''),
        'This point violates a quoted assumption and cannot refute the claim.' +
          (retry ? ' Substituting the author reading gives ' + retry + '. This checks just that point.' : ''),
      ];
    } else if (
      extra.some(p => p.state === 'pending') &&
      (f.status === 'counterexample' || (f.status === 'supported' && f.lemma))
    ) {
      item.status = 'gap';
      item.reason = [
        '请先核对待确认的文字题设。以下推理尚未考虑这些限制。' + item.reason[0],
        'Check the open text assumptions first. The following reasoning omits those restrictions. ' + item.reason[1],
      ];
    }
    return item;
  });
  return { ...analysis, findings, textConditions: conditions };
}
