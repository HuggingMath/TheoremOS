import { useMemo, useRef, useState } from 'preact/hooks';
import { locale } from '../i18n';
import { matchingTargets, type ProofTarget } from './proofImport';
import { Icon } from './ui/Icon';

const tx = (zh: string, en: string) => (locale === 'zh' ? zh : en);
const pageSize = 8;
const label = (item: ProofTarget) =>
  item.qualifiedName + ' · L' + item.line + (item.sorry ? tx(' · 待补全', ' · Incomplete') : '');

type Props = {
  targets: ProofTarget[];
  owners: Uint32Array;
  selected?: ProofTarget;
  disabled: boolean;
  pending: boolean;
  choose(name: string): void;
  locate?(line: number): void;
  id?: string;
};

export function ProofTargetPicker({
  targets,
  owners,
  selected,
  disabled,
  pending,
  choose,
  locate,
  id = 'proof-target',
}: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [filter, setFilter] = useState('');
  const [page, setPage] = useState(0);
  const results = useMemo(() => matchingTargets(targets, filter, owners), [targets, filter, owners]);
  const start = page * pageSize;
  const visible = results.slice(start, start + pageSize);
  const title = tx('要讲解的定理', 'Theorem to explain');
  const placeholder = pending
    ? tx('正在识别…', 'Indexing…')
    : targets.length
      ? tx('请选择定理', 'Choose a theorem')
      : tx('先添加含有定理的代码', 'Add code with a theorem first');

  function pick(item: ProofTarget) {
    dialog.current?.close();
    choose(item.qualifiedName);
  }

  return (
    <div class="proof-target">
      <div class="proof-target-head">
        <label for={id}>{title}</label>
        {selected && locate && (
          <button type="button" disabled={disabled} onClick={() => locate(selected.line)}>
            <Icon name="locate-fixed" /> {tx('定位源码', 'Show source')}
          </button>
        )}
      </div>
      {targets.length <= 24 ? (
        <select
          id={id}
          value={selected?.qualifiedName ?? ''}
          disabled={disabled || !targets.length}
          onChange={event => choose(event.currentTarget.value)}
        >
          {!selected && (
            <option value="" disabled={targets.length > 0}>
              {placeholder}
            </option>
          )}
          {targets.map(item => (
            <option key={item.line} value={item.qualifiedName}>
              {label(item)}
            </option>
          ))}
        </select>
      ) : (
        <>
          <button
            type="button"
            id={id}
            disabled={disabled}
            aria-haspopup="dialog"
            class="proof-target-open"
            title={selected && label(selected)}
            onClick={() => {
              setFilter('');
              setPage(selected ? Math.floor(targets.indexOf(selected) / pageSize) : 0);
              dialog.current?.showModal();
            }}
          >
            <Icon name="search" />
            <span>{selected ? label(selected) : placeholder}</span>
            <Icon name="chevron-down" />
          </button>
          <dialog ref={dialog} class="proof-picker" aria-labelledby={id + '-title'}>
            <header>
              <h2 id={id + '-title'}>{tx('选择要讲解的定理', 'Choose a theorem to explain')}</h2>
              <button type="button" aria-label={tx('关闭', 'Close')} onClick={() => dialog.current?.close()}>
                <Icon name="x" />
              </button>
            </header>
            <input
              type="search"
              autoFocus
              aria-label={tx('搜索定理', 'Search theorems')}
              placeholder={tx('输入名称、命名空间或行号，如 L120', 'Name, namespace or line, e.g. L120')}
              value={filter}
              onInput={event => {
                setFilter(event.currentTarget.value);
                setPage(0);
              }}
              onKeyDown={event => {
                if (event.key !== 'Enter' || event.isComposing) return;
                event.preventDefault();
                if (visible[0]) pick(visible[0]);
              }}
            />
            <div class="proof-matches">
              {visible.map(item => (
                <button
                  type="button"
                  key={item.line}
                  aria-current={item === selected ? 'true' : undefined}
                  onClick={() => pick(item)}
                >
                  <span>{item.qualifiedName}</span>
                  {item.sorry && <small>{tx('待补全', 'Incomplete')}</small>}
                  <small>L{item.line}</small>
                </button>
              ))}
              {!results.length && <p role="status">{tx('没有匹配的定理或引理', 'No matching theorems or lemmas')}</p>}
            </div>
            {!!results.length && (
              <footer>
                <small role="status">
                  {start + 1}–{start + visible.length} / {results.length}
                </small>
                <button type="button" disabled={!page} onClick={() => setPage(page - 1)}>
                  <Icon name="chevron-left" />
                  {tx('上一页', 'Previous')}
                </button>
                <button type="button" disabled={start + pageSize >= results.length} onClick={() => setPage(page + 1)}>
                  {tx('下一页', 'Next')}
                  <Icon name="chevron-right" />
                </button>
              </footer>
            )}
          </dialog>
        </>
      )}
    </div>
  );
}
