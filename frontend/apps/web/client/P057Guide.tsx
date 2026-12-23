import { useState } from 'preact/hooks';
import { locale } from '../i18nLocale';

const en = locale === 'en';
const tr = (zh: string, english: string) => (en ? english : zh);
const vertices = ['A', 'B', 'C'] as const;
type Vertex = (typeof vertices)[number];

export function ChipGuide() {
  const [target, setTarget] = useState<Vertex>('B');
  const [initial, setInitial] = useState(2);
  const [fired, setFired] = useState(false);
  const balance = fired ? { A: initial - 2, B: 1, C: 1 } : { A: initial, B: 0, C: 0 };
  const debt = balance.A < 0;
  const reached = !debt && balance[target] > 0;
  function explain() {
    if (debt)
      return tr(
        'A 只放了 1 枚，发放却要送出 2 枚。B、C 各有一枚，A 还欠一枚，这一步结束时的配置不合格。',
        'A started with one chip but sent out two. B and C each have a chip, yet A owes one. This position cannot be the final one.',
      );
    if (target === 'A')
      return fired
        ? tr(
            '发放后 A 变成了 0。撤回这一步，目标 A 在开局就有筹码。',
            'Firing emptied A. Undo the move. A already has a chip in the starting position.',
          )
        : tr(
            'A 开局就有筹码。目标是 A 时，发放零次就满足要求。再选 B 或 C 试试。',
            'A starts with chips. Zero moves suffice for A. Try choosing B or C.',
          );
    if (fired)
      return tr(
        'A 沿两条边各送出一枚。目标 ' + target + ' 收到一枚，所有点的余额都非负。试试少放一枚，再走同一步。',
        'A sent one chip along each edge. ' +
          target +
          ' received one, and every balance is nonnegative. Try the same move with one fewer chip.',
      );
    return tr(
      '目标 ' + target + ' 现在是空的。A 连着 B 和 C，发放一次要同时给它们各一枚。',
      'Target ' + target + ' is empty. A is adjacent to B and C, so firing A sends one chip to each of them at once.',
    );
  }
  return (
    <section id="guide">
      <h2>{tr('三角图上，两枚筹码够用吗？', 'Are two chips enough on a triangle?')}</h2>
      <p>
        {tr(
          '把两枚筹码都放在三角形的顶点 A。现在请朋友从 A、B、C 中任选一点。你能让他选的点至少有一枚筹码吗？',
          'Put two chips at vertex A of a triangle. A friend picks A, B or C. Can you get at least one chip to the chosen vertex?',
        )}
      </p>
      <p>
        {tr(
          '每走一步，选一个点，沿连到它的每条边各送出一枚。途中可以暂时欠筹码，结束时每个点的余额都要非负。',
          'In one move, choose a vertex and send one chip along each edge out of it. A balance may go negative during play. At the end every balance must be nonnegative.',
        )}
      </p>
      <div class="chip-lesson">
        <div>
          <p class="chip-instruction">
            {tr('点选目标，每次从初始摆法重来', 'Choose a target to restart from the same layout')}
          </p>
          <div class="chip-triangle" role="group" aria-label={tr('选择目标点', 'Choose a target vertex')}>
            <span class="chip-side" aria-hidden="true" />
            {vertices.map(vertex => (
              <button
                key={vertex}
                type="button"
                class={'chip-node chip-' + vertex}
                aria-pressed={target === vertex}
                aria-label={tr(
                  '选择目标 ' + vertex + '，余额 ' + balance[vertex],
                  'Target ' + vertex + ', balance ' + balance[vertex],
                )}
                onClick={() => {
                  setTarget(vertex);
                  setFired(false);
                }}
              >
                <span>{vertex}</span>
                <b>{balance[vertex]}</b>
              </button>
            ))}
          </div>
        </div>
        <div class="chip-play">
          <div role="status" aria-atomic="true">
            <strong>
              {tr('目标 ', 'Target ')}
              {target} ·{' '}
              {reached ? tr('已满足', 'Reached') : debt ? tr('还有欠款', 'In debt') : tr('还差一枚', 'Needs one chip')}
            </strong>
            <div class="chip-count">
              {tr('余额', 'Balances')} (A, B, C) = ({balance.A}, {balance.B}, {balance.C})
            </div>
            <p>{explain()}</p>
          </div>
          <div class="chip-controls">
            <button type="button" onClick={() => setFired(!fired)}>
              {fired ? tr('撤回发放', 'Undo firing') : tr('让 A 发放一次', 'Fire A once')}
            </button>
            <button
              type="button"
              onClick={() => {
                setInitial(initial === 2 ? 1 : 2);
                setFired(false);
              }}
            >
              {initial === 2 ? tr('开局少放一枚', 'Start with one chip') : tr('恢复两枚', 'Restore two chips')}
            </button>
          </div>
        </div>
      </div>
      <p>
        {tr(
          '如果选 A，什么都不用做。如果选 B 或 C，让 A 发放一次，三个点的余额就从 (2, 0, 0) 变为 (0, 1, 1)。',
          'For A, do nothing. For B or C, fire A once. The balances change from (2, 0, 0) to (0, 1, 1).',
        )}
      </p>
      <p>
        <strong>{tr('每次都从同一摆法重新开始。', 'Each choice starts from the same placement. ')}</strong>
        {tr(
          '三种选择都能应付，所以两枚就够了。如果可以等朋友选完再摆，一枚就够，放在他选的点上就行。',
          'Two chips suffice for all three choices. If you could place the chips after hearing the target, a single chip placed there would do.',
        )}
      </p>
      <div class="reader-links">
        <a href="#claim">{tr('看一般情形', 'Read the conjecture')} ↓</a>
        <a href="#gap">{tr('看证明卡在哪里', 'See the gap')} →</a>
      </div>
    </section>
  );
}
