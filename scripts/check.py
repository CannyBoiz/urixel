# /// script
# requires-python = ">=3.12"
# dependencies = ["markdown-it-py==4.4.0"]
# ///
"""Checks what breaks silently here: versions that differ, dead links, invalid JSON and guide
code that differs from the project it comes from.

Run `uv run scripts/check.py` from anywhere. CI runs it too.
"""

import itertools
import json
import pathlib
import re
import subprocess
import sys
from urllib.parse import unquote, urlsplit

from markdown_it import MarkdownIt

REPO = pathlib.Path(__file__).resolve().parents[1]
MARKDOWN = MarkdownIt().enable("table")
STYLE = "plugins/urixel/skills/cannyboiz-typescript-style/references"
# Every ts and json block in these guides must be code from the example project.
GUIDES = [f"{STYLE}/hono.md", f"{STYLE}/style.md", f"{STYLE}/tooling.md"]
EXAMPLE = "examples/hono-sources-api"
errors: list[str] = []


def anchors(text: str) -> set[str]:
    """The anchors GitHub gives the headings: the visible text, lowercase, no punctuation."""
    tokens = MARKDOWN.parse(text)
    found = set()
    for opening, heading in zip(tokens, tokens[1:]):
        if opening.type != "heading_open":
            continue
        parts = [t.content for t in heading.children or [] if t.type in ("text", "code_inline")]
        name = re.sub(r"[^\w\- ]", "", "".join(parts).lower()).replace(" ", "-")
        # A repeated heading gets the first free number: -1, -2 and so on.
        numbered = (f"{name}-{n}" if n else name for n in itertools.count())
        found.add(next(anchor for anchor in numbered if anchor not in found))
    return found


assert anchors("# R3 · Use (`agy`)\n# [A b](c.md)\n# A *b*") == {"r3--use-agy", "a-b", "a-b-1"}


def check_versions() -> None:
    def load(path: str) -> dict:
        return json.loads((REPO / path).read_text())

    readme = re.search(r"Experimental · (\d+\.\d+\.\d+)\.", (REPO / "README.md").read_text())
    found = {
        "Codex": load("plugins/urixel/.codex-plugin/plugin.json")["version"],
        "Antigravity": load(".antigravity-plugin/plugin.json")["version"],
        "Claude Code": load(".claude-plugin/marketplace.json")["plugins"][0]["version"],
        "README": readme[1] if readme else "missing",
    }
    if len(set(found.values())) > 1:
        errors.append(f"versions differ: {found}")


def reject(constant: str) -> None:
    raise ValueError(f"{constant} isn't JSON")


def is_json(code: str) -> bool:
    try:
        json.loads(code, parse_constant=reject)
        return True
    except ValueError:
        pass
    # A block may show only part of an object, such as `"exports": { ... }`.
    try:
        return bool(json.loads("{" + code + "}", parse_constant=reject))
    except ValueError:
        return False


def check_markdown(path: pathlib.Path) -> None:
    name = path.relative_to(REPO)
    for token in MARKDOWN.parse(path.read_text()):
        line = token.map[0] + 1 if token.map else 0
        if token.type == "fence" and token.info.split()[:1] == ["json"] and not is_json(token.content):
            errors.append(f"{name}:{line}: invalid json block")
        for child in token.children or []:
            link = str(child.attrGet("href") or child.attrGet("src") or "")
            url = urlsplit(link)
            if not link or url.scheme or url.netloc:
                continue
            place, anchor = unquote(url.path), unquote(url.fragment)
            # GitHub reads a leading slash as the top of the repository.
            start = REPO if place.startswith("/") else path.parent
            target = (start / place.lstrip("/")).resolve() if place else path
            if not (target.is_relative_to(REPO) and target.exists()):
                errors.append(f"{name}:{line}: dead link: {link}")
            elif anchor and target.suffix == ".md" and anchor not in anchors(target.read_text()):
                errors.append(f"{name}:{line}: no such heading: {link}")


def tracked(pattern: str) -> list[str]:
    listed = subprocess.check_output(["git", "-C", REPO, "ls-files", "-z", pattern], text=True)
    return listed.split("\0")[:-1]


def unindented(code: str) -> str:
    return "\n".join(line.strip() for line in code.strip().splitlines())


def check_guide_code() -> None:
    sources = {file: unindented((REPO / file).read_text()) for file in tracked(EXAMPLE)}
    for guide in GUIDES:
        for token in MARKDOWN.parse((REPO / guide).read_text()):
            if token.type != "fence" or token.info not in ("ts", "json"):
                continue
            # A first line such as `// packages/data/src/sources.ts` names the file.
            comment, _, code = token.content.partition("\n")
            if not comment.startswith("//"):
                comment, code = "", token.content
            if comment.startswith("// Shape only"):
                continue
            path = re.match(r"// (\S+/\S+\.ts)\b", comment)
            places = [sources.get(f"{EXAMPLE}/{path[1]}", "")] if path else sources.values()
            if not any(unindented(code) in place for place in places):
                line = token.map[0] + 1 if token.map else 0
                errors.append(f"{guide}:{line}: this code isn't in {EXAMPLE}/{path[1] if path else ''}")


check_versions()
check_guide_code()
for file in tracked("*.md"):
    check_markdown(REPO / file)
if errors:
    sys.exit("\n".join(errors))
