import { useState } from 'preact/hooks';
import type { Translate } from './frame';
import { states } from './paperAnalysis';
import { canChallenge, challengeSample, parseConditions, sampleConditions } from './paperChallenge';
import type { Analysis, Challenge, Finding } from './paperTex';

type Props = {
  source: string;
  analysis: Analysis;
  item: Finding;
  t: Translate;
  change: (challenge?: Challenge) => void;
  select: (index: number) => void;
};

export function ChallengeEditor({ source, analysis, item, t, change, select }: Props) {
  const { challenge, findings } = analysis;
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState('');
  const [targets, setTargets] = useState<number[]>([]);
  const [invalid, setInvalid] = useState(false);
  if (!challenge && !canChallenge(item, analysis.marks)) return null;
  function begin() {
    setText(challenge?.given.join('\n') ?? '');
    setTargets(challenge?.targets ?? [item.at.start]);
    setInvalid(false);
    setEditing(true);
  }
  function apply() {
    const given = parseConditions(text);
    if (!given || !targets.length) {
      setInvalid(true);
      return;
    }
    change({ given, targets: [...targets].sort((a, b) => a - b) });
    setEditing(false);
  }
  return (
    <section class="challenge-editor">
      {editing ? (
        <>
          <label>
            {t('补充实数条件', 'Add real assumptions')}
            <textarea
              rows={3}
              maxLength={1400}
              spellcheck={false}
              value={text}
              placeholder={sampleConditions}
              onInput={e => {
                setText(e.currentTarget.value);
                setInvalid(false);
              }}
            />
          </label>
          {source === challengeSample && (
            <button
              class="plain"
              onClick={() => {
                setText(sampleConditions);
                setInvalid(false);
              }}
            >
              {t('填入示例条件', 'Use sample assumptions')}
            </button>
          )}
          <p class="fine">
            {t(
              '每行一条线性等式或不等式。最多 8 条，变量用至多 3 个小写字母表示。',
              'One linear equality or inequality per line. Up to eight conditions and three lowercase variables.',
            )}
          </p>
          <fieldset>
            <legend>{t('用于哪些等式', 'Apply to')}</legend>
            {findings
              .filter(f => canChallenge(f, analysis.marks))
              .map(f => {
                const id = f.at.start;
                return (
                  <label key={id}>
                    <input
                      type="checkbox"
                      checked={targets.includes(id)}
                      onChange={e =>
                        setTargets(e.currentTarget.checked ? [...targets, id] : targets.filter(x => x !== id))
                      }
                    />
                    <span>
                      L{f.at.line} · {f.at.text}
                    </span>
                  </label>
                );
              })}
          </fieldset>
          <p class="fine">
            {t(
              '一次使用一组条件。条件变动后，受影响的意见需重新确认。',
              'One set at a time. Confirm affected decisions again after changes.',
            )}
          </p>
          {invalid && (
            <p role="alert">
              {targets.length
                ? t(
                    '请检查每行的条件，删去重复或超出范围的式子。',
                    'Check each line for duplicate or unsupported assumptions.',
                  )
                : t('请选择至少一条等式。', 'Select at least one equation.')}
            </p>
          )}
          <div class="row">
            <button class="primary" onClick={apply}>
              {t('按条件重查', 'Recheck')} · {targets.length}
            </button>
            <button onClick={() => setEditing(false)}>{t('取消', 'Cancel')}</button>
          </div>
        </>
      ) : (
        <>
          {challenge && (
            <div class="challenge-results">
              <strong>
                {t('适用范围', 'Affected equations')} · {challenge.given.join(' , ')}
              </strong>
              {findings.map(
                (f, i) =>
                  f.assessment &&
                  challenge.targets.includes(f.at.start) && (
                    <button key={f.at.start} aria-pressed={item === f} onClick={() => select(i)}>
                      <span>
                        L{f.at.line} · {f.at.text}
                      </span>
                      <span class={f.status}>
                        {t(...states[f.assessment.before])} → {t(...states[f.status])}
                      </span>
                    </button>
                  ),
              )}
            </div>
          )}
          <div class="row">
            <button onClick={begin}>
              {challenge
                ? t('编辑条件与范围', 'Edit assumptions and scope')
                : t('补充条件并重查', 'Add assumptions and recheck')}
            </button>
            {challenge && (
              <button class="plain" onClick={() => change()}>
                {t('撤回补充条件', 'Remove added assumptions')}
              </button>
            )}
          </div>
        </>
      )}
    </section>
  );
}
