import { indexManuscript, arxivNumber } from './readingSource';
import { locale, localizeMessage } from '../i18n';

const tx = (zh: string, en: string) => (locale === 'zh' ? zh : en);

export function texPaper(source: string, title: string) {
  if (!source.trim() || source.includes('\0'))
    throw new Error(tx('请提供有效的 UTF-8 文稿。', 'Provide a UTF-8 manuscript.'));
  if (source.length > 2_000_000) throw new Error(tx('文稿太长，请选择章节导入。', 'Choose a shorter excerpt.'));
  const paper = indexManuscript([source.replaceAll('\r\n', '\n')], title);
  if (!paper.sections.length) throw new Error(tx('未找到可读内容。', 'No readable text.'));
  return paper;
}

export async function pdfPaper(file: Blob, title: string, update: (text: string) => void, arxiv?: string) {
  if (file.size > 24 * 1024 * 1024) throw new Error(tx('PDF 最大 24 MB。', 'PDF size limit is 24 MB.'));
  const lib = await import('pdfjs-dist');
  lib.GlobalWorkerOptions.workerSrc = '/assets/pdf.worker.js';
  const task = lib.getDocument({
    data: await file.arrayBuffer(),
    isEvalSupported: false,
    useWasm: false,
    disableFontFace: true,
  });
  const pages: string[] = [];
  try {
    const doc = await task.promise;
    if (doc.numPages > 350)
      throw new Error(tx('最多支持 350 页，请导入节选。', 'Import an excerpt of up to 350 pages.'));
    let size = 0;
    for (let n = 1; n <= doc.numPages; n++) {
      update(tx(`正在读取第 ${n} / ${doc.numPages} 页`, `Reading page ${n} / ${doc.numPages}`));
      const page = await doc.getPage(n);
      const content = await page.getTextContent();
      let text = '',
        lastY = 0;
      for (const item of content.items) {
        if (!('str' in item)) continue;
        const y = item.transform[5];
        if (lastY && lastY - y > Math.max(14, item.height * 1.5) && !text.endsWith('\n\n')) text += '\n';
        text += item.str + (item.hasEOL ? '\n' : '');
        lastY = y;
      }
      size += text.length;
      if (size > 2_000_000) throw new Error(tx('文本太长，请导入节选。', 'Import a shorter excerpt.'));
      pages.push(text.trim());
      page.cleanup();
    }
    if (!pages.some(Boolean))
      throw new Error(
        tx('没有提取到文字。扫描件请先做 OCR 或粘贴文字。', 'No text layer. Use OCR or paste an excerpt.'),
      );
    return indexManuscript(pages, title, file, arxiv);
  } finally {
    await task.destroy();
  }
}

export async function fromArxiv(input: string, csrf: string, update: (text: string) => void) {
  const id = arxivNumber(input);
  if (!id) throw new Error(tx('请填写 arXiv 编号或链接。', 'Enter an arXiv ID or URL.'));
  const result = await fetch('/api/reading/arxiv', {
    method: 'POST',
    headers: { 'X-CSRF-Token': csrf, 'Content-Type': 'application/json' },
    body: JSON.stringify({ id }),
    signal: AbortSignal.timeout(45000),
  });
  if (!result.ok)
    throw new Error(
      localizeMessage((await result.json()).error) || tx('arXiv 下载失败，请上传 PDF。', 'Upload the PDF instead.'),
    );
  return pdfPaper(await result.blob(), 'arXiv ' + id, update, id);
}

export function pastedImage(event: ClipboardEvent) {
  const file = Array.from(event.clipboardData?.files ?? []).find(f => f.type.startsWith('image/'));
  if (file) event.preventDefault();
  return file;
}

export async function photoData(file: File) {
  if (file.size > 16 * 1024 * 1024 || !/^image\/(jpeg|png|webp)$/u.test(file.type))
    throw new Error(tx('请选择 16 MB 以内的 JPG、PNG 或 WebP。', 'Select a JPG, PNG or WebP up to 16 MB.'));
  const bitmap = await createImageBitmap(file);
  const canvas = document.createElement('canvas');
  try {
    const scale = Math.min(1, 1800 / Math.max(bitmap.width, bitmap.height));
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const data = canvas.toDataURL('image/jpeg', 0.85);
    if (data.length > 3_000_000) throw new Error(tx('图片太大，请裁剪后重试。', 'Crop the image and try again.'));
    return data;
  } finally {
    bitmap.close();
  }
}
