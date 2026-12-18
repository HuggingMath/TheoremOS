import { useMemo, useState } from 'preact/hooks';
import { jointSourceCurrent, type JointSource, type ResearchQuestion, type StudyGroup } from '../communityTypes';
import { compareEditions } from './manuscriptComparison';
import { Rich } from './richText';
import { Icon } from './ui/Icon';

type Props = {
  group: StudyGroup;
  question: ResearchQuestion;
  language: 'zh' | 'en';
  busy: boolean;
  write: (body: Record<string, unknown>) => Promise<boolean>;
};

type Action = 'edit' | 'sign' | 'publish';

export function JointManuscript({ group, question, language, busy, write }: Props) {
  const tx = (zh: string, en: string) => (language === 'zh' ? zh : en);
  const { editions = [], signatures = [], generation = 0, publication } = question.manuscript ?? {};
  const latest = editions.at(-1);
  const [compare, setCompare] = useState(false);
  const [version, setVersion] = useState<number>();
  const [form, setForm] = useState<{ action: Action; base: number }>();
  const [text, setText] = useState('');
  const [selection, setSelection] = useState<JointSource[]>([]);
  const editing = form?.action === 'edit';
  const saved = latest?.sources ?? [];
  const sources = editing ? selection : saved;
  const outdated = sources.some(source => !jointSourceCurrent(question.board, source));
  const sourceChanged =
    sources.length !== saved.length ||
    sources.some(source => !saved.some(item => item.number === source.number && item.version === source.version));
  const lemmas = (question.board?.lemmas ?? []).filter(
    lemma =>
      sources.some(item => item.number === lemma.number) ||
      (editing && jointSourceCurrent(question.board, { number: lemma.number, version: lemma.versions.length })),
  );
  const [contribution, setContribution] = useState('');
  const [preview, setPreview] = useState(false);
  const me = group.members.find(member => member.mine);
  const signed = signatures.some(item => item.author.id === me?.id);
  const editable = group.members.length === 2 && !publication;
  const previous = editions[version ?? editions.length - 2];
  const difference = useMemo(
    () => (compare && previous && latest ? compareEditions(previous, latest) : undefined),
    [compare, previous, latest],
  );
  const stale = !!form && form.base !== generation;
  const begin = (action: Action) => {
    setCompare(false);
    setPreview(false);
    if (action === 'edit') {
      setText(latest?.body ?? '');
      setSelection(saved);
    }
    setForm({ action, base: generation });
  };
  const save = async (change: Record<string, unknown>) => {
    if (busy || stale || (outdated && change.kind !== 'unsign')) return;
    if (await write({ action: 'manuscript', questionId: question.id, generation, change })) {
      setForm(undefined);
      setContribution('');
      setCompare(false);
      setVersion(undefined);
    }
  };
  if (!group.offer || (!latest && !editable)) return null;
  const source = '#research-open-' + group.offer.problemId + '@';
  const versionLabel = (index: number) => tx(`第 ${index} 版`, `Version ${index}`);
  const title = tx('联合手稿', 'Joint manuscript');
  const currentLabel = versionLabel(editions.length);
  return (
    <section class="joint-paper" aria-label={title}>
      <header>
        <h3>
          <Icon name="book-open" />
          {title}
        </h3>
        {latest && (
          <span class="joint-state" role="status">
            {publication
              ? tx('已公开', 'Published')
              : tx(`${signatures.length} / 2 已署名`, `${signatures.length} / 2 signed`)}
          </span>
        )}
        {!latest && !form && (
          <button type="button" class="button primary joint-start" disabled={busy} onClick={() => begin('edit')}>
            <Icon name="file-pen" />
            {tx('起草手稿', 'Start draft')}
          </button>
        )}
      </header>
      {!latest && !form && (
        <p class="joint-hint">
          {tx(
            '两人可以轮流修订。双方确认同一版本后，才能联合署名发布。',
            'Take turns editing. Both authors must sign the same version before publication.',
          )}
        </p>
      )}
      {latest && (
        <div class="joint-edition">
          <span>
            {currentLabel} · <bdi>{latest.editor.name}</bdi> ·{' '}
            <time dateTime={latest.createdAt}>
              {new Date(latest.createdAt).toLocaleString(language, { dateStyle: 'medium', timeStyle: 'short' })}
            </time>
          </span>
          {editions.length > 1 && !form && (
            <button
              type="button"
              class="community-link joint-compare"
              aria-expanded={compare}
              onClick={() => setCompare(!compare)}
            >
              <Icon name="arrow-left-right" />
              {compare ? tx('查看最新版', 'Read latest') : tx('对照版本', 'Compare versions')}
            </button>
          )}
        </div>
      )}
      {latest &&
        (difference && previous ? (
          <div class="joint-diff">
            <div>
              <select
                aria-label={tx('对照版本', 'Compare with')}
                value={version ?? editions.length - 2}
                onChange={event => setVersion(Number(event.currentTarget.value))}
              >
                {editions.slice(0, -1).map((edition, index) => (
                  <option value={index} key={index}>
                    {versionLabel(index + 1)} · {edition.editor.name}
                  </option>
                ))}
              </select>
              <span>{tx('删去', 'Removed')}</span>
              <div class="joint-prose">
                <Rich text={previous.body} marks={difference.removed} />
              </div>
            </div>
            <div>
              <strong>
                {currentLabel} · <bdi>{latest.editor.name}</bdi>
              </strong>
              <span>{tx('增补', 'Added')}</span>
              <div class="joint-prose">
                <Rich text={latest.body} marks={difference.added} />
              </div>
            </div>
            {(difference.abbreviated || difference.unchanged) && (
              <p class="joint-hint">
                {difference.unchanged
                  ? tx('两版正文相同。', 'Identical text.')
                  : tx('改动较多，列出两版全文。', 'Many changes. Showing both complete texts.')}
              </p>
            )}
          </div>
        ) : (
          (form?.action !== 'edit' || stale) && (
            <div class="joint-prose">
              <Rich text={latest.body} />
            </div>
          )
        ))}
      {!!lemmas.length && (
        <div class="joint-sources">
          <strong>
            {editing ? tx('选择已复核引理', 'Select reviewed lemmas') : tx('手稿依据', 'Supporting lemmas')}
          </strong>
          <p>
            {tx(
              '仅双方可见。公开稿中请写明所需的假设和推导。',
              'Private to both authors. Include necessary assumptions and deductions in the public text.',
            )}
          </p>
          {lemmas.map(lemma => {
            const number = lemma.number;
            const chosen = sources.find(source => source.number === number);
            const version = chosen?.version ?? lemma.versions.length;
            const invalid = !!chosen && !jointSourceCurrent(question.board, chosen);
            const fresh = { number, version: lemma.versions.length };
            const setVersion = (checked: boolean) =>
              setSelection(previous =>
                [...previous.filter(item => item.number !== number), ...(checked ? [fresh] : [])].sort(
                  (left, right) => left.number - right.number,
                ),
              );
            const proof = lemma.versions[version - 1];
            return (
              <div key={number} class="joint-source" data-invalid={invalid}>
                {editing && (
                  <input
                    type="checkbox"
                    aria-label={'L' + number + ' ' + lemma.title}
                    disabled={busy}
                    checked={!!chosen}
                    onChange={event => setVersion(event.currentTarget.checked)}
                  />
                )}
                <details>
                  <summary>
                    <span>
                      L{number} · v{version}
                    </span>
                    {lemma.title}
                    <Icon name="chevron-down" />
                  </summary>
                  <div class="joint-prose">
                    <Rich text={lemma.statement} />
                    {proof && (
                      <>
                        <strong>
                          <bdi>{proof.author.name}</bdi> · {tx('证明', 'Proof')}
                        </strong>
                        <Rich text={proof.body} />
                      </>
                    )}
                  </div>
                </details>
                {invalid && <span>{tx('待核对', 'Recheck')}</span>}
                {editing && invalid && jointSourceCurrent(question.board, fresh) && (
                  <button type="button" class="community-link" disabled={busy} onClick={() => setVersion(true)}>
                    {tx('改用', 'Use')} v{fresh.version}
                  </button>
                )}
              </div>
            );
          })}
          {outdated && (
            <p role="alert">
              {tx(
                '引理或前提有变动。请复核后更新引用，或修订正文并移除该引用，再重新署名。',
                'A lemma or premise changed. Recheck it and update the reference, or revise the text and remove it before signing again.',
              )}
            </p>
          )}
        </div>
      )}
      {latest && form?.action !== 'edit' && (
        <div class="joint-credits">
          {group.members.map(member => {
            const entry = signatures.find(item => item.author.id === member.id);
            return (
              <div key={member.id} data-signed={!!entry}>
                <strong>
                  <Icon name={entry ? 'circle-check' : 'circle-dashed'} />
                  <bdi>{entry?.author.name ?? member.name}</bdi>
                </strong>
                <span>{entry?.contribution ?? tx('待署名', 'Awaiting signature')}</span>
              </div>
            );
          })}
        </div>
      )}
      {publication && (
        <a class="joint-published" href={source + publication}>
          {tx('查看公开讨论中的联合署名稿', 'Read the published contribution')} <Icon name="arrow-up-right" />
        </a>
      )}
      {editable && !form && latest && (
        <footer>
          <button type="button" class="community-link joint-edit" disabled={busy} onClick={() => begin('edit')}>
            <Icon name="square-pen" />
            {tx('修订正文', 'Revise')}
          </button>
          {signed && (
            <button
              type="button"
              class="community-link joint-revoke"
              disabled={busy}
              onClick={() => void save({ kind: 'unsign' })}
            >
              {tx('撤回署名', 'Revoke signature')}
            </button>
          )}
          {!signed && !outdated && (
            <button type="button" class="button primary joint-sign" disabled={busy} onClick={() => begin('sign')}>
              {tx('填写贡献并署名', 'Add contribution and sign')}
            </button>
          )}
          {signatures.length === 2 && !outdated && (
            <button type="button" class="button primary joint-publish" disabled={busy} onClick={() => begin('publish')}>
              {tx('核对发布内容', 'Review publication')}
            </button>
          )}
        </footer>
      )}
      {form && (
        <form
          class="joint-form"
          onSubmit={event => {
            event.preventDefault();
            if (!editable || stale) return;
            void save(
              form.action === 'edit'
                ? { kind: 'edit', body: text, sources: selection }
                : form.action === 'sign'
                  ? { kind: 'sign', contribution }
                  : { kind: 'publish' },
            );
          }}
        >
          {form.action === 'edit' ? (
            <>
              <div class="joint-edition">
                <label for="joint-text">{tx('手稿正文', 'Manuscript text')}</label>
                <button
                  type="button"
                  class="community-link"
                  aria-pressed={preview}
                  onClick={() => setPreview(!preview)}
                >
                  {preview ? tx('继续编辑', 'Continue editing') : tx('预览公式', 'Preview math')}
                </button>
              </div>
              {preview ? (
                <div class="joint-prose">
                  <Rich text={text} />
                </div>
              ) : (
                <textarea
                  id="joint-text"
                  rows={7}
                  required
                  maxLength={8000}
                  value={text}
                  disabled={busy}
                  onInput={event => setText(event.currentTarget.value)}
                  placeholder={tx(
                    '写下论证、所用条件和仍未解决的部分。可使用 LaTeX。',
                    'Write the argument, assumptions and remaining gaps. LaTeX supported.',
                  )}
                />
              )}
              <p class="joint-hint">
                {signatures.length
                  ? tx('保存新版后，双方需重新署名。', 'Saving a revision clears both signatures.')
                  : tx('仅组内可见，每次保存保留一个版本。', 'Private to this group. Each save creates a version.')}
              </p>
            </>
          ) : form.action === 'sign' ? (
            <>
              <label for="joint-contribution">{tx('我的贡献', 'My contribution')}</label>
              <textarea
                id="joint-contribution"
                rows={2}
                required
                maxLength={320}
                disabled={busy}
                value={contribution}
                onInput={event => setContribution(event.currentTarget.value)}
                placeholder={tx(
                  '例如：给出一致界，并核对端点条件。',
                  'For example: derived the uniform bound and checked the endpoints.',
                )}
              />
              <p class="joint-hint">
                {tx(
                  '署名表示同意公开本版正文、双方署名及各自贡献。发布前可撤回署名。',
                  'Signing authorizes publication of this text, both names and contributions. You can revoke before publication.',
                )}
              </p>
            </>
          ) : (
            <p>
              {tx(
                '将以双方名义把上方正文和贡献说明发布为公开回复，发布后锁定本稿。私下讨论和历史版本不公开。',
                'Publish the text and credits above as a joint public reply. This locks the manuscript. Notes and earlier versions stay private.',
              )}{' '}
              <a href={source + group.offer.stepId} target="_blank" rel="noopener noreferrer">
                {tx('原推导 #', 'Source #') + group.offer.number}
              </a>
            </p>
          )}
          {stale && (
            <div role="alert" class="joint-stale">
              {tx(
                '对方已更新手稿或署名。请核对上方最新内容。',
                'Text or signatures changed. Check the latest version above.',
              )}
              {editable && form.action === 'edit' && (
                <button
                  class="community-link"
                  type="button"
                  onClick={() => setForm({ action: 'edit', base: generation })}
                >
                  {tx('保留我的文字，基于最新版继续', 'Keep my text and continue from latest')}
                </button>
              )}
            </div>
          )}
          <footer>
            <button class="community-link" type="button" disabled={busy} onClick={() => setForm(undefined)}>
              {tx('取消', 'Cancel')}
            </button>
            <button
              class="button primary joint-submit"
              disabled={
                busy ||
                stale ||
                !editable ||
                outdated ||
                (form.action === 'edit' && (!text.trim() || (text.trim() === latest?.body && !sourceChanged))) ||
                (form.action === 'sign' && !contribution.trim())
              }
            >
              {form.action === 'edit'
                ? tx('保存版本', 'Save version')
                : form.action === 'sign'
                  ? tx('确认署名', 'Confirm signature')
                  : tx('联合署名发布', 'Publish jointly')}
            </button>
          </footer>
        </form>
      )}
    </section>
  );
}
