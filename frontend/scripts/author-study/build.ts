import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';

// Run through frontend/build.ts, just like the other offline reading study.
const [output, exclusions, trials] = process.argv.slice(2);
if (!output || !path.isAbsolute(output)) throw Error('Provide an absolute output directory.');
const directory = import.meta.dir;
const asset = (file: string) => fs.readFileSync(path.join(directory, file), 'utf8');
const font = fs.readFileSync(path.resolve(directory, '../../docs/assets/fonts/Geist-latin.woff2')).toString('base64');
const styles = asset('study.css').replace('GEIST_FONT', font);
const seen = new Set<string>();
if (exclusions) {
  for (const line of fs.readFileSync(exclusions, 'utf8').split(/\r?\n/).filter(Boolean)) {
    const { original, draft, sha256 } = JSON.parse(line);
    if (typeof sha256 === 'string' && /^[0-9a-f]{64}$/.test(sha256)) seen.add(sha256);
    for (const value of [original, draft])
      if (typeof value === 'string' && value) seen.add(createHash('sha256').update(value).digest('hex'));
  }
}
fs.mkdirSync(output, { recursive: true });
const trial = trials ? await (await import('./compare-build')).buildComparison(output, trials, styles) : null;
for (const digest of trial?.digests ?? []) seen.add(digest);
for (const [entry, title] of [
  ['Author', 'One lemma · 单条引理复核'],
  ['Pilot', '作者试用汇总'],
] as const) {
  const result = await Bun.build({
    entrypoints: [path.join(directory, entry + '.tsx')],
    target: 'browser',
    format: 'iife',
    minify: { whitespace: true },
    define: { KNOWN_SAMPLES: JSON.stringify([...seen]), TRIAL_VERSION: JSON.stringify(trial?.version ?? '') },
  });
  if (!result.success) throw new AggregateError(result.logs);
  const script = await result.outputs[0]!.text();
  const html =
    '<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' +
    `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; font-src data:; script-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">` +
    '<title>' +
    title +
    ' · TheoremOS</title><style>' +
    styles +
    '</style></head><body><main></main><script>' +
    script.replace(/<\/script/gi, '<\\/script') +
    '</script></body></html>';
  fs.writeFileSync(path.join(output, entry + '.html'), html);
  console.log(entry, 'offline', html.length);
}
