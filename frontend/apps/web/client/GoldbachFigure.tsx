import { useState } from 'preact/hooks';
import { goldbachData, goldbachLimit, primePairs } from './goldbachData';
import { Rich } from './richText';
import { Icon } from './ui/Icon';

const example = 360;
const pairs = primePairs(example);
const angle = 2 * Math.PI;

function orbit(phase: number) {
  const points = Array.from({ length: 181 }, (_, step) => {
    const azimuth = (angle * step) / 180;
    const turn = 3 * azimuth + phase;
    const radius = 183 + 66 * Math.cos(turn);
    const horizontal = radius * Math.cos(azimuth);
    const vertical = radius * Math.sin(azimuth) * 0.46 + 62 * Math.sin(turn);
    const left = 265 + horizontal * 0.976 + vertical * 0.218;
    const top = 160 - horizontal * 0.218 + vertical * 0.976;
    return left.toFixed(1) + ',' + top.toFixed(1);
  });
  return { path: 'M' + points.join('L') + 'Z', first: points[20], second: points[110] };
}

const orbits = pairs.map((prime, order) => {
  const phase = (angle * order) / pairs.length;
  const thread = orbit(phase);
  return { ...thread, prime, strands: orbit(phase + 0.084).path + orbit(phase + 0.168).path };
});

export function GoldbachArcs({ language }: { language: 'zh' | 'en' }) {
  const tx = (zh: string, en: string) => (language === 'zh' ? zh : en);
  const [index, setIndex] = useState(Math.floor(pairs.length / 3));
  const current = orbits[index]!;
  const move = (offset: number) => setIndex(previous => (previous + offset + pairs.length) % pairs.length);
  return (
    <figure class="prime-arcs">
      <svg
        viewBox="0 -20 530 360"
        role="img"
        aria-label={tx(
          '每条轨道代表 360 的一组无序素数分拆，高亮轨道对应下方等式。',
          'Each orbit represents an unordered prime partition of 360. The highlighted orbit is shown below.',
        )}
        fill="none"
      >
        <defs>
          <linearGradient id="orbit-ink" x1="0" x2="1" y1=".75" y2=".25">
            <stop stop-color="#72aab9" />
            <stop offset=".26" stop-color="#8aded6" />
            <stop offset=".55" stop-color="#bfebd5" />
            <stop offset=".74" stop-color="#8ed5d6" />
            <stop offset="1" stop-color="#629db7" />
          </linearGradient>
        </defs>
        <g stroke="#8fb3b7" stroke-width=".8" opacity=".42">
          <path d="M-10 160H540 M265 -26V342" stroke-dasharray="2 6" />
          <path d="M260 160h10m-5 -5v10 M28 160h8m-4 -4v8 M498 160h8m-4 -4v8" />
        </g>
        <g stroke="url(#orbit-ink)">
          {orbits.map(item => (
            <g key={item.prime}>
              <path d={item.strands} opacity=".36" stroke-width=".75" />
              <path d={item.path} opacity=".9" stroke-width="1.05" />
            </g>
          ))}
        </g>
        <path d={current.path} stroke="#103039" stroke-width="4.5" opacity=".58" />
        <path d={current.path} stroke="#ffbd7c" stroke-width="2.2" />
        {[current.first, current.second].map(point => (
          <g key={point} transform={'translate(' + point + ')'}>
            <circle r="11" fill="#ffbe80" opacity=".2" />
            <circle r="5" fill="#ffbe80" stroke="#fff4d5" stroke-width="1.5" />
          </g>
        ))}
      </svg>
      <figcaption
        onKeyDown={event => {
          if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
            event.preventDefault();
            move(event.key === 'ArrowLeft' ? -1 : 1);
          }
        }}
      >
        <button type="button" onClick={() => move(-1)} aria-label={tx('上一对素数', 'Previous prime pair')}>
          <Icon name="chevron-left" />
        </button>
        <output aria-live="polite" aria-atomic="true">
          <strong>
            {current.prime} + {example - current.prime} = {example}
          </strong>
          <span>
            {tx('素数分拆', 'Prime pair')} {String(index + 1).padStart(2, '0')} / {pairs.length}
          </span>
        </output>
        <button type="button" onClick={() => move(1)} aria-label={tx('下一对素数', 'Next prime pair')}>
          <Icon name="chevron-right" />
        </button>
      </figcaption>
    </figure>
  );
}

