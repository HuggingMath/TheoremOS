import { render } from 'preact';
import { useState } from 'preact/hooks';
import { downloadBlob } from '../../apps/web/client/downloadLean';
import { useReviewClock } from './ReviewTimer';
import type { Attempt, Material, Packet, TrialReceipt } from './comparison';
const { version, materials, code } = JSON.parse(document.querySelector('#materials')!.textContent!) as Packet;
const practice = code === 'demo';
const downstream = {
  '4': '只复查第 4 步',
  '5': '只复查第 5 步',
  both: '两步都需要',
  none: '两步都不用',
  unsure: '暂时无法判断',
};
function format(text: string) {
  return text.replaceAll('$', '').replaceAll('^2', '²').replaceAll('\\ge', '≥').replaceAll('\\le', '≤');
}
function Question({ paper, index, finish }: { paper: Material; index: number; finish: (answer: Attempt) => void }) {
  const clock = useReviewClock();
  const [choice, select] = useState<number>();
  const [located, lock] = useState<number>();
  const [reason, choose] = useState<number>();
  const [dependency, link] = useState<Attempt['downstream']>(null);
  const locked = located !== undefined;
  const [leaving, leave] = useState(false);
  function advance(quit = false) {
    const current = clock.read();
    if (!quit && (!current.running || document.hidden || choice === undefined || current.seconds === 0)) return;
    if (!quit && !locked) {
      lock(current.seconds);
      window.scrollTo(0, 0);
      return;
    }
    if (!quit && (reason === undefined || (paper.paper === 'A' && !dependency))) return;
    const seconds = clock.stop().seconds;
    finish({
      paper: paper.paper,
      assisted: !!paper.comments,
      step: locked ? choice! : null,
      located: located ?? null,
      seconds,
      reason: quit ? null : reason!,
      downstream: quit ? null : dependency,
      quit,
    });
  }
  const atEnd = index === materials.length - 1;
  return (
    <>
      <div class="row trial-tools">
        <span>
          {practice ? '练习' : code}　{index + 1} / {materials.length}　·　
          {paper.comments ? '可参考核查意见' : '独立核查'}
        </span>
        <div class="row">
          <span>{Math.floor(clock.display.seconds)} 秒</span>
          {clock.display.running && <button onClick={clock.stop}>暂停计时</button>}
          <button
            class="plain"
            onClick={() => {
              clock.stop();
              leave(true);
            }}
          >
            中途结束
          </button>
        </div>
      </div>
      {!clock.display.running ? (
        <section class="sheet">
          <h2>{leaving ? '结束本轮核对？' : '计时已暂停'}</h2>
          <p>{leaving ? '可下载已完成的选择。未完成的轮次会单独记录。' : '恢复后继续本题，已确认的选择保留。'}</p>
          <div class="row continue">
            <button
              onClick={() => {
                leave(false);
                clock.resume();
              }}
            >
              继续核查
            </button>
            {leaving && (
              <button class="remove" onClick={() => advance(true)}>
                确认结束
              </button>
            )}
          </div>
        </section>
      ) : (
        <div class="spread trial">
          <article class="paper">
            <h2>题目与原稿</h2>
            <p>{format(paper.problem)}</p>
            <ol class="manuscript">
              {paper.lines.map((line, i) => (
                <li key={i}>
                  {format(line)}
                  {i < paper.given && <small>给定</small>}
                </li>
              ))}
            </ol>
            {paper.comments && (
              <div class="review-comments">
                <h3>核查意见</h3>
                {paper.comments.map((line, i) => (
                  <p key={i}>{format(line)}</p>
                ))}
              </div>
            )}
          </article>
          <section class="sheet">
            <h2>{locked ? '你的判断依据是什么？' : '哪一步的数学结论最先不成立？'}</h2>
            {locked ? (
              <>
                <p>
                  你已选择　{choice === 0 ? '各步结论都成立' : choice === -1 ? '暂时无法判断' : '第 ' + choice + ' 步'}
                </p>
                <fieldset class="answers">
                  <legend>选择最符合你判断的理由</legend>
                  {paper.reasons.map((item, i) => (
                    <label key={i}>
                      <input type="radio" name="reason" checked={reason === i} onChange={() => choose(i)} />
                      {item}
                    </label>
                  ))}
                </fieldset>
                {paper.paper === 'A' && (
                  <label>
                    如果第 3 步改为 x ≥ 0，后面哪一步需要随之复查？
                    <select
                      value={dependency ?? ''}
                      onChange={e => link((e.currentTarget.value || null) as Attempt['downstream'])}
                    >
                      <option value="">请选择</option>
                      {Object.entries(downstream).map(([k, v]) => (
                        <option value={k}>{v}</option>
                      ))}
                    </select>
                  </label>
                )}
              </>
            ) : (
              <>
                <p>按全部给定条件判断。单纯的漏引或编号问题另计。确认后再选理由。</p>
                <fieldset class="answers">
                  <legend>选择第一处，或保留原稿</legend>
                  {paper.lines.map((line, i) =>
                    i < paper.given ? null : (
                      <label key={i}>
                        <input type="radio" name="step" checked={choice === i + 1} onChange={() => select(i + 1)} />第{' '}
                        {i + 1} 步　{format(line)}
                      </label>
                    ),
                  )}
                  <label>
                    <input type="radio" name="step" checked={choice === 0} onChange={() => select(0)} />
                    各步数学结论都成立
                  </label>
                  <label>
                    <input type="radio" name="step" checked={choice === -1} onChange={() => select(-1)} />
                    暂时无法判断
                  </label>
                </fieldset>
              </>
            )}
            <button
              class="primary"
              disabled={
                choice === undefined || (locked && (reason === undefined || (paper.paper === 'A' && !dependency)))
              }
              onClick={() => advance()}
            >
              {!locked ? '确认位置，选择理由' : atEnd ? '完成核查' : '提交本题，继续下一篇'}
            </button>
          </section>
        </div>
      )}
    </>
  );
}
function Compare() {
  const [started, start] = useState(false);
  const [consent, agree] = useState(false);
  const [answers, setAnswers] = useState<Attempt[]>([]);
  const done = answers.length === materials.length || answers.at(-1)?.quit;
  function download() {
    const result: TrialReceipt = { schema: 'theoremos.author-comparison.v1', version, code, consent: true, answers };
    downloadBlob(
      new Blob([JSON.stringify(result, null, 2) + '\n'], { type: 'application/json' }),
      'Compare-' + code + '.json',
    );
  }
  return (
    <>
      <header>
        <strong>
          Theorem<b>OS</b>
        </strong>
        <span>短稿核对</span>
        <span class="end">{practice ? '练习' : '编号 ' + code}</span>
      </header>
      <div class="container author">
        {done ? (
          <section class="sheet">
            <h1>{practice ? '练习结束' : answers.at(-1)?.quit ? '本轮已结束' : '已完成四篇核对'}</h1>
            <p>
              已提交 {answers.filter(a => !a.quit).length}{' '}
              篇。回执记录编号、材料版本、选择及主动秒数。由你决定是否交给组织者。
            </p>
            {practice && <p>练习回执会自动排除。例题中 f(x) = 0 满足前提，其最大值为 0。第 3 步给出的数值缺少依据。</p>}
            <button class="primary" onClick={download}>
              {practice ? '下载练习回执' : '下载对照回执'}
            </button>
          </section>
        ) : started ? (
          <Question
            key={answers.length}
            paper={materials[answers.length]!}
            index={answers.length}
            finish={item => {
              setAnswers([...answers, item]);
              window.scrollTo(0, 0);
            }}
          />
        ) : (
          <div class="spread">
            <div class="intro">
              <h1>{practice ? '试着核对一段推理' : '核对四篇数学短稿'}</h1>
              <p>先判断是否有结论能被反例推翻，再选理由。请用自己的判断作答。确认位置后会锁定这一项。</p>
              <p>
                {practice ? '本例演示带核查意见的阅读方式。' : '两篇提供核查意见，另两篇请独立完成。四篇分别计时。'}
              </p>
            </div>
            <section class="sheet">
              <h2>开始前</h2>
              <p>请在此页核查。切换到后台会暂停并收起题目。你可以随时中途结束。</p>
              <p>页面离线运行。下载文件只记录编号、材料版本、选择和用时。</p>
              <label class="tick">
                <input type="checkbox" checked={consent} onChange={e => agree(e.currentTarget.checked)} />
                {practice
                  ? '我了解本次为练习，回执会自动排除。'
                  : '我首次参加，未看过本轮短稿或答案，同意按编号记录本轮核查。'}
              </label>
              <button
                class="primary"
                disabled={!consent}
                onClick={() => {
                  start(true);
                  window.scrollTo(0, 0);
                }}
              >
                {practice ? '开始练习' : '开始计时'}
              </button>
            </section>
          </div>
        )}
      </div>
    </>
  );
}
render(<Compare />, document.querySelector('main')!);
