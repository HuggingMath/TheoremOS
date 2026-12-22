import { useEffect, useRef, useState } from 'preact/hooks';
import type { ResearchProfileCover } from '../researchProjectTypes';
import { profileImage } from './profileImage';
import { ErrorBox, tx } from './researchShared';
import { Icon } from './ui/Icon';

// A section of a surface, projected onto the cover. Draw back-to-front so the
// near side of each ridge hides the mesh behind it.
function drawCover(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext('2d');
  const width = canvas.clientWidth,
    height = canvas.clientHeight;
  if (!ctx || !width || !height) return;
  const ratio = Math.max(2, window.devicePixelRatio);
  canvas.width = Math.round(width * ratio);
  canvas.height = Math.round(height * ratio);
  ctx.scale(ratio, ratio);
  const light = ctx.createRadialGradient(width * 0.62, height * 0.62, 0, width * 0.62, height * 0.62, width * 0.7);
  light.addColorStop(0, '#fff1d5');
  light.addColorStop(0.38, '#eff1e9');
  light.addColorStop(1, '#cddfea');
  ctx.fillStyle = light;
  ctx.fillRect(0, 0, width, height);
  const sun = ctx.createLinearGradient(0, height * 0.2, 0, height * 0.62);
  sun.addColorStop(0, '#f48a5e');
  sun.addColorStop(1, '#ffcc91');
  ctx.fillStyle = sun;
  ctx.beginPath();
  ctx.arc(width * 0.62, height * 0.405, height * 0.19, 0, Math.PI * 2);
  ctx.fill();

  const peak = (position: number, spread: number) => Math.exp(-((position / spread) ** 2));
  const columns = Math.max(72, Math.ceil(width / 8));
  const rows = Math.round(height / 3);
  const surface = (u: number, depth: number) => {
    const ridge = 0.44 * peak(u - 0.18 - depth * 0.19, 0.13) + 0.58 * peak(u - 0.85 + depth * 0.22, 0.115);
    return 0.68 + 0.8 * depth - ridge + 0.077 * Math.sin(u * 24 - depth * 6) + 0.024 * Math.cos(u * 42 + depth * 7);
  };
  for (let row = 0; row <= rows; row++) {
    const depth = row / rows;
    const outline = new Path2D();
    const meridians = new Path2D();
    for (let column = 0; column <= columns; column++) {
      const u = column / columns;
      const x = width * u;
      const y = height * surface(u, depth);
      outline.lineTo(x, y);
      meridians.moveTo(x, y);
      meridians.lineTo(x, height * surface(u, depth + 1 / rows));
    }
    const land = new Path2D(outline);
    land.lineTo(width, height);
    land.lineTo(0, height);
    land.closePath();
    ctx.fillStyle = 'hsl(202 35% ' + (91 - depth * 58) + '%)';
    ctx.fill(land);
    ctx.lineWidth = 0.65;
    ctx.strokeStyle = 'rgba(34,81,113,0.52)';
    ctx.stroke(outline);
    ctx.strokeStyle = 'rgba(31,80,107,0.31)';
    ctx.stroke(meridians);
  }
}

function DefaultCover() {
  const cover = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const element = cover.current!;
    const observer = new ResizeObserver(() => drawCover(element));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  return <canvas class="member-cover" ref={cover} aria-hidden="true" />;
}

export function ProfileCover({ cover }: { cover?: ResearchProfileCover }) {
  if (!cover) return <DefaultCover />;
  const position = cover.position + '%';
  return <img class="member-cover" src={cover.image} alt="" style={{ objectPosition: position + ' ' + position }} />;
}

export function CoverEditor({
  cover,
  busy,
  setBusy,
  change,
}: {
  cover?: ResearchProfileCover;
  busy: boolean;
  setBusy: (value: boolean) => void;
  change: (value?: ResearchProfileCover) => void;
}) {
  const picker = useRef<HTMLInputElement>(null);
  const [error, setError] = useState('');
  async function choose(file: File) {
    setBusy(true);
    setError('');
    try {
      change({ image: await profileImage(file, 'cover'), position: 50 });
    } catch {
      setError(
        tx(
          '无法读取图片，请选择 10 MB 以内的 JPG、PNG 或 WebP 文件。',
          'Choose a readable JPG, PNG or WebP file up to 10 MB.',
        ),
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <div class="cover-editor">
      <div class="cover-preview">
        <ProfileCover cover={cover} />
        <input
          id="profile-cover-file"
          ref={picker}
          type="file"
          disabled={busy}
          hidden
          accept="image/png,image/jpeg,image/webp"
          aria-label={tx('选择背景图', 'Choose cover image')}
          onChange={event => {
            const file = event.currentTarget.files?.[0];
            event.currentTarget.value = '';
            if (file) void choose(file);
          }}
        />
        <button type="button" class="cover-change" disabled={busy} onClick={() => picker.current?.click()}>
          <Icon name="image" />
          {busy
            ? tx('处理中…', 'Processing…')
            : cover
              ? tx('更换背景', 'Change cover')
              : tx('上传背景', 'Upload cover')}
        </button>
      </div>
      {cover ? (
        <div class="cover-controls">
          <label>
            {tx('画面位置', 'Image position')}
            <input
              type="range"
              min="0"
              max="100"
              value={cover.position}
              disabled={busy}
              onInput={event => change({ ...cover, position: event.currentTarget.valueAsNumber })}
            />
          </label>
          <button
            type="button"
            disabled={busy}
            class="text-button"
            onClick={() => {
              setError('');
              change(undefined);
            }}
          >
            {tx('恢复默认背景', 'Restore default cover')}
          </button>
        </div>
      ) : (
        <p class="research-field-note">
          {tx(
            '推荐横向图片，支持 10 MB 以内的 JPG、PNG、WebP。',
            'Use a landscape JPG, PNG or WebP image up to 10 MB.',
          )}
        </p>
      )}
      <ErrorBox message={error} />
    </div>
  );
}
