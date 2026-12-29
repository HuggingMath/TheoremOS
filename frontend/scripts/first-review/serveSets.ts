import fs from 'node:fs';
import path from 'node:path';
import { lessons } from './sets';
import { prepareChecker } from './checkProof';

export function localPage(html: string) {
  if (!html.includes("default-src 'none';") || !html.includes('<head>'))
    throw new Error('Expected the offline SetSteps page.');
  return html
    .replace("default-src 'none';", "default-src 'none'; connect-src 'self';")
    .replace('<head>', '<head><meta name="theoremos-local-lean" content="4.37.1">');
}

export function setHandler(html: string, origin: string, check: ReturnType<typeof prepareChecker>) {
  let checking = false;
  const page = localPage(html);
  const headers = { 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer', 'X-Frame-Options': 'DENY' };
  return async (request: Request) => {
    const url = new URL(request.url);
    if (url.origin !== origin || request.headers.get('host') !== url.host) return new Response(null, { status: 403 });
    if (request.method === 'GET' && (url.pathname === '/' || url.pathname === '/set-steps.html'))
      return new Response(page, { headers: { ...headers, 'Content-Type': 'text/html;charset=utf-8' } });
    if (url.pathname !== '/check' || request.method !== 'POST') return new Response(null, { status: 404 });
    if (request.headers.get('origin') !== origin || request.headers.get('content-type') !== 'application/json')
      return new Response(null, { status: 403 });
    const input = await request.json().catch(() => null);
    const lesson = lessons.find(l => l.name === input?.lesson);
    if (!lesson || typeof input.body !== 'string') return new Response(null, { status: 400 });
    if (checking) return Response.json({ kind: 'busy' }, { headers });
    checking = true;
    try {
      return Response.json(await check(lesson, input.body, request.signal), { headers });
    } catch {
      return Response.json({ kind: 'unavailable' }, { headers });
    } finally {
      checking = false;
    }
  };
}

if (import.meta.main) {
  const [project, page, portText = '18476'] = process.argv.slice(2);
  const port = Number(portText);
  if (!project || !page || !Number.isInteger(port) || port < 1024 || port > 65535)
    throw new Error('Usage: bun serveSets.ts PREPARED_LAKE_PROJECT SetSteps.html [PORT]');
  const html = fs.readFileSync(page, 'utf8');
  const check = prepareChecker(path.resolve(project));
  const ready = await check(lessons[0]!, 'grind');
  if (ready.kind !== 'complete')
    throw new Error('Lean startup check failed. Check the toolchain, Mathlib cache and Bubblewrap.');
  const hostname = '127.0.0.1';
  const origin = 'http://' + hostname + ':' + port;
  Bun.serve({ hostname, port, maxRequestBodySize: 65536, idleTimeout: 25, fetch: setHandler(html, origin, check) });
  console.log('TheoremOS · Lean 4.37.1 · ' + origin + '/set-steps.html');
}
