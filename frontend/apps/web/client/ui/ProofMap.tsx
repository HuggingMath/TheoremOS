import { Fragment } from 'preact';
import { DiagnosticText } from './DiagnosticText';
import { useLayoutEffect, useRef, useState } from 'preact/hooks';
import { locale, t } from '../../i18n';
import { repeatsTaskStatement, routeProofMapEdges } from '../proofMapModel';
import type { ProofMapBox, ProofMapChannel, ProofMapModel, ProofMapNode, RoutedProofEdge } from '../proofMapModel';
import { Rich } from '../richText';
import { Icon } from './Icon';
import type { WebTeamProof } from '../../collaboration';
import type { LiveCheck, ProcessRow } from '../solveProcess';

const tx = (zh: string, en: string) => (locale === 'en' ? en : zh);

export function agentTrace(lanes: ProcessRow[], time: (at: string) => string, checks: readonly LiveCheck[] = []) {
  const diagnostics = new Map<string, { preview: string; detail: string; truncated: boolean }>();
  for (const check of checks) {
    if (check.state !== 'failed' || !check.lean) continue;
    const error = check.lean.firstBlocking ?? check.lean.messages.find(message => message.severity === 'error');
    const message = error?.text.trim().replace(/\r\n?/gu, '\n');
    if (!message) continue;
    const firstLine = message.split('\n', 1)[0]!;
    const prefix = firstLine.match(/^.{1,72}/u)?.[0] ?? firstLine;
    const truncated = prefix.length < firstLine.length;
    diagnostics.set(check.id, {
      preview: truncated ? `${prefix}…` : firstLine,
      detail: truncated ? message : message.slice(firstLine.length + 1),
      truncated,
    });
  }
  const suffixes = new Map<string, string>();
  const traces = lanes.map(lane => {
    const operations = (lane.traceRows ?? lane.rows ?? []).flatMap(step => step.traceRows ?? [step]);
    // Number indistinguishable checks oldest first, before filtering or truncating the trace.
    const groups = new Map<string, string[]>();
    for (const step of operations) {
      if (!step.check) continue;
      const signature = JSON.stringify([step.label, step.code, step.outcome?.text, step.at ? time(step.at) : '']);
      const group = groups.get(signature);
      if (!group) {
        groups.set(signature, [step.check]);
        continue;
      }
      if (group.length === 1) suffixes.set(group[0]!, ' #1');
      group.push(step.check);
      suffixes.set(step.check, ` #${group.length}`);
    }
    return { lane, operations: operations.reverse() };
  });
  return { traces, diagnostics, checkSuffix: (id?: string) => id ? suffixes.get(id) ?? '' : '' };
}

export type ProofMapProps = {
  trace?: ReturnType<typeof agentTrace>;
  model: ProofMapModel;
  variant: 'workspace' | 'conversation';
  idPrefix: string;
  time?: (at: string) => string;
  onGuide?(taskId: string): void;
  onLeadGuide?(context: string): void;
  onTask?(taskId: string): void;
  onCheck?(checkId: string, laneId?: string, source?: 'summary'): void;
  onEditPlan?(): void;
  onOpenWorkspace?(): void;
};

// The shared solve mark uses data-tone, which belongs only to the live workspace.
function ToneMark({ tone }: { tone: ProofMapNode['tone'] }) {
  const icons = {
    done: 'circle-check',
    active: 'circle-dot',
    pending: 'circle',
    failed: 'circle-alert',
    stopped: 'circle-dashed',
    skipped: 'minus',
  };
  const labels = {
    done: t('已完成'),
    active: t('进行中'),
    pending: t('未开始'),
    failed: t('未通过'),
    stopped: t('已停止'),
    skipped: t('已跳过'),
  };
  return (
    <span class="pm-tone-mark" data-pm-tone={tone}>
      {tone === 'active' ? <span class="pm-spinner" aria-hidden="true" /> : <Icon name={icons[tone]} />}
      <span class="sr-only">{labels[tone]}</span>
    </span>
  );
}

// Encoding every code point preserves distinct task ids, including punctuation and non-Latin names.
const safeNodeId = (id: string) =>
  Array.from(id, character => character.codePointAt(0)!.toString(16)).join('-') || 'node';

function TeamProof({ proof, label, receipt }: { proof: WebTeamProof; label: string; receipt?: string }) {
  return (
    <details class="pm-team-proof" data-team-proof={proof.commit}>
      <summary>
        {label} <code>{proof.commit.slice(0, 12)}</code>
      </summary>
      <dl class="pm-detail-io">
        <div>
          <dt>{tx('源码提交', 'Source commit')}</dt>
          <dd>
            <code>{proof.commit}</code>
          </dd>
        </div>
        <div>
          <dt>{tx('源码摘要', 'Source digest')}</dt>
          <dd>
            <code>{proof.sourceDigest}</code>
          </dd>
        </div>
        <div>
          <dt>{tx('检查环境', 'Check environment')}</dt>
          <dd>
            <code>{proof.environmentDigest}</code>
          </dd>
        </div>
        {receipt && (
          <div>
            <dt>{tx('整合回执', 'Integration receipt')}</dt>
            <dd>
              <code data-team-adoption-receipt>{receipt}</code>
            </dd>
          </div>
        )}
      </dl>
      {proof.declarations.map(declaration => (
        <div
          key={declaration.file + ':' + declaration.name}
          class="pm-team-declaration"
          data-team-declaration={declaration.name}
        >
          <p>
            <code>{declaration.name}</code> · <code>{declaration.file}</code>
          </p>
          {declaration.type && <pre>{declaration.type}</pre>}
          {declaration.checkedCommit && (
            <p>
              {tx('Lean 检查提交', 'Lean check commit')} <code>{declaration.checkedCommit}</code>
            </p>
          )}
          {declaration.checkedSource !== undefined && (
            <details class="pm-team-source">
              <summary>{tx('查看检查源码', 'View checked source')}</summary>
              <pre>{declaration.checkedSource}</pre>
            </details>
          )}
          {declaration.receipts.map(item => (
            <div key={item.id} data-team-check-receipt={item.id}>
              <span>{item.status === 'kernel_verified' ? tx('内核通过', 'Kernel verified') : item.status}</span>{' '}
              <code>{item.id}</code>
              {item.diagnostic && <pre>{item.diagnostic}</pre>}
            </div>
          ))}
        </div>
      ))}
      {proof.sources.length ? (
        proof.sources.map(source => (
          <details key={source.file} class="pm-team-source">
            <summary>
              {tx('查看固定源码', 'View frozen source')} <code>{source.file}</code>
            </summary>
            <pre data-team-frozen-source={source.file}>{source.source}</pre>
          </details>
        ))
      ) : (
        <p>{tx('此版本的源码未保存到工作台。', 'Source for this version is unavailable in this workbench.')}</p>
      )}
    </details>
  );
}

