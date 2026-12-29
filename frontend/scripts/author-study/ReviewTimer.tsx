import { useEffect, useRef, useState } from 'preact/hooks';
import { Stopwatch } from '../review-cost/records';

// Both clocks stop together. The second clock measures a subset of active review time.
export class ReviewClock {
  private active = new Stopwatch();
  private disputed = new Stopwatch();
  running = false;
  checking = false;
  resume(now: number) {
    this.running = true;
    this.active.resume(now);
    if (this.checking) this.disputed.resume(now);
  }
  pause(now: number) {
    this.running = false;
    this.active.pause(now);
    this.disputed.pause(now);
  }
  mark(checking: boolean, now: number) {
    this.checking = checking;
    if (checking && this.running) this.disputed.resume(now);
    else this.disputed.pause(now);
  }
  read(now: number) {
    return {
      running: this.running,
      checking: this.checking,
      seconds: this.active.seconds(now),
      falseSeconds: this.disputed.seconds(now),
    };
  }
}
export function useReviewClock() {
  const ref = useRef(new ReviewClock());
  const clock = ref.current;
  const [display, setDisplay] = useState(() => clock.read(performance.now()));
  const read = () => clock.read(performance.now());
  function refresh() {
    setDisplay(read());
  }
  function stop() {
    clock.pause(performance.now());
    refresh();
    return read();
  }
  function resume() {
    if (!document.hidden) {
      clock.resume(performance.now());
      refresh();
    }
  }
  function mark(value: boolean) {
    clock.mark(value, performance.now());
    refresh();
  }
  useEffect(() => {
    function hide() {
      if (document.hidden) stop();
    }
    document.addEventListener('visibilitychange', hide);
    window.addEventListener('pagehide', stop);
    resume();
    return () => {
      document.removeEventListener('visibilitychange', hide);
      window.removeEventListener('pagehide', stop);
      clock.pause(performance.now());
    };
  }, []);
  useEffect(() => {
    if (!display.running) return;
    const id = setInterval(refresh, 250);
    return () => clearInterval(id);
  }, [display.running]);
  return { display, stop, resume, read, mark };
}
export function ReviewTimer({
  english,
  fill,
}: {
  english: boolean;
  fill: (minutes: string, falseMinutes: string) => void;
}) {
  const { display, stop, resume, mark } = useReviewClock();
  const { running, checking, seconds, falseSeconds } = display;
  const tx = (cn: string, en: string) => (english ? en : cn);
  return (
    <div class="timing">
      <div class="row">
        <strong>
          {running ? tx('主动核对', 'Active review') : tx('已暂停', 'Paused')} · {Math.floor(seconds)} {tx('秒', 's')}
        </strong>
        <button type="button" onClick={running ? stop : resume}>
          {running ? tx('暂停计时', 'Pause') : tx('继续计时', 'Resume')}
        </button>
      </div>
      <div class="row">
        <span>
          {tx('其中查误报', 'False alarms')} · {Math.floor(falseSeconds)} {tx('秒', 's')}
        </span>
        <button type="button" disabled={!running} aria-pressed={checking} onClick={() => mark(!checking)}>
          {checking ? tx('结束误报计时', 'Stop timing false alarm') : tx('开始查误报', 'Time a false alarm')}
        </button>
      </div>
      <button
        type="button"
        class="plain"
        disabled={seconds <= 0}
        onClick={() => {
          const result = stop();
          fill(
            String(Math.max(0.01, Math.round(result.seconds / 0.6) / 100)),
            String(Math.round(result.falseSeconds / 0.6) / 100),
          );
        }}
      >
        {tx('停止并填入两项用时', 'Stop and fill both times')}
      </button>
      <p>
        {tx(
          '切到后台自动暂停。跨页核对或误报判定改变时，可手动修正下方分钟数。',
          'The clock pauses in the background. Adjust minutes below for off-page work or reclassified alerts.',
        )}
      </p>
    </div>
  );
}
