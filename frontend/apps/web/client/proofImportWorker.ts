import { indexProof, type ProofRange } from './proofImport';
import {
  projectResults,
  scanProject,
  type ProjectQuery,
  type ProjectSearchRequest,
  type ProjectTheorem,
} from './proofProjectSearch';

let query: ProjectQuery = { term: '', page: 0 };
let catalog: ProjectTheorem[] = [];
let scanned = 0;
let skipped: string[] = [];

function report() {
  self.postMessage({ ...query, ...projectResults(catalog, query), scanned, skipped });
}

self.onmessage = (event: MessageEvent<{ source: string; range?: ProofRange } | ProjectSearchRequest>) => {
  const request = event.data;
  if ('source' in request) {
    self.postMessage(indexProof(request.source, request.range));
  } else if ('files' in request) {
    void scanProject(request.files, request.maxBytes, (count, failed, targets) => {
      scanned = count;
      skipped = failed;
      catalog = targets;
      report();
    });
  } else {
    query = request;
    report();
  }
};
