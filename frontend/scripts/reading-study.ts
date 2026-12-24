#!/usr/bin/env bun
import fs from 'node:fs';
import path from 'node:path';
import katex from 'katex';
import { mathStylesheet } from '../apps/web/staticReport';
import { proseSegments } from '../apps/web/client/explainText';
import { readReadingPacket } from '../src/math/informalizationEvaluation';
import { writeMathFrozen } from '../src/math/mathRuntimeIo';
import { assertMathCanonicalPath } from '../src/math/paths';

const [source, output] = process.argv.slice(2);
if (!source || !output?.endsWith('.html') || !path.isAbsolute(output) || !path.isAbsolute(source))
  throw new Error('Use absolute paths for PACKET.json and OUTPUT.html.');
assertMathCanonicalPath(output);
const packet = readReadingPacket(source);
const escape = (value: string) => value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
function rich(value: string): string {
  return proseSegments(value)
    .map(({ kind, text }) => {
      if (kind === 'math' || kind === 'display')
        return katex.renderToString(text, {
          displayMode: kind === 'display',
          trust: false,
          throwOnError: false,
          maxExpand: 1000,
          maxSize: 20,
        });
      if (kind === 'strong') return '<strong>' + rich(text) + '</strong>';
      if (kind === 'code') return '<code>' + escape(text) + '</code>';
      return escape(text);
    })
    .join('');
}
const axes = [
  ['correctness', '数学正确性', '有错误', '存疑', '成立'],
  ['completeness', '推理完整性', '缺关键步', '需补充', '完整'],
  ['insight', '核心思路', '看不出', '部分清楚', '清楚'],
  ['reconstruction', '独立复述', '无法复述', '需看原文', '可独立完成'],
];
const gradeFields = axes
  .map(
    ([name, label, ...levels]) =>
      '<fieldset><legend>' +
      label +
      '</legend><div class="grades">' +
      levels
        .map(
          (level, index) =>
            '<label><input type="radio" name="' +
            name +
            '" value="' +
            index +
            '" required><span>' +
            level +
            '</span></label>',
        )
        .join('') +
      '</div></fieldset>',
  )
  .join('');
const articles = packet.items
  .map((item, index) => {
    const brief = item.readingLayer === 'brief';
    const prompt = brief
      ? '请用自己的话复述主要思路，说明各阶段怎样衔接。只评估速览是否准确、连贯，详细计算可省略。'
      : '读完后可收起证明。请用自己的话复述，遇到无法推出的步骤，请说明原因。';
    const steps = item.paragraphs
      .map(
        (paragraph, i) => '<div class="step"><small>第 ' + (i + 1) + ' 段</small><p>' + rich(paragraph) + '</p></div>',
      )
      .join('');
    const gaps = ['命题、思路或主线', ...item.paragraphs.map((_, i) => '第 ' + (i + 1) + ' 段')]
      .map((label, i) => '<option value="' + i + '">' + label + '</option>')
      .join('');
    return (
      '<section data-item="' +
      item.inputDigest +
      '" ' +
      (index ? 'hidden' : '') +
      '>' +
      '<article lang="' +
      item.language +
      '"><h1>' +
      rich(item.title) +
      '</h1><p class="statement">' +
      rich(item.statement) +
      '</p>' +
      '<details open><summary>' +
      (brief ? '证明速览' : '证明讲解') +
      '</summary>' +
      (item.overview ? '<p class="idea">' + rich(item.overview) + '</p>' : '') +
      (item.route.length
        ? '<h2>主线</h2><ol>' + item.route.map(claim => '<li>' + rich(claim) + '</li>').join('') + '</ol>'
        : '') +
      steps +
      '</details></article>' +
      '<form autocomplete="off"><h2>读者评审</h2><p class="help">' +
      prompt +
      '</p>' +
      '<label>要解决的难点<textarea name="obstacle" rows="2" maxlength="2000" required></textarea></label>' +
      '<label>关键想法<textarea name="idea" rows="2" maxlength="2000" required></textarea></label>' +
      '<label>怎样推出结论？<textarea name="argument" rows="3" maxlength="2000" required></textarea></label>' +
      '<label>推理有无缺口？<select name="verdict" required><option value="">请选择</option><option value="ok">未发现缺口</option><option value="gap">有问题，需要说明</option></select></label>' +
      '<div class="issues" hidden><template><div class="issue"><label>问题位置<select name="paragraph">' +
      gaps +
      '</select></label><label>问题说明<textarea name="reason" maxlength="2000" required></textarea></label><button type="button" data-remove>移除</button></div></template><button type="button" data-add>＋ 添加问题</button></div>' +
      (brief ? gradeFields.replace('推理完整性', '主线完整性') : gradeFields) +
      '<button class="primary" type="submit">' +
      (index === packet.items.length - 1 ? '完成评审' : '完成并继续') +
      '</button><p class="status" role="status"></p></form></section>'
    );
  })
  .join('');
const asset = (file: string) => fs.readFileSync(path.join(import.meta.dirname, file), 'utf8');
const html =
  '<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">' +
  "<meta http-equiv=\"Content-Security-Policy\" content=\"default-src 'none'; style-src 'unsafe-inline'; font-src data:; script-src 'unsafe-inline'; base-uri 'none'; form-action 'none'\">" +
  '<title>证明讲解评审 · TheoremOS</title><style>' +
  mathStylesheet('out/web') +
  asset('reading-study.css') +
  '</style></head><body data-packet="' +
  packet.packetDigest +
  '">' +
  '<header><strong>Theorem<b>OS</b></strong><span>证明讲解评审</span><output></output><button id="download" disabled>导出答卷</button></header>' +
  '<main><nav aria-label="切换讲解">' +
  packet.items.map((_, i) => '<button aria-label="第 ' + (i + 1) + ' 篇">' + (i + 1) + '</button>').join('') +
  '</nav>' +
  articles +
  '<footer>答卷仅保留在当前页面，关闭前请导出。导出文件只包含已完成的评审。</footer></main><script>' +
  asset('reading-study.js') +
  '</script></body></html>';
writeMathFrozen(output, html);
console.log(output);
