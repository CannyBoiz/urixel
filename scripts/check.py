"""Checks what breaks silently here: versions that differ, dead links and invalid JSON.

Run `python3 scripts/check.py` from anywhere. CI runs it too.
"""

import collections
import json
import pathlib
import re
import subprocess
import sys

REPO = pathlib.Path(__file__).resolve().parents[1]
FENCE = re.compile(r"^( *)```(\w*)\n(.*?)^\1```", re.S | re.M)
errors: list[str] = []


def slug(heading: str) -> str:
    """The anchor GitHub gives a heading."""
    return re.sub(r"[^\w\- ]", "", heading.strip().lower()).replace(" ", "-")


assert slug("Antigravity (`agy`)") == "antigravity-agy"
assert slug("R3 · Naming, the Hono half") == "r3--naming-the-hono-half"


def anchors(text: str) -> set[str]:
    seen = collections.Counter[str]()
    found = set()
    for heading in re.findall(r"^#+ (.*)$", FENCE.sub("", text), re.M):
        name = slug(heading)
        # A repeated heading gets -1, -2 and so on.
        found.add(f"{name}-{seen[name]}" if seen[name] else name)
        seen[name] += 1
    return found


def check_versions() -> None:
    def version(path: str) -> str:
        return json.loads((REPO / path).read_text())["version"]

    marketplace = json.loads((REPO / ".claude-plugin/marketplace.json").read_text())
    readme = re.search(r"Experimental · (\d+\.\d+\.\d+)\.", (REPO / "README.md").read_text())
    found = {
        "plugins/urixel/.codex-plugin/plugin.json": version("plugins/urixel/.codex-plugin/plugin.json"),
        ".antigravity-plugin/plugin.json": version(".antigravity-plugin/plugin.json"),
        ".claude-plugin/marketplace.json": marketplace["plugins"][0]["version"],
        "README.md": readme[1] if readme else "missing",
    }
    if len(set(found.values())) > 1:
        errors.append(f"versions differ: {found}")


def check_markdown(path: pathlib.Path) -> None:
    text = path.read_text()
    name = path.relative_to(REPO)
    for _, language, code in FENCE.findall(text):
        if language != "json":
            continue
        # A block may show only part of an object, such as `"exports": { ... }`.
        body = code if code.lstrip().startswith(("{", "[")) else "{" + code + "}"
        try:
            json.loads(body)
        except ValueError as error:
            errors.append(f"{name}: invalid json block: {error}")

    prose = re.sub(r"`[^`\n]*`", "", FENCE.sub("", text))
    for link in re.findall(r"\]\(([^)\s]+)\)", prose):
        if re.match(r"[a-z]+:", link):
            continue
        target_path, _, anchor = link.partition("#")
        target = path.parent / target_path if target_path else path
        if not target.exists():
            errors.append(f"{name}: dead link: {link}")
        elif anchor and target.suffix == ".md" and anchor not in anchors(target.read_text()):
            errors.append(f"{name}: no such heading: {link}")


check_versions()
files = subprocess.check_output(["git", "-C", REPO, "ls-files", "*.md"], text=True).split("\n")
for file in filter(None, files):
    check_markdown(REPO / file)
if errors:
    sys.exit("\n".join(errors))
