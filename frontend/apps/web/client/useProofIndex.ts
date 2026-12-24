import { useEffect, useMemo, useState } from 'preact/hooks';
import { indexProof, type ProofRange } from './proofImport';

type ProofIndex = ReturnType<typeof indexProof>;
const empty: ProofIndex = { targets: [], lines: 0, linked: undefined, offsets: [0], owners: new Uint32Array(1) };

// Small edits should update immediately. A large file gets its own cancellable scan after typing pauses.
export function useProofIndex(source: string, range?: ProofRange) {
  const background = source.length > 32 * 1024;
  const [scanned, setScanned] = useState<{ source: string; range?: ProofRange; index: ProofIndex }>();
  const immediate = useMemo(
    () => (background || !source ? empty : indexProof(source, range)),
    [source, range, background],
  );

  useEffect(() => {
    if (!background) {
      setScanned(undefined);
      return;
    }
    let worker: Worker | undefined;
    let cancelled = false;
    function finish(index: ProofIndex) {
      worker?.terminate();
      if (!cancelled) setScanned({ source, range, index });
    }
    function fallback() {
      if (!cancelled) finish(indexProof(source, range));
    }
    const timer = setTimeout(() => {
      try {
        worker = new Worker(new URL('./proofImportWorker.js', document.baseURI));
        worker.onmessage = (event: MessageEvent<ProofIndex>) => finish(event.data);
        worker.onerror = event => {
          event.preventDefault();
          fallback();
        };
        worker.onmessageerror = fallback;
        worker.postMessage({ source, range });
      } catch {
        fallback();
      }
    }, 140);
    return () => {
      cancelled = true;
      clearTimeout(timer);
      worker?.terminate();
    };
  }, [source, range, background]);

  // A stale target must never be submitted with a newly edited proof, even before effect cleanup.
  const index = background
    ? scanned?.source === source && scanned.range === range
      ? scanned.index
      : undefined
    : immediate;
  return { ...(index ?? empty), pending: !index };
}
