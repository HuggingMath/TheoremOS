import { useMemo, useState } from 'preact/hooks';
import { QuestionSelect } from './QuestionReview';
import { questions, questionSample, type Question } from './stepQuestion';
import { save, type Translate } from './frame';
import type { Words } from './paperTex';
import { locationText, type Origin, type readManuscript } from './texProof';
import { quickTargets, type QuickTarget } from './quickTargets';
import { selectionReceipt, sourceSelection, type Pick, type PickMethod, type Range } from './sourcePick';

type Props = {
  t: Translate;
  source: string;
  doc: ReturnType<typeof readManuscript>;
  range?: Range;
  pick?: Pick;
  change: (pick?: Pick) => void;
  open: (target: QuickTarget) => void;
  locate: (at: Origin) => void;
  previouslyShown: boolean;
  example: boolean;
};
const message: Record<ReturnType<typeof selectionReceipt>['comparison'], Words> = {
  same: ['位置相同', 'Same location'],
  different: ['位置不同', 'Different locations'],
  'no-suggestion': ['这一段没有起点建议', 'No suggested starting point'],
  unsupported: ['所选片段需要人工核对', 'Manual review needed for this selection'],
};

function Comparison({ t, source, pick, change, open, locate }: Props & { pick: Pick }) {
  const receipt = selectionReceipt(pick);
  const { at, target, suggested } = pick;
  const same = receipt.comparison === 'same';
  const switched = pick.latest && pick.latest.start !== at.start;
  function review(item: QuickTarget) {
    open(item.kind === 'identity' ? { ...item, previewRoles: !item.definitions } : item);
  }
  return (
    <section class="sheet pick-panel">
      <h2>{t('原句与建议', 'Your selection and the suggestion')}</h2>
      {pick.question && <p>{t(...questions[pick.question])}</p>}
      <p class="pick-summary" role="status">
        {t(...message[receipt.comparison])}
      </p>
      <div class="pick-box">
        <strong>
          {t('我选的原句', 'My selection')} · {locationText(at)}
        </strong>
        <code>{source.slice(at.start, at.end)}</code>
        <div class="row">
          {target && (
            <button class="primary" onClick={() => review(target)}>
              {t('核对我选的原句', 'Check my selection')}
            </button>
          )}
          <button class="plain" onClick={() => locate(at)}>
            {t('定位原句', 'Locate source')}
          </button>
        </div>
      </div>
      {suggested && !same && (
        <div class="pick-box pick-alternative">
          <strong>
            {t('页面建议', 'Suggestion')} · {locationText(suggested.at)}
          </strong>
          <code>{source.slice(suggested.at.start, suggested.at.end)}</code>
          {source.slice(at.start, at.end) === suggested.text && (
            <p>
              {t('两处写法相同，修改前请核对位置。', 'The formulas are identical. Check the location before editing.')}
            </p>
          )}
          <button onClick={() => review(suggested)}>{t('核对建议位置', 'Check suggested step')}</button>
        </div>
      )}
      {same && (
        <p class="fine">
          {t('页面建议也是 ', 'The page also suggested ')}
          {locationText(at)}
        </p>
      )}
      {pick.first && pick.latest && (
        <p>
          {t('首次打开', 'First opened')} {locationText(pick.first)} · {t('最近打开', 'Last opened')}{' '}
          {locationText(pick.latest)}
        </p>
      )}
      {switched && (
        <label>
          {t('改选原因（选填）', 'Reason for switching (optional)')}
          <select
            value={pick.reason ?? ''}
            onChange={e => change({ ...pick, reason: (e.currentTarget.value || undefined) as Pick['reason'] })}
          >
            <option value="">{t('暂不填写', 'Leave blank')}</option>
            <option value="premise">{t('先查前提或定义', 'Check a premise or definition first')}</option>
            <option value="other-step">{t('另一处更接近我的疑问', 'Another step better fits my question')}</option>
            <option value="unsupported">{t('原句暂时无法核对', 'The original selection was unsupported')}</option>
            <option value="changed-mind">{t('重新考虑了核对范围', 'Reconsidered the scope')}</option>
          </select>
        </label>
      )}
      <details>
        <summary>{t('查看位置记录', 'View position record')}</summary>
        <p class="fine">
          {t(
            '仅在本机生成。包括位置和选择记录，省去原文与姓名。',
            'Generated on this device. Includes positions and choices, omitting source text and names.',
          )}
        </p>
        <pre>{JSON.stringify(receipt, null, 2)}</pre>
        <button onClick={() => save('Selection.json', JSON.stringify(receipt, null, 2) + '\n')}>
          {t('下载位置记录', 'Save position record')}
        </button>
      </details>
      <button class="plain" onClick={() => change()}>
        {t('重新选句', 'Select again')}
      </button>
    </section>
  );
}

