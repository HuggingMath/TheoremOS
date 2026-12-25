# TheoremOS frontend

This directory contains the workbench browser source, website build source, and frontend tests. Use the matching harness checkout for shared types, public proof records, and Bun dependencies.

Use the Bun version pinned by the harness. The current harness provides the web asset builder in `scripts/workbench-assets.ts`. Older checkouts with the Rust asset builder also require Cargo. With the two repositories checked out as siblings, run the following from the product checkout.

```sh
bun install --cwd ../theorem-os-harness --frozen-lockfile
bun frontend/build.ts ../theorem-os-harness ../theoremos-output all
```

Use `web` to produce `web/` and `web-report/`, or `site` for a preview in `site/`. Point the harness's `THEOREMOS_WEB_STATIC_ROOT` at the absolute path to `web/`. The workbench uses the harness's existing same-origin HTTP routes. Keep the two output directories from the same frontend build together when using the report commands.

For incremental community releases, the web build also emits `community-assets.sha256` beside `web/`. From the staged web root, run `sha256sum -c /absolute/path/to/community-assets.sha256` before switching traffic. It covers the community HTML, directly linked scripts, styles, and icons, all statically and dynamically imported JS chunks (including English), and any corresponding Brotli files. Keep the full web build for shared fonts and other resources referenced inside stylesheets.

### Preview and export the published website

The product checkout stores the reviewed pages, assets, and data under [`frontend/published/`](published/). Export a committed revision and serve the output directory to preview the public paths.

```sh
python frontend/export-site.py ../theoremos-public
python -m http.server 8000 --bind 127.0.0.1 --directory ../theoremos-public
```

The export takes a new output directory and uses `HEAD` by default. Select a specific commit with `--revision`. It places the contents of `frontend/published/` at the export root and includes the public proof packages at their existing paths. The export also serves the Lean examples, evaluation script, and changelog at their previous public URLs. Use the export directory as the `ASSETS` binding for the `theorem-os` Cloudflare Worker, with [`site-worker.js`](site-worker.js) as its entry point and `run_worker_first` enabled. The Worker serves `theoremos.huggingmath.com` and redirects the previous public site addresses. GitHub Pages redirects visitors from [`pages-redirect`](https://github.com/HuggingMath/TheoremOS/tree/pages-redirect).

### Regenerate a website preview from the harness

The `site` build renders the templates in `frontend/docs/` and regenerates the proof catalog and archive from the selected harness commit. It writes a standalone preview to `site/` in the specified output directory. When incorporating preview output into the reviewed site, place pages and data under `frontend/published/` and their styles and scripts under `frontend/published/assets/site/`. Resolve font URLs relative to the stylesheet and verify the Chinese and English entry pages using the export.

To run a command that needs both source trees, use `run`. The command runs from a temporary directory with the combined source layout and sees the selected output directory as `out/`.

```sh
bun frontend/build.ts ../theorem-os-harness ../theoremos-output run bun run typecheck:web
```

The source was moved from [the harness at commit `aa028d2`](https://github.com/HuggingMath/theorem-os-harness/tree/aa028d2ed76014082022d7385acb9d9b03be8cd6), which keeps the earlier Git attribution. [License](LICENSE) · [Notices](NOTICE)
