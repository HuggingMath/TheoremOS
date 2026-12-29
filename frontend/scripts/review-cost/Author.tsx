import { render } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { downloadBlob } from '../../apps/web/client/downloadLean';
import { choices, receipt, Stopwatch, type Reading } from './records';
import { Paper, First, Second, type Material } from './Material';

declare const PACK: { version: string; materials: Record<string, Material> };
const { version, materials } = PACK;
function Session({ code }: { code: string }) {
  const { draft, first, appeal } = materials[code === 'demo' ? 'P10' : code]!;
  const [before, setBefore] = useState<Reading>();
  const [after, setAfter] = useState<Reading>();
  const [choice, select] = useState<Reading['choice']>();
  const [paused, setPaused] = useState(true);
  const [elapsed, setElapsed] = useState(0);
  const timer = useRef(new Stopwatch());
  const done = before?.choice === 'quit' || !!after;
  function pause() {
    const now = performance.now();
    timer.current.pause(now);
    setElapsed(timer.current.seconds(now));
    setPaused(true);
  }
  function resume() {
    if (document.hidden || done) return;
    timer.current.resume(performance.now());
    setPaused(false);
  }
  useEffect(() => {
    const hide = () => {
      if (document.hidden) pause();
    };
    document.addEventListener('visibilitychange', hide);
    window.addEventListener('pagehide', pause);
    resume();
    return () => {
      document.removeEventListener('visibilitychange', hide);
      window.removeEventListener('pagehide', pause);
    };
  }, []);
  useEffect(() => {
    if (paused || done) return;
    const interval = setInterval(() => setElapsed(timer.current.seconds(performance.now())), 250);
    return () => clearInterval(interval);
  }, [paused, done]);
  function commit() {
    if (paused || document.hidden || !choice || done) return;
    const now = performance.now();
    const seconds = timer.current.seconds(now);
    if (seconds <= 0) return;
    timer.current.pause(now);
    const data = { choice, seconds };
    if (before) setAfter(data);
    else {
      setBefore(data);
      if (choice !== 'quit') {
        timer.current = new Stopwatch();
        setElapsed(0);
        select(undefined);
        resume();
      }
    }
    window.scrollTo(0, 0);
  }
  if (done && before) {
    const row = receipt.parse({ version, code, before, after: after ?? null });
    return (
      <section class="sheet">
        <h1>{code === 'demo' ? '练习结束' : '核查已结束'}</h1>
        <p>
          初审　{choices[before.choice]} · {before.seconds} 秒
        </p>
        {after && (
          <p>
            复议　{choices[after.choice]} · {after.seconds} 秒
          </p>
        )}
        <p>
          {code === 'demo' ? '练习回执会自动排除。' : '请将回执文件交还组织者。'}
          回执只含材料版本、编号、两次选择和各自用时。
        </p>
        <button
          class="primary"
          onClick={() =>
            downloadBlob(
              new Blob([JSON.stringify(row, null, 2)], { type: 'application/json' }),
              'Review-' + code + '.json',
            )
          }
        >
          下载{code === 'demo' ? '练习' : ''}回执
        </button>
      </section>
    );
  }
  return (
    <>
      <div class="row intro">
        <h1>{before ? '读过复议后，你会改稿吗？' : '末步推理需要修改吗？'}</h1>
        <div class="row">
          <span>
            {code === 'demo' ? '练习' : code} · {Math.floor(elapsed)} 秒
          </span>
          <button onClick={paused ? resume : pause}>{paused ? '继续核查' : '暂停计时'}</button>
        </div>
      </div>
      {paused ? (
        <section class="sheet">
          <h2>计时已暂停</h2>
          <p>点击「继续核查」后恢复显示稿件。</p>
        </section>
      ) : (
        <div class="spread">
          <div>
            <Paper draft={draft} />
            {before && <p>你的初审选择　{choices[before.choice]}</p>}
          </div>
          <section class="sheet" key={before ? 'second' : 'first'}>
            {before ? <Second draft={draft} appeal={appeal} /> : <First draft={draft} first={first} />}
            <fieldset>
              <legend>你的判断</legend>
              <div class="options">
                {Object.entries(choices).map(([key, label]) => (
                  <label key={key}>
                    <input
                      type="radio"
                      name="decision"
                      value={key}
                      checked={choice === key}
                      onChange={() => select(key as Reading['choice'])}
                    />
                    {label}
                  </label>
                ))}
              </div>
            </fieldset>
            <button class="primary" disabled={!choice || elapsed <= 0} onClick={commit}>
              {choice === 'quit' ? '结束并记录放弃' : before ? '完成核查' : '记录判断，查看复议'}
            </button>
          </section>
        </div>
      )}
    </>
  );
}
function Author() {
  const [code, setCode] = useState('');
  const [started, start] = useState('');
  const [agree, consent] = useState(false);
  return (
    <>
      <header>
        <strong>TheoremOS</strong>
        <span>单步核查</span>
      </header>
      <div class="container author">
        {started ? (
          <Session code={started} />
        ) : (
          <div class="spread">
            <div class="intro">
              <h1>核对一篇短稿的最后一步</h1>
              <p>先读原稿和初审意见，独立判断是否需要改稿。确认后会出现一条预设异议及复议结果，再做一次判断。</p>
              <p>两个阶段分别计时。中途离开请点暂停，页面切到后台会自动暂停。你可随时放弃。</p>
              <p>材料与结果均在此页面离线处理。关闭页面前请手动保存回执。</p>
              <button class="plain" onClick={() => start('demo')}>
                先练习一次 →
              </button>
            </div>
            <section class="sheet">
              <h2>参加正式核查</h2>
              <label>
                组织者分配的匿名编号
                <input
                  value={code}
                  placeholder="P01 至 P10"
                  maxLength={3}
                  autoComplete="off"
                  onInput={e => setCode(e.currentTarget.value.trim().toUpperCase())}
                />
              </label>
              <label class="tick">
                <input type="checkbox" checked={agree} onChange={e => consent(e.currentTarget.checked)} />
                我首次参加本轮核查，未看过练习或答案，同意交回匿名编号、材料版本、选择和用时。
              </label>
              <button class="primary" disabled={!agree || !Object.hasOwn(materials, code)} onClick={() => start(code)}>
                开始计时
              </button>
            </section>
          </div>
        )}
      </div>
    </>
  );
}
render(<Author />, document.querySelector('main')!);
