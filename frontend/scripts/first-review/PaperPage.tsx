import { showPage } from './frame';
import { Review } from './PaperReview';

import { AdoptionStudy } from './AdoptionStudy';

const sample = new URLSearchParams(location.search).get('sample');
const study = sample === 'adoption' || (!sample && location.pathname.endsWith('/TheoremOS-Adoption.html'));
const quick = sample === 'quick' || (!sample && location.pathname.endsWith('/TheoremOS-Check.html'));
showPage(t => (study || quick ? <AdoptionStudy t={t} quick={quick} /> : <Review t={t} />));
