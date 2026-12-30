import { useLayoutEffect, useRef, useState } from 'preact/hooks';
import { locale } from '../../i18n';
import { feedbackUrl, sitePage } from '../feedback';
import { Icon } from './Icon';

const tx = (zh: string, en: string) => (locale === 'en' ? en : zh);

export function WorkbenchAnnouncements({
  onFirstExample,
  onConfigure,
}: {
  onFirstExample?(): void;
  onConfigure?(): void;
}) {
  const [expanded, setExpanded] = useState(false);
  const notices = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    if (expanded) notices.current?.scrollIntoView({ block: 'nearest' });
  }, [expanded]);
  const prepare = onFirstExample ?? onConfigure;
  return (
    <aside class="workbench-announcements" ref={notices} aria-label={tx('工作台公告', 'Workbench announcements')}>
      <div class="announcement-headline">
        <span>
          <Icon name="bell" />
          {tx('公告', 'News')}
        </span>
        <a href={'practice.html?lang=' + locale} target="_blank" rel="noopener">
          {tx('康托尔定理演练已开放，无需 API Key', 'Try Cantor’s theorem without an API key')}
          <Icon name="arrow-up-right" />
        </a>
        <button
          type="button"
          aria-controls="more-announcements"
          aria-expanded={expanded}
          onClick={() => setExpanded(!expanded)}
        >
          {expanded ? tx('收起公告', 'Show less') : tx('更多公告', 'More news')}
          <Icon name={expanded ? 'chevron-up' : 'chevron-down'} />
        </button>
      </div>
      <div id="more-announcements" hidden={!expanded}>
        {prepare && (
          <div>
            <div>
              <strong>{tx('邀请你试用自动证明', 'Try automated proving')}</strong>
              <p>
                {onFirstExample
                  ? tx(
                      '填入康托尔定理，确认模型和预算后再提交。',
                      'Load Cantor’s theorem, then check your model and budget before submitting.',
                    )
                  : tx(
                      '用你写好的题目试一试，提交前先确认模型和预算。',
                      'Try your draft after checking your model and budget.',
                    )}
              </p>
            </div>
            <button
              type="button"
              onClick={event => {
                // The workbench closes model settings on clicks outside the panel.
                if (!onFirstExample) event.stopPropagation();
                setExpanded(false);
                prepare();
              }}
            >
              {onFirstExample ? tx('填入例题', 'Load example') : tx('模型设置', 'Model settings')}
              <Icon name="arrow-right" />
            </button>
          </div>
        )}
        <div>
          <div>
            <strong>{tx('试用时卡在哪一步？', 'Where did you get stuck?')}</strong>
            <p>
              {tx('请告诉我们操作步骤和报错信息。也可加入', 'Send the steps and any error message, or join our')}{' '}
              <a href={sitePage('#qq-group')} target="_blank" rel="noopener noreferrer">
                {tx('中文 QQ 群 1138210859', 'Chinese QQ group 1138210859')}
              </a>
            </p>
          </div>
          <a href={expanded ? feedbackUrl() : undefined} target="_blank" rel="noopener noreferrer">
            {tx('反馈问题', 'Report a problem')}
            <Icon name="arrow-up-right" />
          </a>
        </div>
      </div>
    </aside>
  );
}
