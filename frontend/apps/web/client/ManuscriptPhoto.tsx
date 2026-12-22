import { useLayoutEffect, useRef, useState } from 'preact/hooks';
import { locale } from '../i18n';
import { anchorSteps, locateSteps, type Notebook, type StepRegion } from './derivationNotebook';
import { Icon } from './ui/Icon';

const tx = (zh: string, en: string) => (locale === 'zh' ? zh : en);
type Point = [number, number];
type Box = StepRegion['box'];
const bounds = ([x, y, right, bottom]: Box) => ({
  left: x / 10 + '%',
  top: y / 10 + '%',
  width: (right - x) / 10 + '%',
  height: (bottom - y) / 10 + '%',
});
function rectangle([a, b]: Point, [x, y]: Point): Box {
  return [Math.min(a, x), Math.min(b, y), Math.max(a, x), Math.max(b, y)];
}
function point(event: PointerEvent, el: HTMLElement): Point {
  const rect = el.getBoundingClientRect();
  const unit = (n: number) => Math.round(Math.max(0, Math.min(1, n)) * 1000);
  return [unit((event.clientX - rect.left) / rect.width), unit((event.clientY - rect.top) / rect.height)];
}
export function ManuscriptPhoto({
  work,
  lines,
  ready,
  disabled,
  onChange,
  select,
}: {
  work: Notebook;
  lines: string[];
  ready: boolean;
  disabled: boolean;
  onChange: (regions: StepRegion[]) => void;
  select: (start: number, end: number) => void;
}) {
  const [zoom, setZoom] = useState(false);
  const [drawing, setDrawing] = useState(false);
  const [preview, setPreview] = useState<Box>();
  const first = useRef<Point>();
  const frame = useRef<HTMLDivElement>(null);
  const regions = work.regions ?? [];
  const mapped = regions.map(region => locateSteps(lines, region));
  const exact = mapped.findIndex(range => range?.start === work.start && range.end === work.end);
  const active = (i: number) => {
    const range = mapped[i];
    return !!range && (exact >= 0 ? i === exact : range.start <= work.end && range.end >= work.start);
  };
  function focusRegion() {
    const el = frame.current;
    const button = el?.querySelector<HTMLElement>('[data-highlighted="true"]');
    if (!el || !button || drawing) return;
    const mark = button.getBoundingClientRect();
    const viewport = el.getBoundingClientRect();
    if (mark.left < viewport.left || mark.right > viewport.right)
      el.scrollLeft += mark.left - viewport.left + (mark.width - el.clientWidth) / 2;
    if (mark.top < viewport.top || mark.bottom > viewport.bottom)
      el.scrollTop += mark.top - viewport.top + (mark.height - el.clientHeight) / 2;
  }
  useLayoutEffect(focusRegion, [work.start, work.end, work.regions, zoom, ready, drawing]);
  function stop() {
    first.current = undefined;
    setDrawing(false);
    setPreview(undefined);
  }
  useLayoutEffect(stop, [work.photo, work.start, work.end, ready, disabled]);
  const remaining = () => regions.filter((_, i) => i !== exact);
  const label = work.start === work.end ? String(work.start + 1) : work.start + 1 + '–' + (work.end + 1);
  return (
    <div class="nb-map">
      <div class="nb-photo" ref={frame} data-zoom={zoom}>
        <div class="nb-sheets">
          <button
            type="button"
            class="nb-image"
            disabled={drawing}
            aria-pressed={zoom}
            aria-label={zoom ? tx('缩小原图', 'Zoom out') : tx('放大原图', 'Zoom image')}
            onClick={() => setZoom(!zoom)}
          >
            <img draggable={false} src={work.photo} alt={tx('手稿原图', 'Manuscript')} onLoad={focusRegion} />
          </button>
          {ready &&
            !drawing &&
            regions.map(({ box }, i) => {
              const range = mapped[i];
              if (!range) return null;
              const number =
                range.start === range.end ? String(range.start + 1) : range.start + 1 + '–' + (range.end + 1);
              return (
                <button
                  key={i}
                  class="nb-region"
                  type="button"
                  style={bounds(box)}
                  disabled={disabled}
                  aria-label={tx('定位第 ' + number + ' 行', 'Go to step ' + number)}
                  data-highlighted={active(i)}
                  onClick={() => select(range.start, range.end)}
                >
                  <span>{number}</span>
                </button>
              );
            })}
          {drawing && (
            <div
              class="nb-draw"
              // The overlay disappears on pointerup. Suppress the following tap on the image underneath.
              onTouchStart={e => e.preventDefault()}
              onPointerDown={e => {
                if (!e.isPrimary || e.button !== 0) return;
                e.currentTarget.setPointerCapture(e.pointerId);
                first.current ??= point(e, e.currentTarget);
                setPreview(rectangle(first.current, point(e, e.currentTarget)));
              }}
              onPointerMove={e => {
                if (first.current && e.isPrimary) setPreview(rectangle(first.current, point(e, e.currentTarget)));
              }}
              onPointerCancel={stop}
              onPointerUp={e => {
                if (!e.isPrimary || !first.current || !e.currentTarget.hasPointerCapture(e.pointerId)) return;
                const box = rectangle(first.current, point(e, e.currentTarget));
                if (box[2] - box[0] < 6 || box[3] - box[1] < 6) return;
                onChange([...remaining(), { ...anchorSteps(lines, work), box }]);
                stop();
              }}
            >
              {preview && <span style={bounds(preview)} />}
            </div>
          )}
        </div>
      </div>
      <div class="nb-map-tools">
        <button
          type="button"
          onClick={() => setZoom(!zoom)}
          disabled={drawing}
          aria-label={zoom ? tx('还原大小', 'Reset zoom') : tx('放大查看', 'Enlarge')}
        >
          <Icon name={zoom ? 'minimize-2' : 'maximize-2'} />
        </button>
        {ready &&
          (drawing ? (
            <>
              <small role="status">
                {tx('拖动或点两个对角，关联第 ' + label + ' 行', 'Drag or tap opposite corners for ' + label)}
              </small>
              <button onClick={stop}>{tx('取消', 'Cancel')}</button>
            </>
          ) : (
            <>
              <button disabled={disabled} onClick={() => setDrawing(true)}>
                <Icon name="locate-fixed" />
                {exact < 0 ? tx('框选原图', 'Link area') : tx('重画选区', 'Redraw')}
              </button>
              <small>{tx('第 ' + label + ' 行', 'Steps ' + label)}</small>
              {exact >= 0 && (
                <button disabled={disabled} onClick={() => onChange(remaining())}>
                  {tx('解除关联', 'Unlink')}
                </button>
              )}
            </>
          ))}
      </div>
    </div>
  );
}
