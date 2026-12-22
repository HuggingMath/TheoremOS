import { useMemo, useState } from 'preact/hooks';
import type { OpenProblem } from './openProblems';
import { Icon } from './ui/Icon';

const side = 290;
const height = Math.sqrt(3) / 2;
const points = Array.from({ length: 3 ** 6 }, (_, index) => {
  let column = 0;
  let row = 0;
  for (let place = 0; place < 6; place++) {
    const corner = Math.floor(index / 3 ** place) % 3;
    if (corner === 1) column += 2 ** place;
    if (corner === 2) row += 2 ** place;
  }
  return { left: 70 + (side * (column + row / 2)) / 63, top: 275 - (side * row * height) / 63 };
});
const pins = [80, 380, 540];
const dust = points.map(point => 'M' + point.left.toFixed(2) + ' ' + point.top.toFixed(2) + 'h.01').join('');
const binCount = 64;
const binFor = (distance: number) => Math.min(binCount - 1, Math.floor(distance * binCount));
function measure(pin: number) {
  const center = points[pin]!;
  const bins = new Array<number>(binCount).fill(0);
  const samples = points
    .map(point => {
      const distance = Math.hypot(point.left - center.left, point.top - center.top) / side;
      const bin = binFor(distance);
      bins[bin] = bins[bin]! + 1;
      return { point, distance, bin };
    })
    .sort((first, second) => first.distance - second.distance);
  return { center, samples, bins };
}

export function isDistanceProblem(problem: OpenProblem) {
  return problem.id === 'falconer-plane' || problem.parent?.id === 'falconer-plane';
}

