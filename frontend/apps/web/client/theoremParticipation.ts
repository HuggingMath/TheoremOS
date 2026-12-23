import type { ResearchFeedback, ResearchProjectDetail, ResearchStatementVersion } from '../researchProjectTypes';

export type ParticipationTopic = {
  hash: string;
  title: string;
  prompt: string;
  action: string;
  example: string;
  source?: ResearchFeedback;
  excerpt?: string;
  focus?: 'construction' | 'graph';
  line?: number;
};

export const replyHash = (entry: ResearchFeedback) => '#reply-' + encodeURIComponent(entry.id);

export const isP057 = (version?: ResearchStatementVersion) =>
  version?.id === 'version-1b88836530f42ea0c330d1ac451dc9c9' &&
  version.sourceDigest === '44e52ddfc568a7df06590c98a8c2abfa442155001f1fa4476127a09c577a85b6';

export function publicTopics(
  project: ResearchProjectDetail,
  version: ResearchStatementVersion | undefined,
  english: boolean,
) {
  if (project.visibility !== 'public') return [];
  const tr = (zh: string, en: string) => (english ? en : zh);
  const topics: ParticipationTopic[] = [];
  const posts = project.feedback.filter(
    entry =>
      entry.kind === 'discussion' &&
      entry.visibility === 'public' &&
      !entry.sourceFeedbackId &&
      (!entry.statementVersionId || entry.statementVersionId === version?.id),
  );
  // The examples and line numbers in this invitation refer to the published P057 v1 only.
  const p057 = isP057(version);
  for (const source of posts) {
    const hash = replyHash(source);
    if (p057 && source.id === 'feedback-bfe69f39ec095f129dfdaef7884494d7') {
      topics.push({
        hash,
        source,
        focus: 'construction',
        title: tr('能省下一枚筹码吗？', 'Can we save one chip?'),
        prompt: tr(
          '现有构造多用了一枚。试着在两个标记点之间调换筹码，写出调整方法或最先失败的目标。',
          'The construction costs one chip too many. Adjust two marked vertices and see which target fails first.',
        ),
        action: tr('看构造，回复思路', 'Read the construction and reply'),
        example: tr(
          '我试着把筹码从…移到…，调整前后分别是…，对目标…的发放步骤是…',
          'I moved a chip from … to … . The placements before and after were … . For target … I fired …',
        ),
      });
    } else if (p057 && source.id === 'feedback-962616953ac005f2b78217063a10c507') {
      topics.push({
        hash,
        source,
        excerpt: source.text
          .split(/\n+/)
          .find(paragraph => paragraph.includes('2[0]+[5]+[6]+2[u]'))
          ?.split('另有一个可复核的候选图。')
          .at(-1),
        focus: 'graph',
        title: tr('复核一个小图', 'Check a small graph'),
        prompt: tr(
          '在圈秩为 10 的图上，6 枚筹码真能覆盖所有目标吗？挑一个顶点，写出发放步骤或卡住的地方。',
          'Do six chips cover every target on the genus-10 graph? Pick one vertex and share the firing steps or where they fail.',
        ),
        action: tr('看算例，提交复核', 'See the example and report a check'),
        example: tr(
          '我选的目标顶点是…，从给定配置出发，依次发放…，最后各点余额为…',
          'My target was … . Starting from the given placement, I fired … . The final balances were …',
        ),
      });
    } else {
      const [title, detail] = source.text.trim().split(/\n+/);
      topics.push({
        hash,
        source,
        title: title.length > 60 ? title.slice(0, 60) + '…' : title,
        prompt: detail
          ? detail.slice(0, 100) + (detail.length > 100 ? '…' : '')
          : tr('指出你想补充或需要澄清的一步。', 'Pick one step to add to or clarify.'),
        action: tr('读原帖并回复', 'Read and reply'),
        example: tr(
          '我想补充这一步…，依据是…，还需要核对…',
          'I tried … because … . The step still needing a check is …',
        ),
      });
    }
  }
  if (version?.source.trim())
    topics.push({
      hash: '#review-lean',
      line: p057 ? 157 : 1,
      title: tr('复核 Lean 代码', 'Review the Lean code'),
      prompt: p057
        ? tr(
            '从第 157 行的 oneSlack 开始。它依赖哪些假设？指出一处需要补充的条件，附上行号。',
            'Start at oneSlack on line 157. Which assumptions does it use? Flag a missing condition and cite the line.',
          )
        : tr(
            '对照自然语言题目检查 Lean 陈述，附上行号和需要确认的条件。',
            'Compare the Lean statement with the question. Cite the line and the condition to check.',
          ),
      action: tr('看源码，反馈问题', 'Read the code and comment'),
      example: tr('第…行使用了假设…，建议补充…，因为…', 'Line … relies on … . I would add … because …'),
    });
  return topics;
}

export function featuredTopics(topics: ParticipationTopic[], ownerId: string, english: boolean) {
  const featured = topics.filter(topic => topic.source?.author.id === ownerId).slice(-2);
  const code = topics.find(topic => topic.line);
  if (featured.length === 0)
    featured.push({
      hash: '#research-discussion',
      title: english ? 'Share an example or a question' : '给出算例或提出疑问',
      prompt: english
        ? 'Try a small case. Describe your input, the steps and what you observed.'
        : '从一个小例子开始，写出你选的条件、尝试的步骤和结果。',
      action: english ? 'Write a comment' : '写下想法',
      example: '',
    });
  if (code) featured.push(code);
  return featured;
}
