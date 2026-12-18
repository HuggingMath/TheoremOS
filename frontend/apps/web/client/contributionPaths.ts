import type { ProofStep } from '../communityTypes';

type Person = ProofStep['author'];
export type ContributionPath = {
  id: string;
  question: ProofStep;
  finding?: ProofStep;
  reply?: ProofStep;
  editions: ProofStep[];
  state: 'cited' | 'historical' | 'answered' | 'open';
  contributors: Person[];
};

export function contributionPaths(steps: ProofStep[]) {
  const stepsById = new Map(steps.map(step => [step.id, step]));
  const live = steps.filter(step => step.body.trim());
  const byId = new Map(live.map(step => [step.id, step]));
  const replies = new Map<string, ProofStep[]>();
  const citations = new Map<string, ProofStep[]>();
  const append = (index: Map<string, ProofStep[]>, id: string, step: ProofStep) => {
    const group = index.get(id) ?? [];
    group.push(step);
    index.set(id, group);
  };
  for (const step of [...live].reverse()) {
    if (step.kind === 'gap') continue;
    if (
      step.parentId &&
      (byId.get(step.parentId)?.kind === 'gap' || step.kind === 'lemma' || step.kind === 'counterexample')
    )
      append(replies, step.parentId, step);
    if (!step.previousId || !step.branchCitations?.length) continue;
    const ancestors = new Set<string>();
    let previous = stepsById.get(step.previousId);
    while (previous && !ancestors.has(previous.id)) {
      ancestors.add(previous.id);
      previous = previous.previousId ? stepsById.get(previous.previousId) : undefined;
    }
    for (const id of new Set(step.branchCitations)) {
      const reply = byId.get(id);
      const branch = reply?.parentId ? byId.get(reply.parentId) : undefined;
      if (branch?.reviewBranch && branch.parentId && ancestors.has(branch.parentId)) append(citations, id, step);
    }
  }
  const paths: ContributionPath[] = [];
  for (const question of [...live].reverse()) {
    if (question.supersededBy) continue;
    const origin = question.reviewBranch;
    const source = origin && byId.get(origin.findingId);
    const finding =
      origin &&
      source?.parentId === question.parentId &&
      source?.checkId === origin.checkId &&
      source.checkOpinions?.[origin.condition]
        ? source
        : undefined;
    const answers = (replies.get(question.id) ?? []).filter(reply => !reply.supersededBy || citations.has(reply.id));
    const add = (reply?: ProofStep) => {
      const editions = reply ? (citations.get(reply.id) ?? []) : [];
      const contributors = new Map<string, Person>();
      for (const item of [finding, question, reply, ...editions]) {
        if (!item) continue;
        contributors.set(item.author.id, item.author);
        if (item.joint) contributors.set(item.joint.coauthor.id, item.joint.coauthor);
      }
      const state = !reply
        ? 'open'
        : !editions.length
          ? 'answered'
          : editions.some(item => !item.supersededBy)
            ? 'cited'
            : 'historical';
      paths.push({
        id: reply?.id ?? question.id,
        question,
        finding,
        reply,
        editions,
        state,
        contributors: [...contributors.values()],
      });
    };
    if (!answers.length && question.kind === 'gap') add();
    else answers.forEach(add);
  }
  const priority = { cited: 0, historical: 1, answered: 2, open: 3 };
  return paths.sort((left, right) => priority[left.state] - priority[right.state]);
}

export type PathFilter = 'all' | 'cited' | 'answered' | 'open';
export function matchingPaths(paths: ContributionPath[], personId: string, filter: PathFilter) {
  return paths.filter(
    path =>
      (!personId || path.contributors.some(person => person.id === personId)) &&
      (filter === 'all' || filter === path.state || (filter === 'cited' && path.state === 'historical')),
  );
}

export const citedEdition = (path: ContributionPath) =>
  path.editions.find(edition => !edition.supersededBy) ?? path.editions[0];

