import { useEffect, useRef, useState } from 'preact/hooks';
import type { LemmaAlert, LemmaAlertTarget } from '../communityTypes';
import { localizeMessage } from '../i18n';
import { impactLink } from './lemmaImpact';
import { openProblems } from './openProblems';
import type { ProofCall } from './PublicProofRoom';
import { Rich } from './richText';
import { Icon } from './ui/Icon';

const endpoint = '/api/community/research/lemma-alerts';
const catalog = new Map(openProblems.map(item => [item.id, item.title]));
const discussion = (target: LemmaAlertTarget) =>
  '#research-open-' + target.problemId + '@collaboration-' + target.stepId;
type Props = { language: 'zh' | 'en'; call: ProofCall; inbox: boolean };
export function LemmaAlerts({ language, call, inbox }: Props) {
  const tx = (zh: string, en: string) => (language === 'zh' ? zh : en);
  const [items, setItems] = useState<LemmaAlert[]>();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [draft, setDraft] = useState<{ id: string; stepId: string; body: string }>();
  const pending = useRef(false);
  const generation = useRef(0);
  const load = async () => {
    if (pending.current) return;
    const request = ++generation.current;
    try {
      const result = await call<LemmaAlert[]>(endpoint);
      if (request === generation.current) {
        setItems(result);
        setError('');
      }
    } catch {
      if (request === generation.current)
        setError(tx('引理提醒暂时无法更新。', 'Citation alerts could not be refreshed.'));
    }
  };
  useEffect(() => {
    const refresh = () => {
      if (!document.hidden) void load();
    };
    refresh();
    const timer = setInterval(refresh, 30000);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      generation.current++;
      clearInterval(timer);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [call, inbox, language]);
  const send = async (id: string, target?: LemmaAlertTarget) => {
    if (pending.current) return;
    const request = ++generation.current;
    pending.current = true;
    setBusy(true);
    setError('');
    try {
      const result = await call<LemmaAlert[]>(
        endpoint,
        target
          ? { action: 'requestCheck', id, stepId: target.stepId, problemId: target.problemId, body: draft?.body.trim() }
          : { action: 'read', id },
      );
      if (request !== generation.current) return;
      setItems(result);
      if (target) {
        setDraft(undefined);
        location.hash = discussion(target);
      }
    } catch (failure) {
      if (request === generation.current) setError(localizeMessage((failure as Error).message));
    } finally {
      pending.current = false;
      setBusy(false);
    }
  };
  const unread = items?.filter(item => !item.read).length ?? 0;
  if (!inbox)
    return unread ? (
      <a class="lemma-signal" href="#research-inbox" role="status">
        <Icon name="bell-ring" />
        <strong>
          {tx('引理变更', 'Lemma changes')} · {unread}
        </strong>
        <span>
          {tx('查看受影响的推导', 'Inspect dependent steps')} <Icon name="arrow-right" />
        </span>
      </a>
    ) : null;
  if (!items?.length && !error) return null;
  const name = (id: string) => catalog.get(id)?.[language] ?? id;
  return (
    <section class="lemma-notices" aria-label={tx('引理变更', 'Lemma changes')}>
      <header>
        <h2>
          <Icon name="bell" />
          {tx('引理变更', 'Lemma changes')}
        </h2>
        <span>{unread ? tx(unread + ' 条未读', unread + ' unread') : tx('已读', 'Read')}</span>
      </header>
      {error && (
        <p role="alert">
          {error}{' '}
          <button disabled={busy} onClick={() => void load()}>
            {tx('重试', 'Retry')}
          </button>
        </p>
      )}
      {items?.map(({ id, source, targets, read }) => {
        const withdrawn = source.status === 'withdrawn';
        const sourceLabel = name(source.problemId) + ' · #' + source.number;
        const reason = withdrawn ? tx('原引理已撤回', 'Lemma withdrawn') : tx('原引理已修订', 'Lemma revised');
        return (
          <details key={id} class="lemma-event" data-read={read} open={!read || draft?.id === id}>
            <summary>
              <span class="lemma-indicator" data-withdrawn={withdrawn}>
                {reason}
              </span>
              <strong>{sourceLabel}</strong>
              <span>
                {tx(
                  '影响 ' + targets.length + ' 条推导',
                  targets.length === 1 ? '1 affected step' : targets.length + ' affected steps',
                )}
              </span>
              <Icon name="chevron-down" />
            </summary>
            <div class="lemma-links">
              <a href={impactLink(source)}>
                {tx('引用图谱', 'Citation map')} <Icon name="git-branch" />
              </a>
              {source.latestId && (
                <a href={'#research-open-' + source.problemId + '@' + source.latestId}>
                  {tx('查看新版', 'Latest version')} <Icon name="arrow-up-right" />
                </a>
              )}
              {!read && (
                <button type="button" class="lemma-dismiss" disabled={busy} onClick={() => void send(id)}>
                  <Icon name="check-check" /> {tx('标为已读', 'Mark read')}
                </button>
              )}
            </div>
            {targets.map(target => {
              const role =
                target.role === 'author'
                  ? tx('我的推导', 'My contribution')
                  : target.role === 'checker'
                    ? tx('我在复核', 'Checking')
                    : tx('我已评议', 'Reviewed');
              const writing = draft?.id === id && draft.stepId === target.stepId;
              const start = () => {
                const subject = tx(
                  '《' + name(source.problemId) + '》第 ' + source.number + ' 条候选引理',
                  'Candidate lemma #' + source.number + ' in ' + name(source.problemId),
                );
                const question = target.assumption
                  ? tx(
                      '请核对条件「' + target.assumption + '」是否仍然成立，并指出需要补充的依据。',
                      'Does the hypothesis “' +
                        target.assumption +
                        '” still hold? What further justification is needed?',
                    )
                  : tx(
                      '请核对这一步用到的假设，说明哪些仍成立、哪些需要另找依据。',
                      'Which hypotheses still hold here, and which require new justification?',
                    );
                const via =
                  target.distance > 1
                    ? tx(
                        '本步经《' +
                          name(target.direct.problemId) +
                          '》第 ' +
                          target.direct.number +
                          ' 条推导间接引用它。',
                        ' This step relies on it via #' +
                          target.direct.number +
                          ' in ' +
                          name(target.direct.problemId) +
                          '.',
                      )
                    : '';
                setDraft({
                  id,
                  stepId: target.stepId,
                  body:
                    subject +
                    (withdrawn ? tx('已撤回。', ' was withdrawn.') : tx('已有新版。', ' has been revised.')) +
                    via +
                    '\n\n' +
                    question,
                });
              };
              return (
                <div class="lemma-effect" key={target.stepId}>
                  <div>
                    <div class="lemma-trail">
                      <span>{role}</span>
                      <span>
                        {target.distance === 1
                          ? tx('直接引用', 'Direct')
                          : tx('经 #' + target.direct.number + ' 间接引用', 'Via #' + target.direct.number)}
                      </span>
                    </div>
                    <a href={discussion(target)}>
                      <strong>
                        {name(target.problemId)} · #{target.number}
                      </strong>
                    </a>
                    <div class="lemma-excerpt">
                      <Rich text={target.excerpt} />
                    </div>
                  </div>
                  <div class="lemma-effect-actions">
                    {target.checkers ? (
                      <a href={discussion(target)}>
                        {tx('查看联合复核', 'View check')} <Icon name="arrow-right" />
                      </a>
                    ) : (
                      !writing && (
                        <button class="lemma-start" type="button" disabled={busy} onClick={start}>
                          <Icon name="users" /> {tx('发起联合复核', 'Request a joint check')}
                        </button>
                      )
                    )}
                  </div>
                  {writing && !target.checkers && (
                    <form
                      class="lemma-ask"
                      onSubmit={event => {
                        event.preventDefault();
                        void send(id, target);
                      }}
                    >
                      <label>
                        {tx('请同行核对什么？', 'What should colleagues check?')}
                        <textarea
                          required
                          rows={4}
                          value={draft.body}
                          maxLength={800}
                          onInput={event => setDraft({ ...draft, body: event.currentTarget.value })}
                        />
                      </label>
                      <div>
                        <span>
                          {tx(
                            '确认后在这条推导下公开邀请。',
                            'This will post a public invitation on the selected step.',
                          )}
                        </span>
                        <button type="button" disabled={busy} onClick={() => setDraft(undefined)}>
                          {tx('取消', 'Cancel')}
                        </button>
                        <button class="lemma-start" type="submit" disabled={busy || !draft.body.trim()}>
                          {tx('公开发起复核', 'Publish request')}
                        </button>
                      </div>
                    </form>
                  )}
                </div>
              );
            })}
          </details>
        );
      })}
    </section>
  );
}
