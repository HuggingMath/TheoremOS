import type { Translate } from './frame';
import type { FormulaGuide, Link } from './formulaRoutes';
import type { QuickTarget } from './quickTargets';
import { locationText, type Origin } from './texProof';
import type { Words } from './paperTex';

const labels: Record<Link['role'], Words> = {
  declared: ['原文定义', 'Definition'],
  possible: ['可能是定义', 'Possible definition'],
  unclear: ['用途待定', 'Role unclear'],
};

export function FormulaRoutes({
  guide,
  open,
  locate,
  t,
}: {
  guide: FormulaGuide;
  open: (target: QuickTarget) => void;
  locate: (at: Origin) => void;
  t: Translate;
}) {
  const { suggested, links, repeated } = guide;
  const names = links
    .filter(link => link.uses.includes(suggested))
    .map(link => link.name)
    .join(t('、', ', '));
  function follow(target: QuickTarget) {
    if (target.kind === 'identity') open({ ...target, previewRoles: !target.definitions });
  }
  return (
    <div class="formula-routes">
      <button class="route-start" onClick={() => follow(suggested)}>
        <strong>
          {t(
            '可先核对第 ' + suggested.at.line + ' 行第 ' + suggested.at.column + ' 列',
            'Start at line ' + suggested.at.line + ', column ' + suggested.at.column,
          )}
        </strong>
        <code>{suggested.text}</code>
        <span>
          {repeated.has(suggested.at.start)
            ? t(
                '左端再次出现同一记号。先核对前一个等号的用途。',
                'The left side repeats a name. Check the earlier equation’s role.',
              )
            : t('这一步用到前文的 ' + names + '。', 'This step uses ' + names + '.')}
        </span>
      </button>
      <h3>{t('记号与后式', 'Notation and later equations')}</h3>
      <p class="fine">
        {t(
          '点原式定位，点右侧行号和列号核对后式。',
          'Select a formula to locate it or a line and column to check a later step.',
        )}
      </p>
      <div class="route-links">
        {links.map(link => (
          <div class="route-line" key={link.at.start}>
            <button
              class="route-origin"
              onClick={() => locate(link.at)}
              aria-label={t('定位原句', 'Locate source') + ' · ' + locationText(link.at) + ' · ' + link.text}
            >
              <span>
                {locationText(link.at)} · {t(...labels[link.role])}
              </span>
              <code>{link.text}</code>
            </button>
            <span aria-hidden="true">→</span>
            <div class="route-uses">
              {link.uses.map(next => {
                const position = locationText(next.at);
                const label = repeated.has(next.at.start)
                  ? t('左端重复', 'Repeated left side')
                  : t('核对后式', 'Review later equation');
                return (
                  <button
                    key={next.at.start}
                    title={position + ' · ' + next.text}
                    aria-label={link.name + ' · ' + label + ' · ' + position + ' · ' + next.text}
                    onClick={() => follow(next)}
                  >
                    {position}
                    {repeated.has(next.at.start) && ' · ' + label}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>
      <h3>{t('按原稿顺序核对', 'Check in source order')}</h3>
    </div>
  );
}
