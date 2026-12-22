import { locale, mountLocaleSwitch } from '../i18n';
import { communityGuideLink } from './huggingMathRevision';
import { localizeSiteLinks } from './feedback';
import { mountProductStatus } from './productStatus';

// The guide is static markup; i18n translates it on load, and this wires the language switch and the site links.
mountLocaleSwitch(document.querySelector<HTMLButtonElement>('#locale-switch')!);
localizeSiteLinks();
if (locale === 'en') {
  document.getElementById('guide-solutions')!.textContent =
    'Read proofs in Solutions or watch a complete run without an API key. Trying an example fills in the original problem. The model runs when you send it.';
}
const workbench = document.querySelector<HTMLAnchorElement>('[data-workbench]')!;
workbench.href = communityGuideLink('./', location.search, locale);
const status = document.getElementById('service-status');
if (status) mountProductStatus(status);