export function PickPanel(props: Props) {
  const { source, doc, t, range, pick, change, previouslyShown, example } = props;
  const [question, choose] = useState<Question | undefined>(
    example && source === questionSample ? 'direction' : undefined,
  );
  const list = useMemo(() => quickTargets(source, doc), [source, doc]);
  if (pick) return <Comparison {...props} pick={pick} />;
  const selection = range && sourceSelection(source, list.targets, range);
  const hits = selection?.hits ?? [];
  const match = hits.length === 1 ? hits[0] : undefined;
  const at = match?.at ?? selection?.at;
  function lock(method: PickMethod, target?: QuickTarget) {
    const pos = target?.at ?? at;
    if (pos) change({ at: pos, method, target, question, previouslyShown, example, suggested: list.guide?.suggested });
  }
  return (
    <section class="sheet pick-panel">
      <h2>{t('想核对哪一步？', 'Which step do you want to check?')}</h2>
      <p>
        {t(
          '在原稿中选中一段公式，或把光标放在等号上。确认后再看页面建议。',
          'Select part of a formula or put the cursor on an equals sign. Confirm your choice to see the suggestion.',
        )}
      </p>
      {source && <QuestionSelect optional t={t} value={question} change={choose} />}
      {previouslyShown && (
        <p class="fine">
          {t(
            '本次已显示过核对选项，位置记录会注明。',
            'Review options have already been shown in this session. The record will reflect this.',
          )}
        </p>
      )}
      {at && hits.length <= 1 && (
        <div class="pick-box" role="status">
          <strong>
            {match ? t('对应原句', 'Matching step') : t('所选片段', 'Selected passage')} · {locationText(at)}
          </strong>
          <code>{source.slice(at.start, at.end)}</code>
          {!match && (
            <p>
              {t(
                '当前选区无法对应一条可核对的公式。可以缩小选区，或记录这个位置。',
                'This selection does not identify a supported step. Narrow it or record this location.',
              )}
            </p>
          )}
          <button class="primary" onClick={() => lock(range?.start === range?.end ? 'cursor' : 'range', match)}>
            {match
              ? t('确认这句，看建议', 'Confirm and compare')
              : t('记录位置，看建议', 'Record position and compare')}
          </button>
        </div>
      )}
      {hits.length > 1 && (
        <p role="status">
          {t('选区内有多处公式。请选择要对照的那一处。', 'Several steps overlap the selection. Choose one to compare.')}
        </p>
      )}
      {range && !selection && (
        <p class="fine" role="status">
          {t('请点入公式内部，或拖选一段原文。', 'Click inside a formula or select some text.')}
        </p>
      )}
      {source && !selection && list.issue && <p role="status">{t(...list.issue)}</p>}
      {source && hits.length !== 1 && !!list.targets.length && (
        <div class="pick-list">
          <h3>
            {hits.length > 1
              ? t('选区内的公式', 'Steps in this selection')
              : t('也可按原稿顺序选择', 'Or choose in source order')}
          </h3>
          <div class="quick-targets">
            {(hits.length > 1 ? hits : list.targets).map(item => (
              <button
                key={item.at.start + '-' + item.at.end}
                onClick={() => lock(hits.length > 1 ? 'multiple' : 'list', item)}
              >
                <span>{locationText(item.at)}</span>
                <code>{source.slice(item.at.start, item.at.end)}</code>
              </button>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
