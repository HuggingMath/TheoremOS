#!/usr/bin/env python3
"""Export the reviewed public website from a product repository commit."""

import argparse
import re
import shutil
import subprocess
import tempfile
from pathlib import Path
from zipfile import ZipFile


PUBLIC_PATHS = (
    "accepted", "submitted", "in-progress", "proof-kits",
    "docs", "README.md", "README.zh-CN.md", "LICENSE", "CITATION.cff",
)
LEGACY_PUBLIC_PATHS = (
    "examples", "CHANGELOG.md", "scripts/snapshot-evaluation.py",
)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("output", type=Path, help="New directory for the static files")
    parser.add_argument("--revision", default="HEAD", help="Reviewed Git revision (default: HEAD)")
    args = parser.parse_args()
    root = Path(__file__).resolve().parent.parent
    output = args.output.resolve()
    if output.exists():
        parser.error(f"Output already exists: {output}")

    revision = subprocess.check_output(
        ["git", "rev-parse", "--verify", "--end-of-options", f"{args.revision}^{{commit}}"],
        cwd=root, text=True,
    ).strip()
    published = "frontend/published"
    has_published = subprocess.check_output(
        ["git", "ls-tree", "--name-only", revision, "--", published], cwd=root,
    )
    site = published if has_published else "site"
    site_prefix = f"{site}/"
    # The previous checkout layout already stored these files at their public paths.
    has_root_examples = subprocess.check_output(
        ["git", "ls-tree", "--name-only", revision, "--", "examples"], cwd=root,
    )
    public_paths = (site, *PUBLIC_PATHS)
    if has_root_examples:
        public_paths += LEGACY_PUBLIC_PATHS
    output.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryFile() as archive, tempfile.TemporaryDirectory(dir=output.parent) as temporary:
        subprocess.run(
            ["git", "-c", "core.autocrlf=false", "-c", "core.eol=lf",
             "archive", "--format=zip", revision, "--", *public_paths],
            cwd=root, stdout=archive, check=True,
        )
        staged = Path(temporary) / "public"
        staged.mkdir()
        with ZipFile(archive) as files:
            for entry in files.infolist():
                if entry.is_dir():
                    continue
                target = staged / entry.filename.removeprefix(site_prefix)
                target.parent.mkdir(parents=True, exist_ok=True)
                with files.open(entry) as source, target.open("xb") as destination:
                    if target.suffix == ".md" and (
                        entry.filename.startswith("docs/")
                        or entry.filename in {"README.md", "README.zh-CN.md"}
                    ):
                        # The same documents are linked from GitHub and the static host.
                        text = source.read()
                        site_link = b"./" + site_prefix.encode()
                        for prefix in (b"assets/", b"data/", b"lucide-LICENSE.txt"):
                            text = text.replace(site_link + prefix, b"./" + prefix)
                        text = text.replace(b"](" + site_link + b")", b"](./)")
                        repository = b"https://github.com/HuggingMath/TheoremOS/"
                        text = re.sub(rb"(?<=\]\()\.\.?/frontend/(?=\))", repository + b"tree/main/frontend/", text)
                        text = re.sub(rb"(?<=\]\()\.\.?/frontend/", repository + b"blob/main/frontend/", text)
                        destination.write(text)
                    elif entry.filename == "LICENSE":
                        text = source.read()
                        for path in (b"lucide-LICENSE.txt", b"assets/fonts/", b"assets/licenses/"):
                            text = text.replace(site_prefix.encode() + path, path)
                        destination.write(text)
                    else:
                        shutil.copyfileobj(source, destination)
        if (staged / "docs/snapshot-evaluation.py").is_file():
            # Keep links to the previously published download paths working.
            shutil.copytree(staged / "docs/examples", staged / "examples")
            (staged / "scripts").mkdir()
            shutil.copyfile(staged / "docs/snapshot-evaluation.py", staged / "scripts/snapshot-evaluation.py")
            changelog = (staged / "docs/CHANGELOG.md").read_bytes()
            (staged / "CHANGELOG.md").write_bytes(changelog.replace(b"](./", b"](docs/").replace(b"](../", b"]("))
        staged.rename(output)
    print(f"Exported {revision} to {output}")


if __name__ == "__main__":
    main()