export function pathInvitation(path: ContributionPath, numbers: ReadonlyMap<string, number>, language: 'zh' | 'en') {
  const edition = citedEdition(path);
  const step = edition ?? path.reply ?? path.question;
  if (!step.body.trim() || step.supersededBy || (!path.reply && step.gapResolution)) return;
  const tx = (zh: string, en: string) => (language === 'zh' ? zh : en);
  const sequence = [path.question, path.reply, edition].filter((item): item is ProofStep => !!item);
  if (sequence.some(item => !numbers.has(item.id))) return;
  const route = sequence.map(item => '#' + numbers.get(item.id)).join(' → ');
  const question = path.question.title?.trim() || path.question.body.trim().split('\n')[0]!;
  const subject = question.length > 180 ? question.slice(0, 180) + '…' : question;
  const action = step.check
    ? tx('邀请独立复核', 'Request a check')
    : edition
      ? tx('邀请复核修订', 'Check revision')
      : path.reply
        ? tx('邀请核查回应', 'Check reply')
        : tx('邀请攻克缺口', 'Work on gap');
  const main = step.check
    ? tx(
        '请独立核查以下要求，逐项注明依据和仍有疑问的条件：',
        'Please check each requirement independently, noting the evidence and any unresolved assumptions:',
      ) +
      '\n' +
      step.check.body
    : edition
      ? tx(
          '请核对这版修订引用回应时，是否保留了原有假设。若有遗漏，请指出具体步骤。',
          'Does this revision preserve the assumptions of the cited reply? Please identify any step where an assumption is missing.',
        )
      : path.reply
        ? tx(
            '这条回应是否足以支持原论证？请指出关键推导和仍缺少的条件。',
            'Does this reply support the original argument? Please identify the key deduction and any missing conditions.',
          )
        : tx(
            '能否补出缺失的推导？请列出所需假设，并说明关键一步如何成立。',
            'Can you supply the missing argument, stating the hypotheses and justifying the key step?',
          );
  const tasks = [
    { id: 'proof', label: step.check || path.reply ? tx('复核推导', 'Verify') : tx('补全推导', 'Prove'), prompt: main },
    ...(step.check
      ? []
      : [
          {
            id: 'weaken',
            label: tx('放宽条件', 'Weaken'),
            prompt: tx(
              '能否给出一组更弱的充分条件？请标明替换了哪条假设，以及推导需要如何修改。',
              'Can you give weaker sufficient conditions? Please state which assumption changes and how to adapt the argument.',
            ),
          },
          {
            id: 'counterexample',
            label: tx('构造反例', 'Counterexample'),
            prompt: tx(
              '能否构造满足现有假设的反例？请逐项验证假设，并指出结论在哪一步失效。',
              'Can you construct a counterexample satisfying the hypotheses? Please verify each hypothesis and locate the failing step.',
            ),
          },
        ]),
  ];
  const direction = !path.reply && path.question.reviewBranch?.direction;
  const initial = tasks.find(task => task.id === direction) ?? tasks[0]!;
  return { path, step, action, route, subject, tasks, initial };
}

export type PathInvitation = NonNullable<ReturnType<typeof pathInvitation>>;

export function pathColumns(paths: ContributionPath[]) {
  const columns = [new Map<string, number[]>(), new Map<string, number[]>(), new Map<string, number[]>()];
  paths.forEach((path, index) => {
    const revision = citedEdition(path);
    const keys = [path.question.id, path.reply?.id ?? 'open-' + path.id, revision?.id];
    keys.forEach((key, column) => {
      if (!key) return;
      const slots = columns[column]!.get(key) ?? [];
      slots.push(index);
      columns[column]!.set(key, slots);
    });
  });
  return columns.map(column =>
    [...column].map(([id, slots], position) => ({ id, slots, center: (position + 0.5) / column.size })),
  );
}
