import { useRef } from 'preact/hooks';
import { save, type Translate } from './frame';
import { Feedback, useLeanCheck } from './FreeProof';
import { leanWebLink, submission, type CheckResult } from './proofDraft';
import { sample } from './setExamples';
import { expandedText, review, suggestion, type Addition } from './setReasoning';
import type { Sentence } from './setSentences';
import { inclusionStart, type Lesson } from './sets';

export type Manuscript = {
  text: string;
  example: boolean;
  additions: Addition[];
  confirmed: boolean;
  result?: CheckResult;
};

function manuscript(text: string, example = false): Manuscript {
  return { text, example, additions: [], confirmed: false };
}

export function ProofMeaning({
  lesson,
  draft,
  t,
  local,
  update,
}: {
  lesson: Lesson;
  draft?: Manuscript;
  t: Translate;
  local: boolean;
  update: (draft: Manuscript) => void;
}) {
  const input = useRef<HTMLTextAreaElement>(null);
  const { pending, cancel, run } = useLeanCheck();
  const example = sample(lesson, t);
  const page = draft ?? manuscript(example, true);
  const { text, additions, confirmed, result } = page;
  const { rows, issue, body } = review(lesson, text, additions);
  const next = issue && suggestion(text, issue);
  const file = body && submission(lesson, body);
  const invalid = t(
    '修改原稿会清除补充步、确认和核验结果。',
    'Editing the original clears additions, confirmation and check results.',
  );

  function change(updated: Manuscript) {
    cancel();
    update(updated);
  }
  function revise(steps: Addition[]) {
    change({ ...manuscript(text, page.example), additions: steps });
  }
  function locate(sentence?: Sentence) {
    const el = input.current!;
    el.focus();
    const pos = sentence?.start ?? text.length;
    el.setSelectionRange(pos, pos + (sentence?.supplement ? 0 : (sentence?.text.length ?? 0)));
    el.scrollIntoView({ block: 'center' });
  }
  function check() {
    if (!confirmed || pending || !body || !file) return;
    if (!local) {
      window.open(leanWebLink(file.source), '_blank', 'noopener,noreferrer');
      return;
    }
    update({ ...page, result: undefined });
    void run(lesson, body, feedback => update({ ...page, result: feedback }));
  }
  function download() {
    const record = {
      lesson: lesson.name,
      claim: lesson.claim,
      example: page.example,
      original: text,
      expanded: expandedText(text, additions),
      additions,
      confirmed,
      status: result?.kind ?? 'unchecked',
      localResult: result,
      issue,
      rows: rows.map((row, index) => ({
        ...row,
        step: index + 1,
        origin: !row.sentence ? 'empty-subset' : row.sentence.supplement ? 'addition' : 'original',
        leanLine: file ? file.firstLine + 1 + index : undefined,
      })),
      source: file ? file.source : undefined,
    };
    save('Reading.json', JSON.stringify(record, null, 2) + '\n');
  }
  return (
    <div class="spread detail meaning">
      <section class="sheet">
        <div class="row">
          <h2>
            <label for="manuscript">
              {page.example ? t('示例原稿', 'Sample proof') : t('我的原稿', 'My original proof')}
            </label>
          </h2>
          {page.example && (
            <button
              class="plain"
              onClick={() => {
                change(manuscript(''));
                input.current?.focus();
              }}
            >
              {t('清空示例，自己写', 'Clear example')}
            </button>
          )}
          {!text && (
            <button class="plain" onClick={() => change(manuscript(example, true))}>
              {t('填入示例', 'Load example')}
            </button>
          )}
        </div>
        <textarea
          ref={input}
          id="manuscript"
          rows={text.includes('\n') ? 7 : 4}
          spellcheck={false}
          autoCapitalize="off"
          autoComplete="off"
          value={text}
          onInput={e => change(manuscript(e.currentTarget.value))}
          placeholder={t('任取 x ∈ …，则 …', 'Take x ∈ … . Then …')}
        />
        <div class="row meaning-tools">
          {lesson.name === 'exclude_shared_left' && (page.example || !text) && (
            <button
              class="plain"
              onClick={() =>
                change(
                  manuscript(
                    t(
                      '任取 x ∈ (A ∪ B) ∖ (A ∪ C)，则 x ∈ A ∪ B，故 x ∈ A。',
                      'Take x ∈ (A ∪ B) ∖ (A ∪ C). Then x ∈ A ∪ B. Hence x ∈ A.',
                    ),
                    true,
                  ),
                )
              }
            >
              {t('试一个错误推断', 'Try an invalid step')}
            </button>
          )}
          {!!additions.length && (
            <button class="plain" onClick={() => revise(additions.slice(0, -1))}>
              {t('撤回上一步补充', 'Undo last addition')}
            </button>
          )}
          {page.example && text !== example && (
            <button class="plain" onClick={() => change(manuscript(example, true))}>
              {t('恢复示例', 'Restore example')}
            </button>
          )}
          <button class="plain" disabled={!text} onClick={download}>
            {t('下载原稿与对照', 'Download reading')}
          </button>
        </div>
        {issue && (
          <div class="notice" role="status">
            <strong>
              {issue.witness
                ? t('这一步有反例', 'Counterexample to this step')
                : next
                  ? t('有一步可以展开', 'A step to spell out')
                  : t('请核对这里', 'Review this point')}
            </strong>
            {issue.sentence && (
              <button class="plain quote" onClick={() => locate(issue.sentence)}>
                {issue.sentence.text}
              </button>
            )}
            <p>{t(...issue.reason)}</p>
            {issue.witness && <div class="witness">{issue.witness.join('  ·  ')}</div>}
            {next && (
              <button onClick={() => revise([...additions, next])}>
                {t('在对照中补入 ', 'Add to reading · ') + next.text}
              </button>
            )}
          </div>
        )}
        {file && (
          <div class="meaning-confirm">
            <label class="tick">
              <input
                type="checkbox"
                checked={confirmed}
                onChange={e => change({ ...page, confirmed: e.currentTarget.checked, result: undefined })}
              />
              {t(
                '我已逐句核对，译法和补充的步骤符合我的原意。',
                'I checked each interpretation and added step against my intended argument.',
              )}
            </label>
            <div class="row">
              <button class="primary" disabled={!confirmed || pending} onClick={check}>
                {pending
                  ? t('核验中…', 'Checking…')
                  : local
                    ? t('用本机 Lean 核验', 'Check with local Lean')
                    : t('在 Lean Web 打开译稿 ↗', 'Open translation in Lean Web ↗')}
              </button>
              <button onClick={() => save('Translated.lean', file.source)}>
                {t('下载 Lean 译稿', 'Download Lean file')}
              </button>
            </div>
            <p>
              {local
                ? t(
                    '本机 Lean 4.37.1 只接收题号和译出的证明代码。',
                    'Local Lean 4.37.1 receives the exercise ID and translated proof code only.',
                  )
                : t(
                    '点开后，live.lean-lang.org 会收到题目和代码。请在新标签页查看结果。',
                    'Opening Lean Web sends the exercise and code to live.lean-lang.org. Read its result in the new tab.',
                  )}
            </p>
            {result && (
              <div class="guide" role="status">
                {result.kind === 'complete' ? (
                  <>
                    <strong>{t('Lean 已核验这份形式证明', 'Lean checked this formal proof')}</strong>
                    <p>
                      {t('公理依赖', 'Axioms used')} · {result.axioms.join(', ')}
                    </p>
                  </>
                ) : (
                  <Feedback {...{ result, t }} focus={line => locate(rows[line - 2]?.sentence)} />
                )}
              </div>
            )}
            <details>
              <summary>{t('查看完整 Lean 译稿', 'View full Lean translation')}</summary>
              <pre>{file.source}</pre>
            </details>
          </div>
        )}
        {(!!additions.length || confirmed) && <p>{invalid}</p>}
        <details>
          <summary>{t('支持哪些写法？', 'Supported notation')}</summary>
          <p>
            {t(
              '限于上面四题，每句写一条成员关系。可以写“任取”“则”“反之”“矛盾”。用逗号、句号或换行分隔。集合只用 A、B、C 和空集，混合运算请加括号。',
              'For these four exercises, use one membership per clause. Try “Take”, “Then”, “Conversely” and “Contradiction”. Separate clauses with commas, periods or line breaks. Use A, B, C and the empty set. Parenthesize mixed operations.',
            )}
          </p>
          <pre>{'x ∈ A ∖ (B ∪ A)\n\\(x\\in A\\setminus(B\\cup A)\\)\n$x\\notin B\\cup A$'}</pre>
          <p>
            {t(
              '每个方向用同一个小写字母表示元素。每题上限 4,000 个字符。点对照里的原句可以回到输入框。',
              'Use one lowercase letter per element throughout each direction. Limit 4,000 characters. Select a quoted clause to find it in your text.',
            )}
          </p>
        </details>
      </section>
      <section class="paper">
        <h2>{t('原句与推理对照', 'Read the proof step by step')}</h2>
        {rows.length === 0 ? (
          <p>{t('从第一条能识别的成员关系开始。', 'Start with a membership statement.')}</p>
        ) : (
          <>
            <p>
              {t('把等式拆成两个包含关系。', 'Prove the two inclusions.')} <code>{inclusionStart}</code>
            </p>
            <ol class="reading">
              {rows.map((row, i) => {
                const written = row.sentence && !row.sentence.supplement;
                return (
                  <li key={i}>
                    {rows[i - 1]?.direction !== row.direction && (
                      <h3>
                        {row.direction === 'forward'
                          ? t('正向包含', 'Forward inclusion')
                          : t('反向包含', 'Reverse inclusion')}
                      </h3>
                    )}
                    <div class="clause">
                      <span>{i + 1}</span>
                      <div>
                        {written ? (
                          <button onClick={() => locate(row.sentence)} class="plain quote">
                            {row.sentence!.text}
                          </button>
                        ) : (
                          <b>{t('本页补充', 'Added by this page')}</b>
                        )}
                        <div class="fact">{row.meaning}</div>
                        <p>
                          {!!row.from.length && (
                            <strong>
                              {t('由第 ' + row.from.join('、') + ' 步', 'From ' + row.from.join(', '))} ·{' '}
                            </strong>
                          )}
                          {t(...row.reason)}
                        </p>
                        <code>{row.lean}</code>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ol>
          </>
        )}
      </section>
    </div>
  );
}
