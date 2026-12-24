import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { scanBundle } from '../scripts/web-i18n';

const directories: string[] = [];
afterEach(() => {
  for (const directory of directories.splice(0)) fs.rmSync(directory, { recursive: true, force: true });
});
function scan(source: string) {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'theoremos-i18n-scan-'));
  directories.push(directory);
  const file = path.join(directory, 'fixture.tsx');
  fs.writeFileSync(file, source);
  return scanBundle([file]);
}

describe('inline research translations', () => {
  it('checks both reader translation helpers, including interpolated calls and blank translations', () => {
    expect(scan("tr('第' + n + '段', 'Paragraph ' + n); en ? 'Read' : '阅读';").stray).toEqual([]);
    expect(scan("tr('段落', ''); tr('遗漏'); tr('第' + label('未译'), 'Paragraph ' + n);").stray).toHaveLength(3);
  });

  it('matches reader labels by key and checks both branches of a conditional translation', () => {
    expect(scan("zh ? { why: '原因', next: '后续' } : { next: 'Next', why: 'Why' };").stray).toEqual([]);
    expect(scan("zh ? { why: '原因' } : { other: 'Other' }; zh ? '继续' : (more ? 'More' : '');").stray).toHaveLength(
      2,
    );
  });

  it('requires English text for research labels and localized alternatives', () => {
    expect(scan("const title = {zh: '归档', en: 'Archive'}; locale === 'en' ? 'Open' : '打开';").stray).toEqual([]);
    expect(scan("const title = {zh: '归档', en: ' '}; language === 'zh' ? '打开' : '未翻译';").stray).toHaveLength(2);
    expect(scan("const title = {zh: '未配对'};").stray).toHaveLength(1);
  });
  it('accepts complete literal and interpolated pairs while collecting dictionary keys inside them', () => {
    const result = scan("tx('研究空间', 'Research space'); tx(`中文 ${t('嵌套标签')}`, `English ${count}`);");
    expect(result.stray).toEqual([]);
    expect([...result.keys.keys()]).toEqual(['嵌套标签']);
  });

  it('checks both the English side and nested calls in concatenated labels', () => {
    const result = scan("tx('第 ' + number + ' 轮', 'Round ' + number); tx('在' + t('此处'), 'At ' + label);");
    expect(result.stray).toEqual([]);
    expect([...result.keys.keys()]).toEqual(['此处']);
    expect(scan("tx('共' + count, '共' + count); tx('作者' + lookup('缺失'), 'By ' + name);").stray).toHaveLength(2);
  });

  it('still rejects unpaired text, untranslated English and untranslated interpolations', () => {
    const result = scan(
      "const label = '遗漏'; tx('中文'); tx('中文', ''); tx('中文', '仍是中文'); tx(`中文 ${'遗漏插值'}`, `English ${count}`);",
    );
    expect(result.stray).toHaveLength(5);
    expect(result.stray.some(line => line.includes('both language values'))).toBe(true);
    expect(result.stray.some(line => line.includes('nonempty English'))).toBe(true);
    expect(result.stray.some(line => line.includes('遗漏插值'))).toBe(true);
  });
});
