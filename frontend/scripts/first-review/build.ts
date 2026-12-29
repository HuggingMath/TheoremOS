import fs from 'node:fs';
import path from 'node:path';

const dir = import.meta.dir;
const pages = [
  ['Example', 'Example420', 'example-strip', 'Example 4.20 · 例 4.20'],
  ['PaperPage', 'PaperReview', 'paper-review', 'Proof excerpt · 论文推导复核'],
  ['SetSteps', 'SetSteps', 'set-steps', 'Four set identities · 四条集合等式'],
  ['OneStep', 'OneStep', 'one-step', 'One step · 一步复核'],
] as const;
const trials = [
  ['AdoptionDesk', 'AdoptionDesk', 'adoption-desk', 'Author feedback · 采纳试用汇总'],
  ['FieldReview', 'FieldReview', 'field-review', 'Your manuscript · 自稿复核'],
  ['FieldDesk', 'FieldDesk', 'field-desk', 'Field study · 自稿试用汇总'],
  ['PaperTrial', 'PaperTrial', 'paper-trial', 'Check one equation · 校对一条等式'],
  ['TrialDesk', 'TrialDesk', 'trial-desk', 'Equation trial · 校对试用汇总'],
] as const;

async function writeChecks(output: string) {
  const { setSource } = await import('./sets');
  const { checkPaths } = await import('./setChecks');
  const proof = path.join(output, 'Proof');
  fs.mkdirSync(proof, { recursive: true });
  fs.writeFileSync(path.join(proof, 'SetSteps.lean'), setSource());
  fs.writeFileSync(path.join(proof, 'SetChecks.lean'), setSource(true));
  const paths = checkPaths();
  fs.writeFileSync(path.join(proof, 'Paths.lean'), paths.source);
  fs.writeFileSync(path.join(proof, 'Paths.json'), JSON.stringify(paths.summary, null, 2) + '\n');
}

async function peerTemplate(policy: string, css: string, timed: boolean) {
  const bundle = await Bun.build({
    entrypoints: [path.join(dir, 'PeerPage.tsx')],
    define: { FIELD_TIMING: JSON.stringify(timed) },
    target: 'browser',
    format: 'iife',
    minify: { whitespace: true },
  });
  if (!bundle.success) throw new AggregateError(bundle.logs);
  const script = (await bundle.outputs[0]!.text()).replace(/<\/script/gi, '<\\/script');
  return (
    '<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' +
    '<meta http-equiv="Content-Security-Policy" content="' +
    policy +
    '"><title>Independent review · 单条复核 · TheoremOS</title><style>' +
    css +
    '</style></head><body><main></main><script type="application/json" id="peer-data">THEOREMOS_PEER_DATA</script><script>' +
    script +
    '</script></body></html>'
  );
}

// Web builds use the host's same-origin policy and asset versioning. The downloadable
// edition embeds everything needed to work offline, including the font.
export async function buildReviews(output: string, mode: 'offline' | 'web', requested: string[] = []) {
  if (!output || !path.isAbsolute(output)) throw Error('Supply an absolute output directory');
  const available = mode === 'offline' ? [...pages, ...trials] : pages;
  if (requested.some(name => !available.some(([, id]) => id === name)))
    throw Error('Expected one of ' + available.map(([, id]) => id).join(', '));
  fs.mkdirSync(output, { recursive: true });
  const web = mode === 'web';
  const embeddedFont =
    'data:font/woff2;base64,' +
    fs.readFileSync(path.resolve(dir, '../../docs/assets/fonts/Geist-latin.woff2')).toString('base64');
  const font = web ? 'assets/fonts/Geist-latin.woff2' : embeddedFont;
  const css = (
    fs.readFileSync(path.resolve(dir, '../author-study/study.css'), 'utf8') +
    fs.readFileSync(path.join(dir, 'review.css'), 'utf8')
  ).replace('data:font/woff2;base64,GEIST_FONT', font);
  const fixedCss = fs.readFileSync(path.join(dir, 'fixedMesh.css'), 'utf8');
  const fieldCss = fs.readFileSync(path.join(dir, 'field.css'), 'utf8');
  if (web) fs.writeFileSync(path.join(output, 'local-review.css'), css + fixedCss + fieldCss);
  const policy =
    "default-src 'none'; style-src 'unsafe-inline'; font-src data:; script-src 'unsafe-inline'; base-uri 'none'; form-action 'none'";
  for (const [entry, name, route, title] of available) {
    if (requested.length && !requested.includes(name)) continue;
    const review = web ? path.join(dir, 'Review.lean') : path.join(output, 'Proof', 'Review.lean');
    const proof = entry === 'Example' ? fs.readFileSync(review, 'utf8') : '';
    if (!web && entry === 'SetSteps') await writeChecks(output);
    const references: Record<string, string> = {};
    const field = entry === 'FieldReview';
    const reviewPage = field || entry === 'PaperPage';
    if (reviewPage) {
      for (const name of ['Columns', 'Mesh', 'Simpson', 'Boundary', 'Advection']) {
        const source = fs.readFileSync(path.join(dir, name + '.lean'), 'utf8');
        references[name.toLowerCase()] = source;
        if (!web) {
          fs.mkdirSync(path.join(output, 'Proof'), { recursive: true });
          fs.writeFileSync(path.join(output, 'Proof', name + '.lean'), source);
        }
      }
    }
    const peer = reviewPage ? await peerTemplate(policy, web ? css.replace(font, embeddedFont) : css, field) : '';
    const result = await Bun.build({
      entrypoints: [path.join(dir, entry + '.tsx')],
      target: 'browser',
      format: 'iife',
      minify: { whitespace: true },
      define: {
        REVIEW_SOURCE: JSON.stringify(proof),
        PAPER_REFERENCES: JSON.stringify(references),
        PEER_HTML: JSON.stringify(peer),
      },
    });
    if (!result.success) throw new AggregateError(result.logs);
    const script = await result.outputs[0]!.text();
    let extra = trials.some(([id]) => id === entry) ? fs.readFileSync(path.join(dir, 'trial.css'), 'utf8') : '';
    if (reviewPage || entry === 'AdoptionDesk') extra += fixedCss;
    if (reviewPage || entry === 'FieldDesk') extra += fieldCss;
    const head = web
      ? '<link rel="stylesheet" href="local-review.css">'
      : '<meta http-equiv="Content-Security-Policy" content="' + policy + '"><style>' + css + extra + '</style>';
    const tag = web
      ? '<script src="' + route + '.js"></script>'
      : '<script>' + script.replace(/<\/script/gi, '<\\/script') + '</script>';
    const html =
      '<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>' +
      title +
      ' · TheoremOS</title>' +
      head +
      '</head><body><main></main>' +
      tag +
      '</body></html>';
    if (web) fs.writeFileSync(path.join(output, route + '.js'), script);
    fs.writeFileSync(path.join(output, (web ? route : name) + '.html'), html);
  }
}

if (import.meta.main) {
  const [output, ...requested] = process.argv.slice(2);
  await buildReviews(output!, 'offline', requested);
}