export function DistanceFigure({ language }: { language: 'zh' | 'en' }) {
  const tx = (zh: string, en: string) => (language === 'zh' ? zh : en);
  const [pin, setPin] = useState(pins[0]!);
  const [rank, setRank] = useState(392);
  const { center, samples, bins } = useMemo(() => measure(pin), [pin]);
  const { point, distance, bin } = samples[rank]!;
  const radius = distance * side;
  const value = distance.toFixed(3);
  const preset = pins.indexOf(pin);
  const label = preset < 0 ? '#' + (pin + 1) : String.fromCharCode(65 + preset);
  const change = (step: number) => {
    const start = preset < 0 && step < 0 ? 0 : preset;
    setPin(pins[(start + step + pins.length) % pins.length]!);
  };
  const lower = bin / binCount;
  const upper = (bin + 1) / binCount;
  const emphasized = samples
    .filter(item => item.bin === bin)
    .map(({ point }) => 'M' + point.left.toFixed(2) + ' ' + point.top.toFixed(2) + 'h.01')
    .join('');
  const pick = (svg: SVGSVGElement, clientX: number, clientY: number) => {
    const matrix = svg.getScreenCTM();
    if (!matrix) return;
    const position = new DOMPoint(clientX, clientY).matrixTransform(matrix.inverse());
    let best = Infinity;
    let chosen = pin;
    points.forEach((candidate, index) => {
      const error = (candidate.left - position.x) ** 2 + (candidate.top - position.y) ** 2;
      if (error < best) {
        best = error;
        chosen = index;
      }
    });
    setPin(chosen);
  };
  const locate = (svg: SVGSVGElement, clientX: number) => {
    const box = svg.getBoundingClientRect();
    const requested = Math.max(0, Math.min(1, (clientX - box.left) / box.width));
    const target = binFor(requested);
    let best = Infinity;
    let closest = 0;
    samples.forEach((sample, index) => {
      if (bins[target] && sample.bin !== target) return;
      const delta = Math.abs(sample.distance - requested);
      if (delta < best) {
        best = delta;
        closest = index;
      }
    });
    setRank(closest);
  };
  return (
    <figure class="distance-figure">
      <figcaption>
        <span>{tx('固定中心的距离集', 'Pinned distances')}</span>
        <output aria-live="off">|x − y| = {value}</output>
      </figcaption>
      <svg
        class="distance-plot"
        viewBox="0 0 430 294"
        role="slider"
        tabindex={0}
        aria-label={tx('选择中心点，方向键逐点移动', 'Choose a center with arrow keys')}
        aria-valuemin={1}
        aria-valuemax={points.length}
        aria-valuenow={pin + 1}
        aria-valuetext={tx('中心 ', 'Pin ') + label}
        onClick={event => pick(event.currentTarget, event.clientX, event.clientY)}
        onKeyDown={event => {
          if (event.altKey || event.metaKey || event.ctrlKey) return;
          let next = pin;
          switch (event.key) {
            case 'ArrowLeft':
            case 'ArrowDown':
              next--;
              break;
            case 'ArrowUp':
            case 'ArrowRight':
              next++;
              break;
            case 'Home':
              next = 0;
              break;
            case 'End':
              next = points.length - 1;
              break;
            default:
              return;
          }
          event.preventDefault();
          setPin(Math.min(points.length - 1, Math.max(0, next)));
        }}
      >
        <g class="distance-guides" fill="none">
          {[0.2, 0.4, 0.6, 0.8, 1].map(fraction => (
            <circle key={fraction} cx={center.left} cy={center.top} r={fraction * side} />
          ))}
          <path d={'M0 ' + center.top + 'h430M' + center.left + ' 0v294'} strokeDasharray="3 5" />
        </g>
        <path d={dust} class="distance-dust" strokeLinecap="round" strokeWidth="3.6" />
        <circle
          cx={center.left}
          cy={center.top}
          r={((lower + upper) * side) / 2}
          stroke="currentColor"
          strokeWidth={side / binCount}
          opacity=".26"
          fill="none"
        />
        <circle cx={center.left} cy={center.top} r={radius} class="distance-circle" />
        <path d={emphasized} stroke="#ffe3a0" strokeWidth="6" strokeLinecap="round" />
        <line x1={center.left} y1={center.top} x2={point.left} y2={point.top} stroke="currentColor" strokeWidth="2" />
        {[center, point].map((position, order) => (
          <g key={order} transform={'translate(' + position.left + ' ' + position.top + ')'}>
            <circle r="13" fill="currentColor" opacity=".22" />
            <circle r="5.8" stroke="#112c3c" strokeWidth="2" fill="currentColor" />
            <text
              x={
                Math.abs(point.left - center.left) < 32 && Math.abs(point.top - center.top) < 30
                  ? order
                    ? 13
                    : -26
                  : position.left > 215
                    ? 13
                    : -26
              }
              y={position.top < 36 ? 22 : -10}
              class="distance-label"
            >
              {order ? 'y' : 'x'}
            </text>
          </g>
        ))}
      </svg>
      <div class="distance-profile">
        <div>
          <span>{tx('距离分布', 'Distance profile')}</span>
          <output>
            {lower.toFixed(3)}–{upper.toFixed(3)} ·{' '}
            {tx(`${bins[bin]} 个点`, `${bins[bin]} ${bins[bin] === 1 ? 'pt' : 'pts'}`)}
          </output>
        </div>
        <div class="profile-chart">
          <div class="profile-scale" aria-hidden="true">
            <span>50</span>
            <span>25</span>
            <span>0</span>
          </div>
          <svg
            viewBox="0 0 384 58"
            preserveAspectRatio="none"
            role="img"
            aria-label={tx(
              '各区间的点数，点击选取最近的非空区间',
              'Counts by distance. Select the nearest sampled distance.',
            )}
            onClick={event => locate(event.currentTarget, event.clientX)}
          >
            <path d="M0 57H384M0 30H384M0 3H384" stroke="#bde5df" opacity=".25" strokeDasharray="2 4" />
            {bins.map((count, index) => {
              const size = (54 * count) / 50;
              return (
                <rect
                  key={index}
                  x={index * 6 + 0.5}
                  y={57 - size}
                  width="5"
                  height={size}
                  rx="1"
                  fill={index === bin ? '#ffd18b' : '#77d7cf'}
                  opacity={index === bin ? 1 : 0.78}
                >
                  <title>
                    {index}/64 – {index + 1}/64 · {count}
                  </title>
                </rect>
              );
            })}
            <path d={'M' + (bin * 6 + 3) + ' 1v56'} stroke="#ffda95" strokeWidth="1.5" />
            <circle cx={bin * 6 + 3} cy="3" r="3" fill="#ffda95" />
          </svg>
        </div>
        <div class="profile-axis" aria-hidden="true">
          {[0, 0.25, 0.5, 0.75, 1].map(tick => (
            <span key={tick}>{tick}</span>
          ))}
        </div>
      </div>
      <div class="distance-inputs">
        <button type="button" aria-label={tx('上一个中心', 'Previous center')} onClick={() => change(-1)}>
          <Icon name="chevron-left" />
        </button>
        <span aria-live="polite">
          {tx('中心', 'Pin')} {label}
        </span>
        <button type="button" aria-label={tx('下一个中心', 'Next center')} onClick={() => change(1)}>
          <Icon name="chevron-right" />
        </button>
        <label>
          {tx('距离', 'Radius')}
          <input
            type="range"
            min="0"
            max={samples.length - 1}
            value={rank}
            aria-valuetext={tx(`距离 ${value}`, `Distance ${value}`)}
            onInput={event => setRank(event.currentTarget.valueAsNumber)}
          />
        </label>
      </div>
      <p>
        {tx(
          '点选中心或柱形，查看对应圆环。边长为 1，729 个点分入 64 个等宽区间。有限采样不能判定正测度。',
          'Pick a center or a bar to inspect its annulus. 729 samples in a unit triangle, grouped into 64 equal bins, cannot establish positive measure.',
        )}
      </p>
    </figure>
  );
}
