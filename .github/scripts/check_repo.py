#!/usr/bin/env python3
"""Repository integrity checks for HuggingMath/TheoremOS."""

from __future__ import annotations

import hashlib
import json
import re
import subprocess
import sys
import tempfile
from pathlib import Path


ROOT = Path(__file__).resolve().parents[2]


def check_markdown_links() -> None:
    md_files = [
        ROOT / "README.md",
        ROOT / "README.zh-CN.md",
        *sorted((ROOT / "docs").glob("*.md")),
        *sorted((ROOT / "proof-kits").rglob("*.md")),
    ]
    broken: list[tuple[str, str]] = []
    for path in md_files:
        text = path.read_text(encoding="utf-8")
        cleaned = re.sub(r"```.*?```", "", text, flags=re.S)
        for attr_target, md_target in re.findall(
            r'(?:href|src)="([^"]+)"|\]\(([^)\s]+)', cleaned
        ):
            target = attr_target or md_target
            if target.startswith(("http://", "https://", "mailto:", "#")):
                continue
            rel_path = target.split("#", 1)[0].split("?", 1)[0]
            if not rel_path:
                continue
            resolved = (path.parent / rel_path).resolve()
            if not resolved.exists():
                broken.append((str(path.relative_to(ROOT)), target))

    if broken:
        details = "\n".join(f"  - {src}: {dst}" for src, dst in broken)
        raise SystemExit(f"Broken relative Markdown links found:\n{details}")
    print(f"PASS markdown links ({len(md_files)} files checked)")


def check_archive_hashes() -> None:
    total_files = 0
    for group in ("accepted", "submitted"):
        manifest = ROOT / group / f"{group}.json"
        records = json.loads(manifest.read_text(encoding="utf-8"))
        for record in records:
            package_dir = ROOT / group / record["directory"]
            for rel_path, expected in record["source_sha256"].items():
                file_path = package_dir / rel_path
                if not file_path.is_file():
                    raise SystemExit(f"Missing archived file: {file_path.relative_to(ROOT)}")
                actual = hashlib.sha256(file_path.read_bytes()).hexdigest()
                if actual != expected:
                    raise SystemExit(
                        f"SHA-256 mismatch for {file_path.relative_to(ROOT)}: "
                        f"expected {expected}, got {actual}"
                    )
                total_files += 1
    print(f"PASS archive SHA-256 manifests ({total_files} files verified)")


def check_site_export() -> None:
    with tempfile.TemporaryDirectory() as tmp:
        out_dir = Path(tmp) / "theoremos-public"
        subprocess.run(
            [sys.executable, str(ROOT / "frontend" / "export-site.py"), str(out_dir)],
            cwd=ROOT,
            check=True,
        )
        required = (
            "index.html",
            "en/index.html",
            "archive.html",
            "en/archive.html",
            "data/catalog.json",
            "docs/examples/lean-check/Submission.lean",
        )
        for rel_path in required:
            target = out_dir / rel_path
            if not target.is_file():
                raise SystemExit(f"Site export missing required file: {rel_path}")
        catalog = json.loads((out_dir / "data/catalog.json").read_text(encoding="utf-8"))
        if not catalog:
            raise SystemExit("Exported data/catalog.json is empty")
    print("PASS static site export")


def main() -> None:
    check_markdown_links()
    check_archive_hashes()
    check_site_export()


if __name__ == "__main__":
    main()
