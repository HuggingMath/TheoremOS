import { render, type ComponentChildren } from 'preact';
import { useState } from 'preact/hooks';
import { downloadBlob } from '../../apps/web/client/downloadLean';

export type Translate = (cn: string, en: string) => string;
export function save(name: string, text: string) {
  downloadBlob(
    new Blob([text], { type: name.endsWith('.json') ? 'application/json' : 'text/plain;charset=utf-8' }),
    name,
  );
}
export function showPage(page: (t: Translate) => ComponentChildren, mode?: 'sets') {
  function Frame() {
    const [english, setEnglish] = useState(() => {
      const locale = new URLSearchParams(location.search).get('lang');
      if (locale === 'zh' || locale === 'en') return locale === 'en';
      return !navigator.language.startsWith('zh');
    });
    const t: Translate = (cn, en) => (english ? en : cn);
    document.documentElement.lang = t('zh-CN', 'en');
    return (
      <>
        <header>
          <strong>
            Theorem<b>OS</b>
          </strong>
          <span>{t('本地复核', 'Local review')}</span>
          <button class="plain end" onClick={() => setEnglish(!english)}>
            {t('English', '中文')}
          </button>
        </header>
        <div class="container">
          {page(t)}
          <footer>
            {mode === 'sets'
              ? t(
                  '关闭或刷新页面会清空本次练习。请先下载要保留的草稿。',
                  'Download your work before closing or refreshing this tab.',
                )
              : t(
                  '本页在浏览器内计算。输入仅在这次打开期间使用，文件由你选择下载。',
                  'Runs in this browser. Inputs stay in this tab. You choose what to download.',
                )}
          </footer>
        </div>
      </>
    );
  }
  render(<Frame />, document.querySelector('main')!);
}
