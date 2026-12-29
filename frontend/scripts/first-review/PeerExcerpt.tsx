import type { Translate } from './frame';
import type { PeerContent, Excerpt } from './paperPeer';

export function Excerpts({ content, t }: { content: PeerContent; t: Translate }) {
  function cite(at: Excerpt) {
    return (
      <div class={at.text.length > 20 ? 'peer-cite long-cite' : 'peer-cite'} key={at.line + '-' + at.column}>
        <small>
          L{at.line} · {t('第 ' + at.column + ' 列', 'Column ' + at.column)}
          {at.role ? ' · ' + t(...at.role) : ''}
        </small>
        <code>{at.text}</code>
      </div>
    );
  }
  return (
    <>
      <div class="peer-target">{cite(content.target)}</div>
      {content.quotes?.map(q => (
        <div class="peer-quote" key={q.line + '-' + q.column + '-' + q.text.length}>
          <strong>{t('原文题设', 'Quoted assumption')}</strong>{' '}
          <small>
            L{q.line} · {t('第 ' + q.column + ' 列', 'Column ' + q.column)}
          </small>
          <p>{q.text}</p>
          <small>
            {q.reading ? t('作者读法', 'Author reading') + ' · ' + q.reading : t('需人工核对', 'Check manually')}
          </small>
        </div>
      ))}
      {content.assumptions.map((a, i) => (
        <p class="fine" key={i}>
          {t(...a)}
        </p>
      ))}
      {!!content.references.length && (
        <div class="peer-citations">
          <strong>{t('引用的条件与步骤', 'Cited conditions and steps')}</strong>
          {content.references.map(cite)}
        </div>
      )}
    </>
  );
}