const width = 520;
const height = 192;
const start = 4;
const position = (value: number) => (width * (value - start)) / (goldbachLimit - start);

function drawComet() {
  const { counts, first } = goldbachData();
  const ceiling = 100 * Math.ceil(Math.max(...counts) / 100);
  const ordinate = (value: number) => height * (1 - counts[value]! / ceiling);
  const paths = ['', '', ''];
  for (let value = start; value <= goldbachLimit; value += 2) {
    const band = value % 30 === 0 ? 2 : value % 6 === 0 ? 1 : 0;
    paths[band] += `M${position(value).toFixed(1)} ${ordinate(value).toFixed(1)}h.01`;
  }
  return { counts, first, ceiling, ordinate, paths };
}

let comet: ReturnType<typeof drawComet> | undefined;

export function GoldbachFigure({ language, interactive = false }: { language: 'zh' | 'en'; interactive?: boolean }) {
  const tx = (zh: string, en: string) => (language === 'zh' ? zh : en);
  const [even, setEven] = useState(6720);
  const { counts, first, ceiling, ordinate, paths } = (comet ??= drawComet());
  const left = first[even]!;
  const label = tx('哥德巴赫彗星', 'Goldbach’s comet');
  const description = tx('偶数 N 的有序素数对数 R(N)', 'Ordered prime pair count R(N) for even N');
  const value = `N = ${even}, R(N) = ${counts[even]}`;
  return (
    <div class="goldbach-figure">
      <div class="comet-heading">
        <strong>{label}</strong>
        <span>{tx('有序素数对数', 'Ordered prime pairs')} · R(N)</span>
      </div>
      <div class="comet-plot">
        <svg viewBox={`-5 -6 ${width + 10} ${height + 12}`} role="img" aria-label={description}>
          <path
            d={`M0 0H${width} M0 ${height / 2}H${width} M0 ${height}H${width}`}
            stroke="currentColor"
            opacity=".25"
            stroke-dasharray="3 5"
          />
          {paths.map((path, index) => (
            <path
              key={index}
              d={path}
              fill="none"
              stroke={['#6bb8c3', '#bdebe0', '#f6c46f'][index]}
              stroke-width={index === 2 ? 3.2 : 2.6}
              stroke-linecap="round"
            />
          ))}
          {interactive && (
            <g transform={`translate(${position(even)} ${ordinate(even)})`}>
              <path d={`M0 0V${height - ordinate(even)}`} stroke="#ffdd9c" stroke-width="1.6" />
              <circle r="12" fill="#ffcd70" opacity=".22" />
              <circle r="5" fill="#ffce72" stroke="#fff8e7" stroke-width="2" />
            </g>
          )}
        </svg>
        <div class="comet-scale" aria-hidden="true">
          <span>{ceiling}</span>
          <span>{ceiling / 2}</span>
          <span>0</span>
        </div>
        <div class="comet-ticks" aria-hidden="true">
          <span>4</span>
          <span>2048</span>
          <span>4096</span>
          <span>6144</span>
          <span>{goldbachLimit}</span>
        </div>
        {interactive && (
          <input
            type="range"
            min={start}
            max={goldbachLimit}
            step="2"
            value={even}
            aria-label={tx('选择偶数 N', 'Choose an even N')}
            aria-valuetext={value}
            onInput={event => setEven(event.currentTarget.valueAsNumber)}
          />
        )}
      </div>
      <div class="comet-key">
        <span>
          <Rich inline text={'$6 \\nmid N$'} />
        </span>
        <span>
          <Rich inline text={'$6 \\mid N,\\;5 \\nmid N$'} />
        </span>
        <span>
          <Rich inline text={'$30 \\mid N$'} />
        </span>
      </div>
      {interactive && (
        <div class="comet-reader">
          <button
            type="button"
            aria-label={tx('上一个偶数', 'Previous even number')}
            disabled={even === start}
            onClick={() => setEven(even - 2)}
          >
            <Icon name="chevron-left" />
          </button>
          <output aria-live="polite">
            <span>
              {left} + {even - left} = <b>{even}</b>
            </span>
            <span>R(N) = {counts[even]}</span>
          </output>
          <button
            type="button"
            aria-label={tx('下一个偶数', 'Next even number')}
            disabled={even === goldbachLimit}
            onClick={() => setEven(even + 2)}
          >
            <Icon name="chevron-right" />
          </button>
        </div>
      )}
    </div>
  );
}
