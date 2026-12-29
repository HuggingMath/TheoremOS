import { leanFileName } from './leanOutline';

/** The compiled statement is available before semantic review or proof acceptance. */
export function downloadLean(source: string) {
  downloadBlob(new Blob([source], { type: 'text/plain;charset=utf-8' }), leanFileName(source, '-problem'));
}

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
