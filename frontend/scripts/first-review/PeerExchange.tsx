import { useLayoutEffect, useRef, useState } from 'preact/hooks';
import { save, type Translate } from './frame';
import type { Decision } from './paperAnalysis';
import {
  peerContent,
  peerFile,
  reviewId,
  matchReply,
  parseReply,
  initialLabels,
  verdicts,
  type PeerInput,
  type PeerReply,
} from './paperPeer';
import { Excerpts } from './PeerExcerpt';
import type { Finding, Words } from './paperTex';

declare const PEER_HTML: string;
const results = {
  accepted: ['回执已附到本式。', 'Reply attached to this step.'],
  duplicate: ['这份回执已经导入。', 'This reply is already attached.'],
  conflict: [
    '同一回执编号的内容有变化，已保留原记录。',
    'This reply ID has different content. The previous reply is retained.',
  ],
  mismatch: [
    '稿件、公式或前提不同。请打开对应版本，选中原式后再导入。',
    'The manuscript, step or assumptions differ. Open the matching version and select the original step.',
  ],
  invalid: ['无法读取回执，请选择合作者下载的 JSON。', 'Select the reply JSON downloaded by the collaborator.'],
  downloaded: [
    '已生成单条复核页。请另存完整记录，以便收回反馈。',
    'Review file prepared. Keep your Record JSON to match replies later.',
  ],
  unavailable: ['请在本机打开离线版或使用 HTTPS 后重试。', 'Open the local file or an HTTPS page and try again.'],
} satisfies Record<string, Words>;

type Props = {
  input: PeerInput;
  item: Finding;
  decision: Decision;
  replies: PeerReply[];
  attach: (reply: PeerReply) => void;
  t: Translate;
  demo: boolean;
};
export function PeerExchange({ input, item, decision, replies, attach, t, demo }: Props) {
  const [include, setInclude] = useState(false);
  const [message, setMessage] = useState<keyof typeof results>();
  const [busy, setBusy] = useState(false);
  const [expanded, setExpanded] = useState(demo);
  const canShare = !!decision.choice || !!decision.note.trim();
  const content = peerContent(input, item, include && canShare ? decision : undefined);
  const current = replies.filter(r => r.start === item.at.start);
  const read = useRef(0);
  useLayoutEffect(() => {
    setBusy(false);
    setMessage(undefined);
    setInclude(false);
    return () => {
      read.current++;
    };
  }, [item, input.source, decision.choice, decision.note, decision.replacement]);
  async function run(file?: File) {
    const id = ++read.current;
    setBusy(true);
    setMessage(undefined);
    try {
      const review = await reviewId(input, item);
      if (read.current !== id) return;
      if (!file) {
        const html = peerFile(PEER_HTML, { ...content, review });
        save('Peer-L' + item.at.line + '-' + review.slice(0, 8) + '.html', html);
        setMessage('downloaded');
        return;
      }
      if (file.size > 128 * 1024) throw Error('size');
      const reply = parseReply(JSON.parse(await file.text()));
      if (read.current !== id) return;
      const result = matchReply(replies, reply, review, item.at);
      if (result === 'accepted') attach(reply);
      setMessage(result);
    } catch {
      if (read.current === id) setMessage(file && crypto.subtle ? 'invalid' : 'unavailable');
    } finally {
      if (read.current === id) setBusy(false);
    }
  }
  return (
    <section class="peer-exchange">
      <button class="peer-toggle" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
        <span>
          {t('请合作者复核这一条', 'Ask a collaborator')}
          {current.length ? ' · ' + current.length : ''}
        </span>
        <span aria-hidden="true">{expanded ? '−' : '+'}</span>
      </button>
      {expanded && (
        <>
          <p class="fine">
            {t(
              '合作者先看到本式、引用的题设与依据，提交初判后可查看本条复核意见。',
              'This file includes one step, the evidence below and its review. Readers judge the statement before seeing the review.',
            )}
          </p>
          <details>
            <summary>
              {t('预览分享的原文', 'Preview shared source')} ·{' '}
              {content.references.length + 1 + (content.quotes?.length ?? 0)}
            </summary>
            <Excerpts content={content} t={t} />
            {content.author && (
              <div class="reading-steps peer-reply">
                <strong>{content.author.choice ? t(...content.author.choice) : t('作者批注', 'Author note')}</strong>
                {content.author.note && <p>{content.author.note}</p>}
                {content.author.replacement && <p>{content.author.replacement}</p>}
              </div>
            )}
          </details>
          {canShare && (
            <label class="identity-intent">
              <input
                type="checkbox"
                checked={include}
                onChange={e => {
                  setInclude(e.currentTarget.checked);
                  setMessage(undefined);
                }}
              />
              {t('附上我对本式的决定、批注和所选修订', 'Include my decision, note and proposed edit for this step')}
            </label>
          )}
          <div class="mark-actions">
            <button disabled={busy} onClick={() => void run()}>
              {t('下载单条复核页', 'Download review page')}
            </button>
            <label class="upload">
              {t('导入合作者回执', 'Import reply')}
              <input
                type="file"
                accept=".json,application/json"
                disabled={busy}
                onChange={e => {
                  const file = e.currentTarget.files?.[0];
                  e.currentTarget.value = '';
                  if (file) void run(file);
                }}
              />
            </label>
          </div>
          {message && (
            <p class="fine" role="status">
              {t(...results[message])}
            </p>
          )}
        </>
      )}
      {current.map(r => (
        <div class="reading-steps peer-reply" key={r.id}>
          <strong>
            {t(...verdicts[r.verdict])} · {r.id.slice(0, 8)}
          </strong>
          <p>{r.reason}</p>
          <details>
            <summary>
              {t('对原式的初判', 'Initial judgment')} · {t(...initialLabels[r.first])}
            </summary>
            {r.firstNote && <p>{r.firstNote}</p>}
            <small>
              {r.authorShown
                ? t('查看时附有作者意见。', 'Author comments included.')
                : t('查看时未附作者意见。', 'No author comments included.')}
            </small>
          </details>
        </div>
      ))}
    </section>
  );
}
