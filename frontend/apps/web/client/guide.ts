import { locale, mountLocaleSwitch } from '../i18n';
import { communityGuideLink } from './huggingMathRevision';
import { localizeSiteLinks } from './feedback';
import { mountProductStatus } from './productStatus';

// The guide is static markup; i18n translates it on load, and this wires the language switch and the site links.
mountLocaleSwitch(document.querySelector<HTMLButtonElement>('#locale-switch')!);
localizeSiteLinks();
const workbench = document.querySelector<HTMLAnchorElement>('[data-workbench]')!;
workbench.href = communityGuideLink('./', location.search, locale);
for (const link of document.querySelectorAll<HTMLAnchorElement>('[data-guide-mode]')) {
  if (link.dataset.guideMode === 'solve') {
    link.href = workbench.href;
  } else {
    const url = new URL(link.href);
    url.searchParams.set('lang', locale);
    link.href = url.href;
  }
}
document.querySelector<HTMLAnchorElement>('[data-practice]')!.href = 'practice.html?lang=' + locale;
const status = document.getElementById('service-status');
if (status) mountProductStatus(status);
