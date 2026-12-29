import { useState } from 'preact/hooks';
import { save, type Translate } from './frame';
import { audiences, audienceName, type Audience } from './texAuthor';
import { intentReport, saveIntent, type IntentComparison } from './proofIntent';
import type { Origin } from './texProof';
import type { ChainReview } from './chainRepair';
import type { RecheckInput } from './chainRecheck';

type SaveProps = { t: Translate; review: ChainReview; input?: RecheckInput; level?: Audience };
export function SaveIntent({ t, review, input, level }: SaveProps) {
  const [audience, setAudience] = useState<Audience>(level ?? 'graduate');
  const [error, warn] = useState(false);
  async function write() {
    try {
      const text = await saveIntent({
        review,
        choice: { required: review.required, request: input ?? null, audience },
      });
      save('TheoremOS-intent.json', text);
      warn(false);
    } catch {
      warn(true);
    }
  }
  return (
    <div class="lemma-evidence">
      <div class="row">
        <label>
          {t('预期读者', 'Intended readers')}
          <select
            aria-label={t('预期读者', 'Intended readers')}
            value={audience}
            onChange={e => setAudience(e.currentTarget.value as Audience)}
          >
            {audiences.map(a => (
              <option value={a}>{audienceName(a, t)}</option>
            ))}
          </select>
        </label>
        <button onClick={write}>{t('保存证明意图（含原文）', 'Save intent with source')}</button>
      </div>
      <small>
        {t(
          '本地 JSON 含整份原稿和本段选择。下次打开新稿，点「导入上版意图」对照。',
          'The local JSON contains the entire draft and this proof’s choices. Open the next draft and import this file to compare.',
        )}
      </small>
      {error && (
        <p role="alert">
          {t(
            '保存失败，请核对输入长度和浏览器的本地摘要功能。',
            'Could not save. Check the input length and local digest support.',
          )}
        </p>
      )}
    </div>
  );
}

type Props = { view: IntentComparison; t: Translate; locate: (at: Origin) => void; open: () => void };
export function ProofIntentReview({ view: v, t, locate, open }: Props) {
  const ok = v.status === 'verified' || v.status === 'fixed';
  return (
    <section class="sheet lemma-review chain-repair">
      <div class="row">
        <h2>{t('上版证明意图', 'Earlier proof intent')}</h2>
        <span>
          {t('读者', 'Readers')} · {v.audience}
        </span>
      </div>
      <div class={'chain-verdict' + (ok ? '' : ' pending')} role="status">
        <strong>{v.title}</strong>
        <div>
          {t('上版', 'Earlier')} · {v.previous}
        </div>
        <div>
          {t('新稿', 'Current')} · {v.current}
        </div>
      </div>
      {[...v.rows]
        .sort((a, b) => Number(b.changed) - Number(a.changed))
        .map(item => (
          <div class="chain-row">
            <strong>{item.label}</strong>
            {item.changed && <span> · {t('需核对', 'Review')}</span>}
            <div class="lemma-formula">
              {item.changed || !item.at ? item.before : item.before.split(' ')[0]}
              {' → '}
              {item.at ? (
                <button class="plain" onClick={() => locate(item.at!)}>
                  {item.after}
                </button>
              ) : (
                item.after
              )}
            </div>
          </div>
        ))}
      <div class="lemma-evidence">
        {v.notes.map(n => (
          <div class="change-lines">{n}</div>
        ))}
      </div>
      <div class="row">
        <button class="primary" onClick={open}>
          {v.choice
            ? t('确认选择并重算', 'Confirm choices and recheck')
            : v.checkpoints
              ? t('保留勾选式，重查依据', 'Keep selected steps and review evidence')
              : t('手动核对新稿', 'Review current draft manually')}
        </button>
        <button onClick={() => save('TheoremOS-intent-comparison.md', intentReport(v, t))}>
          {t('下载对照报告（含原文）', 'Save comparison with excerpts')}
        </button>
      </div>
      <small>
        {t(
          '点新版位置可回到原文。只核对提取的实数线性式。',
          'Click a current location to select its source. Checks extracted real linear comparisons.',
        )}
      </small>
    </section>
  );
}