function TeamEvidence({
  evidence,
  onCheck,
}: {
  evidence: NonNullable<ProofMapNode['native']>;
  onCheck?: (id: string) => void;
}) {
  const { task, delivery, adoptions, findings, trials } = evidence;
  const state = {
    queued: tx('等待整合', 'Awaiting integration'),
    integrating: tx('正在整合', 'Integrating'),
    completed: tx('整合回执未记录', 'Integration receipt unavailable'),
    failed: tx('整合失败', 'Integration failed'),
  };
  const relation = {
    direct: tx('直接引用', 'Direct reference'),
    indirect: tx('间接引用', 'Indirect reference'),
    referenced: tx('已引用', 'Referenced'),
    'target-proof': tx('目标定理证明', 'Target proof'),
  };
  return (
    <div class="pm-team-evidence">
      {task?.reassignment && (
        <p data-team-reassignment>
          {tx('据发现派工或修改任务', 'Assignment based on a finding')} · {tx('任务版本', 'Assignment revision')}{' '}
          {task.reassignment.revision}
          <br />
          <code>{task.reassignment.ref}</code>
        </p>
      )}
      {findings.map(finding => (
        <details key={finding.ref} class="pm-team-proof">
          <summary>
            {finding.status === 'accepted'
              ? tx('消息已入队', 'Message queued by Codex')
              : finding.status === 'queued'
                ? tx('等待消息入队', 'Message awaiting queue acceptance')
                : finding.status === 'uncertain'
                  ? tx('消息入队状态不明', 'Queue acceptance uncertain')
                  : tx('固定研究产物', 'Saved research artifact')}{' '}
            · <code>{finding.from}</code>
          </summary>
          <code>{finding.ref}</code>
          {finding.text && <p>{finding.text}</p>}
        </details>
      ))}
      {trials.map(trial => (
        <div key={trial.id} data-team-candidate-trial={trial.id}>
          <span>
            {tx('候选已试用', 'Candidate tried')} · <code>{trial.consumer}</code> ·{' '}
            {trial.passed ? tx('探针通过', 'Probe passed') : tx('探针未通过', 'Probe failed')}
          </span>
          {onCheck && (
            <button type="button" class="pm-action" onClick={() => onCheck(trial.id)}>
              {tx('查看 Lean 检查', 'View Lean check')}
            </button>
          )}
        </div>
      ))}
      {task?.rejection && (
        <TeamProof proof={task.rejection} label={tx('被拒提交的检查记录', 'Rejected submission check')} />
      )}
      {delivery?.proof && (
        <TeamProof proof={delivery.proof} label={tx('交付回执与源码', 'Delivery receipts and source')} />
      )}
      {adoptions.map(adoption => (
        <div key={adoption.id} data-team-adoption={adoption.id}>
          {adoption.proof && adoption.receiptId ? (
            <TeamProof
              proof={adoption.proof}
              receipt={adoption.receiptId}
              label={tx('已采纳至', 'Adopted into') + ' ' + adoption.targetId}
            />
          ) : (
            <p>
              {state[adoption.status]} · <code>{adoption.targetId}</code>
              {adoption.error && <> · {adoption.error}</>}
            </p>
          )}
        </div>
      ))}
      {delivery?.references.map(ref => (
        <p key={[ref.file, ref.name, ref.target].join(':')} data-team-final-reference={ref.relation}>
          {relation[ref.relation]} · <code>{ref.name}</code> → <code>{ref.target}</code>
        </p>
      ))}
    </div>
  );
}

export function revealBelowHeader(target: HTMLElement, container: HTMLElement = target) {
  target.focus({ preventScroll: true });
  scrollBelowHeader(target, container);
}

function scrollBelowHeader(target: HTMLElement, container: HTMLElement) {
  container.scrollIntoView({ block: 'nearest' });
  const workspace = target.closest<HTMLElement>('.live-workspace');
  if (!workspace?.scrollTop) return;
  const header = workspace.querySelector('.live-head');
  if (!header) return;
  const overlap = header.getBoundingClientRect().bottom + 6 - target.getBoundingClientRect().top;
  if (overlap > 0) workspace.scrollTop -= overlap;
}

