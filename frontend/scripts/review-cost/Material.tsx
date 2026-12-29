export type Draft = { problem: string; text: string; source: string; reason: string };
export type Result = {
  verdict: string;
  basis: string;
  flag: boolean;
  local: number | null;
};
export type Appeal = { modelDecision: string; decision: string; basis: string; calculation: string | null };
export type Material = { draft: Draft; first: Result; appeal: Appeal };
export const labels: Record<string, string> = {
  sound: '推理成立',
  incorrect: '推理有误',
  gap: '需补依据',
  uncertain: '待核',
  upheld: '维持意见',
  withdrawn: '撤回意见',
};
function math(text: string) {
  return text
    .replaceAll('$', '')
    .replaceAll('^2', '²')
    .replace(/\\geq?\b/g, '≥')
    .replace(/\\leq?\b/g, '≤')
    .replaceAll('\\pm', '±');
}
export function Paper({ draft }: { draft: Draft }) {
  return (
    <article class="paper">
      <h2>题目与原稿</h2>
      <p>{draft.problem}</p>
      {draft.source && <p>随稿引文 [S1]　{draft.source}</p>}
      <ol>
        {draft.text.split('\n').map((line, i) => (
          <li key={i}>{math(line)}</li>
        ))}
      </ol>
    </article>
  );
}
export function First({ draft, first }: { draft: Draft; first: Result }) {
  return (
    <div>
      <h2>末步初审 · {first.flag ? '请复查' : '未标记'}</h2>
      <p>
        模型判断为「{labels[first.verdict]}」。{math(first.basis)}
      </p>
      {first.local !== null && (
        <p class="notice">
          本机按正文找到了候选反例 {draft.problem[0]} = {first.local}。请核对它是否满足所有前提。
        </p>
      )}
    </div>
  );
}
export function Second({ draft, appeal }: { draft: Draft; appeal: Appeal }) {
  return (
    <div>
      <h2>复议结果 · {labels[appeal.decision]}</h2>
      <p>预设异议　{draft.reason}</p>
      <p>
        模型建议「{labels[appeal.modelDecision]}」。{math(appeal.basis)}
      </p>
      {appeal.calculation && (
        <p class="notice">
          本机核对　{appeal.calculation}。
          {appeal.decision === 'uncertain' ? '原候选已被排除，工作台仍请读者判断末步。' : '候选满足所引条件。'}
        </p>
      )}
    </div>
  );
}
