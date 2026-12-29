#!/usr/bin/env bun
/// <reference types="bun-types/html-rewriter" />
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { build } from 'esbuild';
import { buildReviews } from './first-review/build';
import { buildWorkbenchClassics } from './build-workbench-classics';
import { communityAssets } from './community-assets';
import { bundleSources, scanBundle } from './web-i18n';
import { en } from '../apps/web/i18n/en';
import { localResultsFile, localResultsText } from '../apps/web/client/localProofs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const output = path.join(root, 'out/web');
// Offline report pages that the server must not serve (apps/web/staticReport.ts inlines them into one file).
const reports = path.join(root, 'out/web-report');
const assets = (phase: 'clean' | 'stage' | 'finish') => {
  const args = [phase, output, ...(phase === 'clean' ? [] : [root]), ...(phase === 'stage' ? [reports] : [])];
  const executable = process.env.THEOREMOS_WEB_ASSETS_BIN;
  const assetScript = path.join(root, 'scripts/workbench-assets.ts');
  if (executable) execFileSync(executable, args, { cwd: root, stdio: 'inherit' });
  else if (fs.existsSync(assetScript))
    execFileSync(process.execPath, [assetScript, ...args], { cwd: root, stdio: 'inherit' });
  else
    execFileSync(
      'cargo',
      [
        'run',
        '--quiet',
        '--release',
        '--locked',
        '-p',
        'theoremos-web',
        '--bin',
        'theoremos-web-assets',
        '--',
        ...args,
      ],
      { cwd: root, stdio: 'inherit' },
    );
};
assets('clean');
fs.mkdirSync(reports, { recursive: true });
// Saved mathematical content can choose English independently of the interface. Keep those callers' keys available
// in Chinese pages too; the rest of the English interface is loaded only when the page itself needs it.
const contentKeys = scanBundle(
  bundleSources().filter(file => /\btranslator\s*\(/u.test(fs.readFileSync(file, 'utf8'))),
).keys;
const contentEnglish = Object.fromEntries([...contentKeys.keys()].filter(key => en[key]).map(key => [key, en[key]]));
const bundle = (entries: string[], directory: string, englishOnDemand = false) =>
  build({
    entryPoints: entries.map(entry => path.join(root, `apps/web/client/${entry}.${entry === 'paper' ? 'tsx' : 'ts'}`)),
    outdir: directory,
    chunkNames: 'chunks/[name]-[hash]',
    splitting: englishOnDemand,
    format: englishOnDemand ? 'esm' : 'iife',
    bundle: true,
    minify: true,
    target: 'es2023',
    platform: 'browser',
    legalComments: 'eof',
    logLevel: 'silent',
    plugins: englishOnDemand
      ? [
          {
            name: 'workbench-english-on-demand',
            setup(builder) {
              builder.onResolve({ filter: /^\.\/i18n\/en$/ }, () => ({
                path: 'workbench-english',
                namespace: 'workbench-english',
              }));
              builder.onLoad({ filter: /.*/, namespace: 'workbench-english' }, () => ({
                loader: 'ts',
                resolveDir: root,
                contents: `import { locale } from ${JSON.stringify(path.join(root, 'apps/web/i18nLocale.ts'))};
          export const en = locale === 'en' ? (await import(${JSON.stringify(path.join(root, 'apps/web/i18n/en.ts'))})).en : ${JSON.stringify(contentEnglish)};`,
              }));
            },
          },
        ]
      : [],
    jsx: 'automatic',
    jsxImportSource: 'preact',
  });
// Bundle each online entry individually so dynamic imports stay lazy without creating dozens of shared chunk requests.
for (const entry of ['app', 'login', 'share', 'guide', 'legal', 'formalize', 'research', 'practice', 'community'])
  await bundle([entry], output, true);
// Theme runs before CSS. Theme, explain and math are also inlined in standalone reports.
await bundle(['theme', 'explain', 'math', 'proofImportWorker'], output);
// Keep authenticated discussion tools in an on-demand chunk.
await bundle(['publicTheorem'], output, true);
await bundle(['formalization'], reports);
await bundle(['paper'], output);
assets('stage');
await buildReviews(output, 'web');
// PDF.js runs only on the local import path. Its module worker must be served from this origin.
fs.copyFileSync(path.join(root, 'node_modules/pdfjs-dist/build/pdf.worker.min.mjs'), path.join(output, 'assets/pdf.worker.js'));
fs.copyFileSync(path.join(root, 'node_modules/pdfjs-dist/LICENSE'), path.join(output, 'assets/licenses/pdfjs.txt'));
fs.copyFileSync(path.join(root, 'apps/web/client/reading.css'), path.join(output, 'reading.css'));
fs.copyFileSync(path.join(root, 'apps/web/client/theoremReader.css'), path.join(output, 'theoremReader.css'));
// The static server serves text assets. Keep the notes out of the initial reader bundle.
for (const lang of ['zh', 'en']) {
  const name = 'P057-v1-' + lang;
  const note = fs.readFileSync(path.join(root, 'apps/web/client/notes', name + '.pdf'));
  fs.writeFileSync(path.join(output, name + '.txt'), note.toString('base64'));
}
// Localize the initial document before the asset tool hashes and compresses it.
async function englishPage(markup: string) {
  let text = '';
  return new HTMLRewriter()
    .on('html', { element(element) { element.setAttribute('lang', 'en-US'); } })
    .on('a[data-en-href]', { element(element) { element.setAttribute('href', element.getAttribute('data-en-href')!); } })
    .on('title[data-en]', { element(element) { element.setInnerContent(element.getAttribute('data-en')!); } })
    .on('*', {
      element(element) {
        for (const name of ['aria-label', 'title', 'placeholder', 'alt', 'content', 'aria-description', 'data-label']) {
          const value = element.getAttribute(name);
          if (value && en[value]) element.setAttribute(name, en[value]);
        }
      },
    })
    .onDocument({
      text(chunk) {
        text += chunk.text;
        if (!chunk.lastInTextNode) {
          chunk.remove();
          return;
        }
        const translation = en[text.trim().replace(/\s+/gu, ' ')];
        if (translation) chunk.replace(text.replace(/\S[\s\S]*\S|\S/u, () => translation));
        else chunk.replace(text, { html: true });
        text = '';
      },
    })
    .transform(new Response(markup)).text();
}
for (const page of ['login', 'terms', 'privacy']) {
  const markup = fs.readFileSync(path.join(output, `${page}.html`), 'utf8');
  fs.writeFileSync(path.join(output, `${page}.en.html`), await englishPage(markup));
}
const classics = await buildWorkbenchClassics(root, output);
fs.writeFileSync(path.join(output, localResultsFile), localResultsText());
assets('finish');
// Only the authenticated page handler serves the template. The public static responder rejects its extension.
for (const ext of ['html', 'css', 'js']) {
  const name = 'admin-accounts.' + ext;
  fs.copyFileSync(path.join(root, 'apps/web/client', name), path.join(output, ext === 'html' ? 'admin-accounts.template' : name));
}
fs.writeFileSync(path.join(output, '..', 'community-assets.sha256'), communityAssets(output));
console.log(
  `Built research workbench in out/web, ${classics} shared classic solutions, and report pages in out/web-report`,
);
