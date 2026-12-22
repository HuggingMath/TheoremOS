/// <reference types="bun-types/bun" />
import { Transpiler } from 'bun';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { join, posix } from 'node:path';

export function communityAssets(directory: string) {
  const modules = new Transpiler({ loader: 'js' });
  const files = new Map<string, string>();
  const visit = (name: string) => {
    if (files.has(name)) return;
    if (!/^[\w./-]+$/u.test(name) || name.startsWith('/') || name.split('/').includes('..')) {
      throw new Error('Unexpected community asset: ' + name);
    }
    const bytes = readFileSync(join(directory, name));
    files.set(name, createHash('sha256').update(bytes).digest('hex'));
    if (name.endsWith('.br')) return;
    if (existsSync(join(directory, name + '.br'))) visit(name + '.br');
    if (name.endsWith('.html')) {
      for (const match of bytes.toString().matchAll(/(?:src|href)="([^"]+\.(?:js|css|svg))"/gu)) visit(match[1]!);
    } else if (name.endsWith('.js')) {
      for (const entry of modules.scanImports(bytes.toString())) {
        if (entry.path.startsWith('.')) visit(posix.join(posix.dirname(name), entry.path));
      }
    }
  };
  visit('community.html');
  return [...files].map(([name, hash]) => hash + '  ' + name).join('\n') + '\n';
}
