import { useMemo, useState } from 'preact/hooks';
import { save, type Translate } from './frame';
import { label } from './argumentEvidence';
import { SaveIntent } from './ProofIntentReview';
import type { Audience } from './texAuthor';
import { pointText } from './affine';
import {
  recheckStep,
  recheckReport,
  recheckFeedback,
  selectedLemma,
  type RecheckInput,
  type RecheckOptions,
} from './chainRecheck';
import { locationText, siteOf, type Origin } from './texProof';
import type { Feedback } from './stepQuestion';

type Props = {
  options: RecheckOptions;
  prior?: RecheckInput | null;
  level?: Audience;
  t: Translate;
  example: boolean;
  locate: (at: Origin) => void;
  back: () => void;
};
function chooseLemma(options: RecheckOptions, start: number): RecheckInput {
  const lemma = selectedLemma(options, start);
  const names = options.v.r.audit.draft.names;
  const mapping: Record<string, string> = {};
  if (lemma && !Array.isArray(lemma)) {
    for (const [i, name] of lemma.names.entries()) mapping[name] = names.includes(name) ? name : (names[i] ?? '');
  }
  return { kind: 'lemma', start, mapping };
}
export function ChainRecheckReview({ options: o, t, example, locate, back, prior, level }: Props) {
  const { v, first, local, standing, lemmas } = o,
    r = v.r;
  const at = first.step.final ? r.targets[0]! : siteOf(r, first.step.line);
  const choices: { name: string; value: RecheckInput }[] = [];
  if (local.length)
    choices.push({ name: t('本段还有可用的依据', 'Other facts in this proof'), value: { kind: 'lines', lines: [] } });
  if (standing.length)
    choices.push({
      name: t('前文已有适用条件', 'A standing assumption applies'),
      value: { kind: 'context', start: standing[0]!.at.start },
    });
  if (lemmas.length)
    choices.push({
      name: t('这里用了前面的引理', 'I used an earlier lemma'),
      value: chooseLemma(o, lemmas[0]!.at.start),
    });
  choices.push(
    { name: t('补充一条条件', 'Add a condition'), value: { kind: 'typed', text: '' } },
    { name: t('这里是有意省略', 'I omitted this intentionally'), value: { kind: 'omitted' } },
  );
  const [input, setInput] = useState<RecheckInput>(() => prior ?? choices[0]!.value);
  const [checked, setChecked] = useState(!!prior);
  const [preview, setPreview] = useState(false);
  const [feedback, rate] = useState<Feedback | null>(null);
  const result = useMemo(() => (checked ? recheckStep(o, input, t) : undefined), [o, input, checked, t]);
  const record = preview && result && typeof result !== 'string' ? recheckFeedback(result, example, feedback) : '';
  function change(value: RecheckInput) {
    setInput(value);
    setChecked(false);
    setPreview(false);
    rate(null);
  }
  const lemma = input.kind === 'lemma' ? selectedLemma(o, input.start) : undefined;
  const condition = input.kind === 'context' ? input.start : input.kind === 'lemma' ? input.also : undefined;
  const clause = standing.find(c => c.at.start === condition);
  const lines = (items: string[]) => items.map(line => <div class="change-lines lemma-formula">{line}</div>);
  return (
    <section class="sheet lemma-review chain-repair">
      <div class="row">
        <h2>{t('对原判断提出异议', 'Reconsider a finding')}</h2>
        <button class="plain" onClick={back}>
          {t('撤回异议，返回原判断', 'Withdraw and return')}
        </button>
      </div>
      <div class="chain-verdict pending lemma-evidence">
        <button class="plain" onClick={() => locate(at)}>
          {locationText(at)} · {first.step.goals.map(g => g.text).join(' ∧ ')} · {label(first.status, t)}
        </button>
        <div>
          {t('原判断所用依据', 'Original evidence')} · {first.evidence!.given.map(c => c.text).join(' ∧ ') || '∅'}
        </div>
        <div>
          {t('原反例', 'Original counterexample')} · {pointText(o.point)}
        </div>
      </div>
      {!!v.required.length && (
        <small>
          {t('必须经过', 'Required')} · {v.required.map(id => siteOf(r, id).text).join(', ')}
        </small>
      )}
      <label>
        {t('需要重新考虑什么？', 'What needs reconsideration?')}
        <select
          aria-label={t('异议原因', 'Reason for reconsideration')}
          value={input.kind}
          onChange={e => change(choices.find(c => c.value.kind === e.currentTarget.value)!.value)}
        >
          {choices.map(c => (
            <option value={c.value.kind}>{c.name}</option>
          ))}
        </select>
      </label>
      {input.kind === 'lines' && (
        <div class="lemma-options">
          {local.map(f => {
            const where = siteOf(r, f.line),
              name = locationText(where) + ' ' + f.claim.text;
            const chosen = input.lines.includes(f.line);
            return (
              <div class="lemma-option">
                <label>
                  <input
                    type="checkbox"
                    aria-label={t('补用 ', 'Use ') + name}
                    checked={chosen}
                    onChange={() =>
                      change({
                        kind: 'lines',
                        lines: chosen ? input.lines.filter(id => id !== f.line) : [...input.lines, f.line],
                      })
                    }
                  />
                  {name}
                </label>
                <button class="plain" onClick={() => locate(where)}>
                  {t('定位', 'Locate')}
                </button>
              </div>
            );
          })}
        </div>
      )}
      {input.kind === 'typed' && (
        <label>
          {t('补充条件', 'Added condition')}
          <input
            aria-label={t('补充条件', 'Added condition')}
            type="text"
            value={input.text}
            placeholder="s > -1"
            onInput={e => change({ kind: 'typed', text: e.currentTarget.value })}
          />
        </label>
      )}
      {input.kind === 'lemma' && (
        <>
          <label>
            {t('前文引理或定理', 'Earlier lemma or theorem')}
            <select
              aria-label={t('前文引理', 'Prior lemma')}
              value={input.start}
              onChange={e => change(chooseLemma(o, Number(e.currentTarget.value)))}
            >
              {lemmas.map(b => (
                <option value={b.at.start}>
                  {locationText(b.at)} · {b.title || b.label || r.source.slice(b.at.start, b.at.end).slice(0, 70)}
                </option>
              ))}
            </select>
          </label>
          {Array.isArray(lemma) ? (
            <p role="alert">{t(...lemma)}</p>
          ) : (
            lemma && (
              <>
                <div class="lemma-quote">
                  <button class="plain" onClick={() => locate(lemma.at)}>
                    {t('定位引理', 'Locate statement')}
                  </button>
                  <div class="change-lines">{lemma.quote}</div>
                </div>
                <fieldset class="lemma-fields">
                  <legend>{t('核实变量对应', 'Check the variable mapping')}</legend>
                  <div class="row">
                    {lemma.names.map(name => (
                      <label>
                        {name} →
                        <select
                          aria-label={t('代入变量 ', 'Map variable ') + name}
                          value={input.mapping[name]}
                          onChange={e =>
                            change({ ...input, mapping: { ...input.mapping, [name]: e.currentTarget.value } })
                          }
                        >
                          <option value="" disabled>
                            {t('选择', 'Select')}
                          </option>
                          {r.audit.draft.names.map(n => (
                            <option value={n}>{n}</option>
                          ))}
                        </select>
                      </label>
                    ))}
                  </div>
                </fieldset>
              </>
            )
          )}
        </>
      )}
      {(input.kind === 'context' || input.kind === 'lemma') && !!standing.length && (
        <>
          <label>
            {t('前文条件', 'Standing assumption')}
            <select
              aria-label={t('前文条件', 'Standing assumption')}
              value={condition ?? ''}
              onChange={e => {
                const value = e.currentTarget.value;
                change(
                  input.kind === 'lemma'
                    ? { ...input, also: value ? Number(value) : undefined }
                    : { kind: 'context', start: Number(value) },
                );
              }}
            >
              {input.kind === 'lemma' && <option value="">{t('只按本段核对', 'Use this proof alone')}</option>}
              {standing.map(c => (
                <option value={c.at.start}>
                  {locationText(c.at)} · {c.text}
                </option>
              ))}
            </select>
          </label>
          {clause && (
            <button class="plain" onClick={() => locate(clause.at)}>
              {t('定位前文条件', 'Locate assumption')}
            </button>
          )}
        </>
      )}
      {(clause || input.kind === 'typed') && (
        <p>
          {t(
            '请核实条件适用于本段。复查会显示它对原反例和后文的影响。',
            'Confirm that this assumption applies here. The review shows its effect on the counterexample and later steps.',
          )}
        </p>
      )}
      {input.kind === 'omitted' && (
        <p>{t('按本段题设和此前有依据的步骤重算。', 'Recheck using the premises and justified earlier steps.')}</p>
      )}
      {(!result || typeof result === 'string') && (
        <button class="primary" onClick={() => setChecked(true)}>
          {t('按我的依据重算', 'Recheck with my evidence')}
        </button>
      )}
      {typeof result === 'string' ? (
        <p role="alert">{result}</p>
      ) : (
        result && (
          <div class="lemma-evidence">
            <div
              class={
                'chain-verdict' +
                (result.record.after === 'valid' && result.record.outcome !== 'unavailable' ? '' : ' pending')
              }
              role="status"
            >
              <strong>{result.title}</strong>
              <div>{result.summary}</div>
            </div>
            <h3>{t('作者指出的依据', 'Evidence supplied by the author')}</h3>
            {lines(result.evidence)}
            <h3>{t('重验原反例', 'Replay the original counterexample')}</h3>
            {lines(result.replay)}
            <h3>{t('本步重算', 'Recomputed step')}</h3>
            {lines(result.finding)}
            <h3>{t('逐步复查', 'Recheck the proof')}</h3>
            <div>{result.goal}</div>
            {lines(result.subsequent)}
            {result.states.map(s => (
              <div class="chain-row">
                <button class="plain" onClick={() => locate(s.at)}>
                  {s.text}
                </button>
              </div>
            ))}
            <div class="row">
              <button onClick={() => save('TheoremOS-recheck.md', recheckReport(result, t))}>
                {t('下载复查报告（含原文）', 'Save review with source')}
              </button>
              <button class="plain" aria-expanded={preview} onClick={() => setPreview(!preview)}>
                {t('预览异议反馈', 'Preview review feedback')}
              </button>
            </div>
            <SaveIntent t={t} review={v} input={input} level={level} />
            {preview && (
              <>
                <label>
                  {t('这次复查回应了你的异议吗？', 'Did this address your objection?')}
                  <select
                    aria-label={t('复查评价', 'Review rating')}
                    value={feedback ?? ''}
                    onChange={e => rate((e.currentTarget.value || null) as Feedback | null)}
                  >
                    <option value="">{t('暂不评价', 'Skip')}</option>
                    <option value="yes">{t('是', 'Yes')}</option>
                    <option value="partly">{t('部分回应', 'Partly')}</option>
                    <option value="no">{t('没有', 'No')}</option>
                  </select>
                </label>
                <pre>{record}</pre>
                <button onClick={() => save('TheoremOS-recheck.json', record)}>
                  {t('下载异议反馈', 'Save review feedback')}
                </button>
              </>
            )}
          </div>
        )
      )}
    </section>
  );
}
