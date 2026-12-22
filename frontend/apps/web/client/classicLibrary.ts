import { locale } from '../i18n';
import { solutionDestination } from '../../../docs/web/proofReadingLocation';

/** The same read-only library is available to every account, without a model key or a personal run. */
const origin = typeof location === 'undefined' ? '' : location.origin;
export const classicLibraryUrl = solutionDestination(locale, origin);
export const solutionUrl = (id: string) => solutionDestination(locale, origin, id);