export function ProofMap(props: ProofMapProps) {
  const { model } = props,
    workspace = props.variant === 'workspace';
  const mapRef = useRef<HTMLDivElement>(null);
  const [expanded, setExpanded] = useState<ReadonlyMap<string, boolean>>(new Map());
  const [hovered, setHovered] = useState<string>();
  const [drawing, setDrawing] = useState<{ width: number; height: number; edges: RoutedProofEdge[] }>({
    width: 1,
    height: 1,
    edges: [],
  });
  const nodeById = new Map(model.nodes.map(node => [node.id, node]));
  const isOpen = (node: ProofMapNode) => expanded.get(node.id) ?? (workspace ? node.tone === 'failed' : false);
  const highlighted = new Set(model.nodes.filter(isOpen).map(node => node.id));
  if (hovered) highlighted.add(hovered);

  const toggle = (node: ProofMapNode, head: HTMLButtonElement) => {
    const defaultOpen = workspace ? node.tone === 'failed' : false;
    setExpanded(previous => new Map(previous).set(node.id, !(previous.get(node.id) ?? defaultOpen)));
    if (!workspace) return;
    const focusAtToggle = document.activeElement;
    requestAnimationFrame(() => {
      if (document.activeElement !== focusAtToggle || !head.isConnected || !head.getClientRects().length) return;
      scrollBelowHeader(head, head);
    });
  };
  const jumpTo = (id: string) => {
    if (!nodeById.has(id)) return;
    const focusAtJump = document.activeElement;
    setExpanded(previous => new Map(previous).set(id, true));
    setHovered(id);
    requestAnimationFrame(() => {
      if (document.activeElement !== focusAtJump && document.activeElement !== document.body) return;
      const node = [...(mapRef.current?.querySelectorAll<HTMLElement>('[data-pm-node]') ?? [])].find(
        element => element.dataset.pmNode === id,
      );
      const head = node?.querySelector<HTMLButtonElement>('.pm-node-head');
      if (head) revealBelowHeader(head, node);
    });
  };

  useLayoutEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    let frame = 0;
    const measure = () => {
      const rect = map.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const boxes: Record<string, ProofMapBox> = Object.fromEntries(
        [...map.querySelectorAll<HTMLElement>('[data-pm-box]')].map(element => {
          const box = element.getBoundingClientRect();
          return [
            element.dataset.pmBox!,
            { x: box.left - rect.left, y: box.top - rect.top, width: box.width, height: box.height },
          ];
        }),
      );
      const stageByNode = Object.fromEntries(model.nodes.map(node => [node.id, node.stageIndex]));
      const channels: ProofMapChannel[] = [...map.querySelectorAll<HTMLElement>('[data-pm-channel]')].map(element => {
        const channel = element.getBoundingClientRect();
        const heading = element.nextElementSibling?.querySelector('.pm-stage-head')?.getBoundingClientRect();
        return {
          afterStage: Number(element.dataset.pmChannel),
          y: channel.top - rect.top + channel.height / 2,
          ...(heading && { headingRight: heading.right - rect.left }),
        };
      });
      const edges = routeProofMapEdges(boxes, stageByNode, channels, model.edges);
      setDrawing(previous =>
        previous.width === rect.width &&
        previous.height === rect.height &&
        previous.edges.length === edges.length &&
        previous.edges.every((edge, index) => {
          const next = edges[index]!;
          return (
            edge.id === next.id &&
            edge.from === next.from &&
            edge.to === next.to &&
            edge.kind === next.kind &&
            edge.path === next.path
          );
        })
          ? previous
          : { width: rect.width, height: rect.height, edges },
      );
    };
    const schedule = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(measure);
    };
    measure();
    const observer = new ResizeObserver(schedule);
    observer.observe(map);
    map.querySelectorAll('[data-pm-box], [data-pm-channel]').forEach(element => observer.observe(element));
    window.addEventListener('resize', schedule);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', schedule);
      cancelAnimationFrame(frame);
    };
  }, [model, expanded]);

  const bridge = model.goalBridge;
  const GoalContainer = workspace ? 'details' : 'div';
  const focus = workspace && model.mode === 'planned' ? model.reduction.at(-1) : undefined;
  const focusId = focus?.targetNodeId;
  const focusedNode = focusId && nodeById.get(focusId);
  const detailInTask = workspace && focusedNode && isOpen(focusedNode) &&
    (focusedNode.reason === focus?.detail || focusedNode.statement === focus?.detail);
  const StatsContainer = focus ? 'details' : 'div';
  const assignments = workspace ? model.nodes.filter(node => node.taskId || node.native?.task) : [];
  const edgeKinds = new Set(model.edges.map(edge => edge.kind));
  const [taskIndexChoice, setTaskIndexChoice] = useState<boolean>();
  const taskIndexOpen = taskIndexChoice ?? (assignments.length <= 3 || assignments.some(node => node.native?.task));
  const [expandedLanes, setExpandedLanes] = useState<Record<string, boolean>>({});
  const [openDiagnostics, setOpenDiagnostics] = useState(new Set<string>());
  const [traceSelection, setTraceSelection] = useState<{ lane: string; check: string }>();
  const [failedOnly, setFailedOnly] = useState<Record<string, boolean>>({});
  const showOverview = !workspace || model.mode !== 'native' || model.nodes.some(node => node.native);
  const externalCount = model.external.agents.length + model.external.checks.length + model.external.citations.length;
  return (
    <section
      class="pm-root"
      data-proof-map={props.variant}
      data-pm-mode={model.mode}
      aria-label={tx('解题进展证明地图', 'Solving progress proof map')}
    >
      {workspace && props.trace?.traces.map(({ lane, operations }) => {
        const { checkSuffix, diagnostics } = props.trace!;
        const latestCheck = operations.find(step => step.check);
        const latestId = latestCheck?.check;
        const recentLimit = 6;
        const selectedIndex = traceSelection?.lane === lane.id
          ? operations.findIndex(step => step.check === traceSelection.check)
          : -1;
        const expanded = !!expandedLanes[lane.id];
        const failures = operations.filter(step => step.check && step.outcome?.tone === 'failed');
        const canFilter = operations.length > recentLimit && failures.length > 0 && failures.length < operations.length;
        const filtering = canFilter && !!failedOnly[lane.id];
        const compareFailures = filtering || (!canFilter && latestCheck?.outcome?.tone === 'failed');
        const selected = operations[selectedIndex];
        const outsideFilter = filtering && selected?.check && selected.check !== latestId && !failures.includes(selected);
        const keepVisible = (step: typeof operations[number], index: number) =>
          index < recentLimit || step === selected || Boolean(step.check && openDiagnostics.has(step.check));
        const recent = operations.filter(keepVisible);
        const earlier = operations.length - recent.length;
        const firstOlder = expanded && !filtering
          ? operations.find((step, index) => !keepVisible(step, index))
          : undefined;
        const visible = filtering ? failures : expanded ? operations : recent;
        const gaps = new Map<typeof operations[number], number>();
        if (!expanded && !filtering && earlier > 0 && recent.length > recentLimit) {
          let skipped = 0;
          operations.forEach((step, index) => {
            if (!keepVisible(step, index)) skipped++;
            else if (skipped) {
              gaps.set(step, skipped);
              skipped = 0;
            }
          });
        }
        const latestAction = tx('查看最近核验源码', 'View latest check source') + checkSuffix(latestId);
        return (
        <details key={lane.id} class="pm-trace" data-agent-trace={lane.id}
          data-single-check={(!earlier && latestCheck?.code && operations.filter(step => step.check).length === 1) || undefined}>
          <summary>
            <Icon name="users" />
            <strong translate={false}>{lane.label}</strong>
            {latestCheck?.outcome ? (
              <span data-result={latestCheck.outcome.tone} data-warning={latestCheck.outcome.warning} data-trace-latest style={{ overflowWrap: 'anywhere' }}>
                <span>
                  {tx('最近核验', 'Latest check')}{checkSuffix(latestId)} ·{' '}
                  {latestCheck.code && <><bdi translate={false}>{latestCheck.code}</bdi> · </>}
                </span>
                <b style={{ fontWeight: 600 }}>{latestCheck.outcome.text}</b>
                {latestId && props.onCheck && (
                  <button
                    type="button"
                    data-open-latest={latestId}
                    title={latestAction}
                    aria-label={`${latestAction} ${latestCheck.code ?? lane.label}`}
                    style={{ display: 'inline-flex', verticalAlign: 'middle', padding: '5px', color: 'inherit', background: 'none', border: 0 }}
                    onClick={event => {
                      event.preventDefault();
                      event.stopPropagation();
                      setTraceSelection({ lane: lane.id, check: latestId });
                      props.onCheck?.(latestId, lane.id, 'summary');
                    }}
                  >
                    <Icon name="file-code-2" />
                  </button>
                )}
              </span>
            ) : (
              <span>{tx('近期轨迹', 'Recent activity')}</span>
            )}
            <span translate={false}>{lane.meta}</span>
            <Icon name="chevron-down" />
          </summary>
          {canFilter && (
            <label class="pm-trace-filter">
              <input
                type="checkbox"
                checked={filtering}
                onChange={event => {
                  const checked = event.currentTarget.checked;
                  setFailedOnly(current => ({ ...current, [lane.id]: checked }));
                }}
              />
              {tx(`只看失败的 Lean 核验（${failures.length}）`, `Failed Lean checks only (${failures.length})`)}
            </label>
          )}
          {outsideFilter && props.onCheck && (
            <button
              type="button"
              class="pm-action"
              data-trace-check={selected.check}
              data-trace-return
              aria-current="true"
              style={{ maxWidth: '100%', whiteSpace: 'normal', overflowWrap: 'anywhere' }}
              onClick={() => props.onCheck?.(selected.check!, lane.id)}
            >
              <Icon name="file-code-2" />
              <span>
                {tx('刚查看', 'Last viewed')}{checkSuffix(selected.check)} ·{' '}
                {selected.code && <><bdi translate={false}>{selected.code}</bdi> · </>}
                {selected.outcome?.text ?? selected.label}
              </span>
            </button>
          )}
          <ol>
            {visible.map((step, index) => {
              const check = step.check;
              const diagnosticOpen = !!check && openDiagnostics.has(check);
              const diagnostic = check && (compareFailures || step === latestCheck || diagnosticOpen) && diagnostics.get(check);
              const gap = gaps.get(step);
              const previous = gap ? undefined : visible[index - 1];
              const repeatedTime = step !== selected && step.at && previous?.at &&
                Math.floor(Date.parse(step.at) / 1000) === Math.floor(Date.parse(previous.at) / 1000);
              const repeatedFile = Boolean(step !== selected && check && previous?.check && step.code &&
                step.code === previous.code && step.label === previous.label);
              const content = (
                <>
                  {step.outcome?.warning === 'sorry' ? (
                    <span class="pm-tone-mark" data-warning="sorry" aria-hidden="true"><Icon name="triangle-alert" /></span>
                  ) : <ToneMark tone={step.tone} />}
                  <span>{step.label}{checkSuffix(check)} {step.code && (
                    <code class={repeatedFile ? 'sr-only' : undefined} translate={false}>{step.code}</code>
                  )}</span>
                  {step.outcome && <span data-result={step.outcome.tone} data-warning={step.outcome.warning}>{step.outcome.text}</span>}
                  {step.at && props.time && (
                    <time dateTime={step.at} data-repeated={repeatedTime || undefined}>{props.time(step.at)}</time>
                  )}
                  {diagnostic && !(diagnostic.truncated && diagnosticOpen) && (
                    <span class="pm-trace-error" translate={false}>{diagnostic.preview}</span>
                  )}
                </>
              );
              return (
                <li key={step.id} tabIndex={step === firstOlder ? -1 : undefined}>
                  {gap && (
                    <span data-trace-gap={gap}>
                      {tx(`中间折叠了 ${gap} 条记录`, `${gap} hidden ${gap === 1 ? 'entry' : 'entries'}`)}
                    </span>
                  )}
                  {check && props.onCheck ? (
                    <button
                      type="button"
                      data-trace-check={check}
                      aria-current={step === selected ? 'true' : undefined}
                      title={repeatedFile ? `${tx('查看 Lean 检查', 'View Lean check')} · ${step.code}` : tx('查看 Lean 检查', 'View Lean check')}
                      onClick={() => {
                        setTraceSelection({ lane: lane.id, check });
                        props.onCheck?.(check, lane.id);
                      }}
                    >
                      {content}
                      <Icon name="file-code-2" />
                    </button>
                  ) : <div>{content}</div>}
                  {check && diagnostic && diagnostic.detail && (
                    <details class="pm-trace-message" key={check} open={diagnosticOpen}
                      onToggle={event => {
                        const details = event.currentTarget;
                        const open = details.open;
                        if (!open && !compareFailures && step !== latestCheck && details.contains(document.activeElement)) {
                          const hidden = !expanded && operations.indexOf(step) >= recentLimit;
                          if (hidden) {
                            const trace = details.closest('.pm-trace');
                            // Closing the only pinned row can create the history button.
                            requestAnimationFrame(() => {
                              if (document.activeElement === document.body && trace?.isConnected)
                                trace.querySelector<HTMLElement>('[data-trace-history]')?.focus();
                            });
                          } else {
                            details.parentElement?.querySelector<HTMLElement>('[data-trace-check]')?.focus();
                          }
                        }
                        setOpenDiagnostics(current => {
                          if (current.has(check) === open) return current;
                          const next = new Set(current);
                          if (open) next.add(check);
                          else next.delete(check);
                          return next;
                        });
                      }}>
                      <summary>{tx('完整诊断', 'Full diagnostic')}</summary>
                      <pre translate={false}>{diagnostic.detail}</pre>
                    </details>
                  )}
                </li>
              );
            })}
          </ol>
          {earlier > 0 && !filtering && (
            <button
              type="button"
              class="pm-action"
              data-trace-history
              aria-expanded={expanded}
              onClick={event => {
                if (expanded && selectedIndex >= recentLimit) setTraceSelection(undefined);
                setExpandedLanes(current => ({ ...current, [lane.id]: !expanded }));
                if (event.detail !== 0) return;
                const button = event.currentTarget;
                requestAnimationFrame(() => {
                  if (document.activeElement !== button) return;
                  const firstAdded = button.closest('[data-agent-trace]')?.querySelector<HTMLElement>('ol > li[tabindex="-1"]');
                  const target = firstAdded?.querySelector('button') ?? firstAdded ?? button;
                  target.focus({ preventScroll: true });
                  target.scrollIntoView({ block: 'nearest' });
                });
              }}
            >
              <Icon name={expanded ? 'chevron-up' : 'chevron-down'} />
              {expanded ? tx('收起较早记录', 'Hide earlier activity') : tx(`查看较早的 ${earlier} 条记录`, `Show ${earlier} earlier ${earlier === 1 ? 'entry' : 'entries'}`)}
            </button>
          )}
        </details>
        );
      })}
      {assignments.length > 0 && (
        <details class="pm-trace" data-task-index open={taskIndexOpen}>
          <summary onClick={event => {
            event.preventDefault();
            setTaskIndexChoice(!taskIndexOpen);
          }}>
            <Icon name="network" />
            <strong>{tx('任务进度', 'Task progress')} · {assignments.length}</strong>
            <Icon name="chevron-down" />
          </summary>
          <ol onFocusCapture={() => setTaskIndexChoice(true)}>
            {assignments.map(node => (
              <li key={node.id}>
                <button type="button" title={tx('定位任务', 'Locate task')} onClick={() => jumpTo(node.id)}>
                  <ToneMark tone={node.tone} />
                  <span class="pm-task-title" translate={false}>{node.title}</span>
                  <span class="pm-task-meta">
                    {(node.who || node.native?.task?.memberId) && <strong translate={false}>{node.who || node.native?.task?.memberId}</strong>}
                    {!!node.attempts && <span>{tx(`尝试 ${node.attempts} 次`, `Attempts: ${node.attempts}`)}</span>}
                    <span data-result={node.tone}>{node.statusLabel}</span>
                  </span>
                  <Icon name="locate-fixed" />
                </button>
              </li>
            ))}
          </ol>
        </details>
      )}
      <header class="pm-header">
        <div class="pm-heading">
          <span class="pm-eyebrow">{tx('证明结构', 'Structure of the argument')}</span>
          <h3>{focus ? tx('证明依赖', 'Proof dependencies') : tx('解题进展地图', 'Solving progress map')}</h3>
        </div>
        {!focus && <span class="pm-mode">
          {model.mode === 'native'
            ? tx('Codex 团队', 'Codex team')
            : model.mode === 'planned'
              ? tx('依赖归约图', 'Dependency reduction DAG')
              : tx('三阶段验证管线', '3-stage verification pipeline')}
        </span>}
        {!workspace && props.onOpenWorkspace && (
          <button type="button" class="pm-action" data-pm-open-workspace onClick={props.onOpenWorkspace}>
            <Icon name="panel-right" />
            {tx('在右侧工作区展开', 'Open in live workspace')}
          </button>
        )}
        {workspace && props.onEditPlan && model.mode === 'planned' && (
          <button type="button" class="pm-action" data-live-edit-plan onClick={props.onEditPlan}>
            <Icon name="square-pen" />
            {t('修改任务与依赖')}
          </button>
        )}
      </header>

      {focus && (
        <div class="pm-current" data-pm-tone={focus.tone} data-pm-step={focus.step}>
          <ToneMark tone={focus.tone} />
          <span>{focus.title}</span>
          {focusId && nodeById.has(focusId) ? (
            <button
              type="button"
              class="pm-rail-target"
              title={tx('定位任务', 'Locate task')}
              aria-label={`${tx('定位任务', 'Locate task')} ${focus.value}`}
              onClick={() => jumpTo(focusId)}
            >
              <strong translate={false}>{focus.value}</strong>
              <Icon name="locate-fixed" />
            </button>
          ) : (
            <strong translate={false}>{focus.value}</strong>
          )}
          {focus.detail && !detailInTask && (workspace && focus.tone === 'failed' ? (
            <p class="live-summary-reason" tabIndex={-1}>
              <DiagnosticText key={focus.detail} text={focus.detail} />
            </p>
          ) : <p>{focus.detail}</p>)}
        </div>
      )}
      {bridge && (
        <GoalContainer class="pm-target-context">
        {workspace && <summary aria-label={tx('原题与声明（Lean）', 'Problem and Lean statement')}>{tx('原题与声明', 'Problem')}</summary>}
        <div class="pm-goal-bridge" data-pm-goal-bridge>
          <div class="pm-goal-original">
            <span class="pm-goal-label">{bridge.originalLabel}</span>
            <div class="pm-goal-copy" role="region" tabIndex={0} aria-label={bridge.originalLabel} translate={false}>
              <Rich text={bridge.originalGoal} />
            </div>
          </div>
          <div class="pm-bridge-link">
            <span class="pm-bridge-symbol" aria-hidden="true">
              ⇔
            </span>
            <div class="pm-bridge-pill">
              <span class="pm-bridge-status">
                <ToneMark tone={bridge.bridgeTone} />
                <span>{bridge.bridgeLabel}</span>
              </span>
              {bridge.bridgeNote && <span class="pm-bridge-note">{bridge.bridgeNote}</span>}
              {bridge.theoremNames.length > 0 && (
                <span class="pm-theorem-names">
                  {bridge.theoremNames.map(name => (
                    <code key={name} translate={false}>
                      {name}
                    </code>
                  ))}
                </span>
              )}
            </div>
            <span class="pm-bridge-symbol" aria-hidden="true">
              ⇔
            </span>
          </div>
          <div class="pm-goal-formal">
            <span class="pm-goal-label">{bridge.formalLabel}</span>
            <div class="pm-formal-target" role="region" tabIndex={0} aria-label={bridge.formalLabel}>
              <code translate={false}>{bridge.formalTarget}</code>
            </div>
          </div>
        </div>
        </GoalContainer>
      )}

      {showOverview && <StatsContainer class="pm-stats-context">
        {focus && <summary aria-label={tx('任务与核验统计', 'Stats for tasks and verification')}>{tx('核验统计', 'Stats')}</summary>}
        <section class="pm-reduction" data-pm-reduction>
        <h4>{tx('前沿归约', 'Narrowing the frontier')}</h4>
        <ol class="pm-reduction-list" aria-label={tx('证明瓶颈归约', 'Bottleneck reduction')}>
          {model.reduction.filter(step => step !== focus).map(step => (
            <li key={step.step} data-pm-tone={step.tone} data-pm-step={step.step}>
              <span class="pm-reduction-heading">
                <span class="pm-step-number">{step.step}</span>
                <span>{step.title}</span>
              </span>
              <strong class="pm-reduction-value">{step.value}</strong>
              {step.detail && <span class="pm-reduction-detail">{step.detail}</span>}
            </li>
          ))}
        </ol>
        </section>
      </StatsContainer>}

      {model.mode !== 'native' && (!workspace || edgeKinds.size > 0) && (
        <GoalContainer class="pm-legend-context">
        {workspace && <summary aria-label={tx('依赖连线图例', 'Dependency legend')}>{tx('图例', 'Legend')}</summary>}
        <div class="pm-legend">
          {edgeKinds.has('settled') && <span>
            <i class="pm-legend-line pm-line-settled" aria-hidden="true" />
            {tx('依赖已核验', 'Verified dependency')}
          </span>}
          {edgeKinds.has('dependency') && <span>
            <i class="pm-legend-line pm-line-dependency" aria-hidden="true" />
            {tx('待完成依赖', 'Pending dependency')}
          </span>}
          {edgeKinds.has('conditional') && <span>
            <i class="pm-legend-line pm-line-conditional" aria-hidden="true" />
            {tx('条件性推进', 'Conditional step')}
          </span>}
          {!workspace && <span class="pm-legend-hint">
            {tx('点击节点展开输入前提与待证目标', 'Click a node to inspect inputs and proof obligation')}
          </span>}
        </div>
        </GoalContainer>
      )}

      <div class="pm-flow" data-has-external={externalCount > 0 ? 'true' : undefined}>
        <div class="pm-map" ref={mapRef}>
          <svg
            class="pm-edges"
            aria-hidden="true"
            viewBox={`0 0 ${drawing.width} ${drawing.height}`}
            data-has-highlight={highlighted.size > 0 ? 'true' : undefined}
          >
            <defs>
              {(['settled', 'dependency', 'conditional'] as const).map(kind => (
                <marker
                  key={kind}
                  id={`${props.idPrefix}-arrow-${kind}`}
                  class={`pm-arrow pm-arrow-${kind}`}
                  viewBox="0 0 10 10"
                  refX="9"
                  refY="5"
                  markerWidth="7"
                  markerHeight="7"
                  orient="auto"
                >
                  <path d="M 1 1 L 9 5 L 1 9" />
                </marker>
              ))}
            </defs>
            {drawing.edges.map(edge => (
              <path
                key={edge.id}
                d={edge.path}
                data-pm-edge={edge.id}
                data-pm-edge-kind={edge.kind}
                data-highlighted={highlighted.has(edge.from) || highlighted.has(edge.to) ? 'true' : undefined}
                marker-end={`url(#${props.idPrefix}-arrow-${edge.kind})`}
              />
            ))}
          </svg>
          {model.stages.map((stage, stageIndex) => {
            const stageNodes = stage.nodeIds.flatMap(id => {
              const node = nodeById.get(id);
              return node ? [node] : [];
            });
            return (
              <Fragment key={stage.index}>
                <section
                  class="pm-stage"
                  data-pm-stage={stage.number}
                  data-pm-tone={stage.tone}
                  aria-label={`${stage.number} ${stage.title}`}
                >
                  <header class="pm-stage-head">
                    <span class="pm-stage-number">{stage.number}</span>
                    <div>
                      {workspace && stage.shortTitle ? (
                        <h4 title={stage.title} aria-label={stage.title}>
                          <span class="pm-stage-long">{stage.title}</span>
                          <span class="pm-stage-short">{stage.shortTitle}</span>
                        </h4>
                      ) : <h4>{stage.title}</h4>}
                      {stage.subtitle && !(workspace && model.mode === 'planned' && stageNodes.length === 1) && (
                        <p>{stage.subtitle}</p>
                      )}
                    </div>
                    {(!workspace || !stageNodes.some(node => node.tone === stage.tone)) && (
                      <ToneMark tone={stage.tone} />
                    )}
                  </header>
                  <div class="pm-stage-grid" data-node-count={stageNodes.length}>
                    {stageNodes.map(node => {
                      const open = isOpen(node),
                        detailId = `${props.idPrefix}-detail-${safeNodeId(node.id)}`;
                      const taskId = node.taskId,
                        preview = node.formulaOrType || node.statement;
                      const showInputs = !workspace || node.useSummary !== node.checkpointsIn.map(input => input.label).join(', ');
                      const showGoal = !workspace || !repeatsTaskStatement(node);
                      const waiting = workspace && model.mode === 'planned' && node.tone === 'pending' && !!node.waits?.length;
                      const compact = workspace && model.mode === 'planned';
                      const hasLinks = node.checkpointsIn.length > 0 || node.handoffsOut.length > 0;
                      const showPorts = !workspace || (hasLinks && !waiting && !(compact && open));
                      const note = !open && node.note && node.tone !== 'done' && (
                        <span class="pm-node-note" translate={false}>{node.note}</span>
                      );
                      const declaration = workspace && model.mode === 'planned' && node.formulaOrType &&
                        node.formulaOrType !== node.statement && (node.formulaOrType !== node.proveSummary || !showGoal);
                      const conditions = node.conditions.filter(condition => condition !== node.reason);
                      return (
                        <article
                          key={node.id}
                          class="pm-node"
                          data-pm-box={node.id}
                          data-pm-node={node.id}
                          data-pm-origin={node.origin}
                          data-pm-tone={node.tone}
                          data-live-task={workspace ? taskId : undefined}
                          data-tone={workspace && taskId !== undefined ? node.tone : undefined}
                          data-team-task={node.native?.task?.id}
                          data-team-status={node.native?.task?.status}
                          data-team-delivery={node.native?.delivery?.id}
                          data-open={open ? 'true' : undefined}
                          data-highlighted={hovered === node.id ? 'true' : undefined}
                          onMouseEnter={() => setHovered(node.id)}
                          onMouseLeave={() => setHovered(undefined)}
                          onFocus={() => setHovered(node.id)}
                          onBlur={event => {
                            if (!event.currentTarget.contains(event.relatedTarget as Node | null))
                              setHovered(undefined);
                          }}
                        >
                          <button
                            type="button"
                            class={props.variant === 'workspace' ? 'pm-node-head live-task-head' : 'pm-node-head'}
                            aria-expanded={open}
                            aria-controls={open ? detailId : undefined}
                            onClick={event => toggle(node, event.currentTarget)}
                            onKeyDown={event => {
                              if (!workspace || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
                              if (!['ArrowUp', 'ArrowDown', 'Home', 'End'].includes(event.key)) return;
                              const heads = Array.from(mapRef.current?.querySelectorAll<HTMLButtonElement>('.pm-node-head') ?? []);
                              const index = heads.indexOf(event.currentTarget);
                              if (index < 0) return;
                              event.preventDefault();
                              const positions = {
                                ArrowUp: index - 1,
                                ArrowDown: index + 1,
                                Home: 0,
                                End: heads.length - 1,
                              };
                              const next = heads[positions[event.key as keyof typeof positions]];
                              if (next && next !== event.currentTarget) revealBelowHeader(next);
                            }}
                          >
                            <span class="pm-node-top">
                              <ToneMark tone={node.tone} />
                              <span class="pm-kind">{node.kindLabel}</span>
                              <span class="pm-status">{node.statusLabel}</span>
                              <Icon name={open ? 'chevron-up' : 'chevron-down'} />
                            </span>
                            <span class="pm-node-title live-task-label" translate={false}>
                              {node.title}
                              {workspace && model.active && node.tone === 'active' && node.who && node.who !== node.title && (
                                <span class="pm-active-agent"> · {node.who}</span>
                              )}
                            </span>
                            {node.codeName && (!workspace || node.codeName !== node.title) && (
                              <code class="pm-node-code" translate={false}>
                                {node.codeName}
                              </code>
                            )}
                            {!open && !waiting && preview && (
                              <span class="pm-node-preview" translate={false}>
                                <Rich text={preview} />
                              </span>
                            )}
                            {showPorts && (
                              <span class="pm-node-ports">
                                {(!workspace || node.checkpointsIn.length > 0) && (
                                  <span aria-label={`${tx('输入前提', 'Inputs')}: ${node.checkpointsIn.length}`}>
                                    {workspace ? tx('依赖', 'Inputs') : '←'} {node.checkpointsIn.length}
                                  </span>
                                )}
                                {(!workspace || node.handoffsOut.length > 0) && (
                                  <span aria-label={`${tx('下游交付', 'Handoffs')}: ${node.handoffsOut.length}`}>
                                    {workspace ? tx('下游', 'Handoffs') : '→'} {node.handoffsOut.length}
                                  </span>
                                )}
                                {compact && note}
                              </span>
                            )}
                            {(!compact || !showPorts) && note}
                          </button>
                          {open && (
                            <div class="pm-detail" id={detailId}>
                              {workspace && node.reason && (
                                <p class="pm-detail-reason live-task-reason" data-live-task-reason translate={false} tabIndex={-1}>
                                  <DiagnosticText key={node.reason} text={node.reason} />
                                </p>
                              )}
                              {node.statement && (
                                <div class="pm-detail-statement" translate={false}>
                                  <Rich text={node.statement} />
                                </div>
                              )}
                              {model.mode === 'native' ? (
                                node.useSummary && <p class="pm-detail-note">{node.useSummary}</p>
                              ) : (
                                (showInputs || showGoal) && <dl class="pm-detail-io">
                                  {showInputs && <div>
                                    <dt>{tx('输入前提 (Use)', 'Inputs (Use)')}</dt>
                                    <dd translate={false}>{node.useSummary}</dd>
                                  </div>}
                                  {showGoal && <div>
                                    <dt>{tx('待证目标 (Prove)', 'Obligation (Prove)')}</dt>
                                    <dd translate={false}>{node.proveSummary}</dd>
                                  </div>}
                                </dl>
                              )}
                              <div class="pm-transfer-groups">
                                {node.checkpointsIn.length > 0 && (
                                  <section class="pm-detail-transfers">
                                    <h5>{tx('上游前提', 'Upstream inputs')}</h5>
                                    <div class="pm-chips">
                                      {node.checkpointsIn.map(input =>
                                        nodeById.has(input.id) ? (
                                          <button
                                            key={input.id}
                                            type="button"
                                            class="pm-chip"
                                            data-settled={input.settled ? 'true' : undefined}
                                            onClick={() => jumpTo(input.id)}
                                          >
                                            <Icon name={input.settled ? 'circle-check' : 'arrow-up'} />
                                            <span translate={false}>{input.label}</span>
                                          </button>
                                        ) : (
                                          <span
                                            key={input.id}
                                            class="pm-chip"
                                            data-settled={input.settled ? 'true' : undefined}
                                          >
                                            <Icon name={input.settled ? 'circle-check' : 'arrow-up'} />
                                            <span translate={false}>{input.label}</span>
                                          </span>
                                        ),
                                      )}
                                    </div>
                                  </section>
                                )}
                                {node.handoffsOut.length > 0 && (
                                  <section class="pm-detail-transfers">
                                    <h5>{tx('下游交付', 'Downstream handoffs')}</h5>
                                    <div class="pm-chips">
                                      {node.handoffsOut.map(output => workspace && nodeById.has(output.id) ? (
                                        <button
                                          key={output.id}
                                          type="button"
                                          class="pm-chip pm-handoff"
                                          data-settled={output.settled ? 'true' : undefined}
                                          onClick={() => jumpTo(output.id)}
                                        >
                                          <Icon name="arrow-down" />
                                          <span translate={false}>{output.label}</span>
                                        </button>
                                      ) : (
                                        <span
                                          key={output.id}
                                          class="pm-chip pm-handoff"
                                          data-settled={output.settled ? 'true' : undefined}
                                        >
                                          <Icon name="arrow-down" />
                                          <span translate={false}>{output.label}</span>
                                        </span>
                                      ))}
                                    </div>
                                  </section>
                                )}
                              </div>
                              {conditions.length > 0 && (
                                <section class="pm-detail-conditions">
                                  <h5>{tx('仍需满足', 'Open conditions')}</h5>
                                  <ul>
                                    {conditions.map((condition, index) => (
                                      <li key={index} translate={false}>
                                        <Rich text={condition} />
                                      </li>
                                    ))}
                                  </ul>
                                </section>
                              )}
                              {!workspace && node.reason && (
                                <p class="pm-detail-reason" data-pm-reason translate={false}>
                                  {node.reason}
                                </p>
                              )}
                              {node.finding && (
                                <section class="pm-detail-finding">
                                  <h5>{tx('研究发现', 'Research finding')}</h5>
                                  <div translate={false}>
                                    <Rich text={node.finding} />
                                  </div>
                                </section>
                              )}
                              <div class="pm-detail-footer">
                                {declaration && (
                                  <details class="pm-declaration">
                                    <summary>{tx('Lean 声明', 'Lean declaration')}</summary>
                                    <code translate={false}>{node.formulaOrType}</code>
                                  </details>
                                )}
                                {node.note && (
                                  <p class="pm-detail-note" translate={false}>
                                    {node.note}
                                  </p>
                                )}
                                {node.native && <TeamEvidence evidence={node.native} onCheck={props.onCheck} />}
                                {props.onLeadGuide && (node.native || taskId) && (
                                  <button
                                    type="button"
                                    class="pm-action"
                                    data-guide-node={node.id}
                                    onClick={() =>
                                      props.onLeadGuide!(
                                        [node.id, node.title, node.statement].filter(Boolean).join(' · '),
                                      )
                                    }
                                  >
                                    <Icon name="message-square" />
                                    {t('针对这一步指导 Agent')}
                                  </button>
                                )}
                                {taskId !== undefined && ((props.onGuide && node.canGuide) || props.onTask) && (
                                  <div class="pm-detail-actions">
                                    {props.onGuide && node.canGuide && (
                                      <button
                                        type="button"
                                        class="pm-action"
                                        data-live-guide={workspace ? taskId : undefined}
                                        data-pm-guide={!workspace ? taskId : undefined}
                                        onClick={() => props.onGuide!(taskId)}
                                      >
                                        <Icon name="message-square-text" />
                                        {t('指导这项任务')}
                                      </button>
                                    )}
                                    {props.onTask && (
                                      <button
                                        type="button"
                                        class="pm-action"
                                        data-live-task-roadmap={workspace ? taskId : undefined}
                                        data-pm-roadmap={!workspace ? taskId : undefined}
                                        onClick={() => props.onTask!(taskId)}
                                      >
                                        <Icon name="network" />
                                        {workspace
                                          ? tx('在完整路线图中定位', 'Locate in full roadmap')
                                          : t('在路线图中查看')}
                                      </button>
                                    )}
                                  </div>
                                )}
                              </div>
                            </div>
                          )}
                        </article>
                      );
                    })}
                  </div>
                </section>
                {stageIndex < model.stages.length - 1 && (
                  <div class="pm-channel" data-pm-channel={stage.index} aria-hidden="true" />
                )}
              </Fragment>
            );
          })}
        </div>

        {externalCount > 0 && (
          <aside class="pm-external" aria-label={tx('外部活动与核验', 'Activity and verification')}>
            <header class="pm-external-heading">
              <span class="pm-eyebrow">{tx('外部记录', 'External records')}</span>
              <h4>{tx('活动与证据', 'Activity and evidence')}</h4>
            </header>
            {model.external.agents.length > 0 && (
              <section class="pm-external-block">
                <h5>
                  <Icon name="users" />
                  {t('正在执行')}
                </h5>
                <ul class="pm-agent-list">
                  {model.external.agents.map(agent => (
                    <li key={agent.id}>
                      {agent.who && <strong translate={false}>{agent.who}</strong>}
                      <p translate={false}>{agent.text}</p>
                      {agent.code && <code translate={false}>{agent.code}</code>}
                      {agent.targetNodeId && nodeById.has(agent.targetNodeId) && (
                        <button type="button" class="pm-rail-target" onClick={() => jumpTo(agent.targetNodeId!)}>
                          <Icon name="locate-fixed" />
                          <span translate={false}>{agent.targetLabel || tx('定位任务', 'Locate task')}</span>
                        </button>
                      )}
                    </li>
                  ))}
                </ul>
              </section>
            )}
            {model.external.checks.length > 0 && (
              <section class="pm-external-block">
                <h5>
                  <Icon name="shield-check" />
                  {t('Lean 检查')}
                </h5>
                <ul class="pm-check-list">
                  {model.external.checks.map(check => {
                    const content = (
                      <>
                        <span class="pm-check-label" translate={false}>
                          {check.label}
                        </span>
                        <span class="pm-check-result" data-pm-check-tone={check.outcomeTone}>
                          {check.outcomeText}
                        </span>
                        {check.at && <time dateTime={check.at}>{props.time ? props.time(check.at) : check.at}</time>}
                      </>
                    );
                    return (
                      <li key={check.id}>
                        {props.onCheck ? (
                          <button
                            type="button"
                            class="pm-check"
                            data-pm-check={check.id}
                            onClick={() => props.onCheck!(check.id)}
                          >
                            {content}
                          </button>
                        ) : (
                          <div class="pm-check" data-pm-check={check.id}>
                            {content}
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </section>
            )}
            {model.external.citations.length > 0 && (
              <section class="pm-external-block">
                <h5>
                  <Icon name="book-open" />
                  {tx('引用库与声明', 'Cited library and declarations')}
                </h5>
                <ul class="pm-citation-list">
                  {model.external.citations.map(citation => (
                    <li key={citation.id}>
                      {citation.targetNodeId && nodeById.has(citation.targetNodeId) ? (
                        <button type="button" class="pm-rail-target" onClick={() => jumpTo(citation.targetNodeId!)}>
                          <Icon name="arrow-up-right" />
                          <code translate={false}>{citation.label}</code>
                        </button>
                      ) : (
                        <code translate={false}>{citation.label}</code>
                      )}
                      {citation.detail && <p translate={false}>{citation.detail}</p>}
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </aside>
        )}
      </div>
    </section>
  );
}
