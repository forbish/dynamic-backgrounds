"""Plan independent stable releases using the base commit's ownership map."""
import argparse
import json
import re
import runpy
import subprocess
from pathlib import Path

POLICY = ".github/release-components.json"
NOTES = runpy.run_path(str(Path(__file__).with_name("release-changelog.py")))


def git(*args):
    return subprocess.check_output(["git", *args]).decode("utf-8")


def unique(pairs):
    data = dict(pairs)
    if len(data) != len(pairs):
        raise ValueError("duplicate ownership key")
    return data


def path_ok(path):
    return (isinstance(path, str) and re.fullmatch(r"[\w./-]+", path, re.ASCII)
            and all(p not in ("", ".", "..", ".git") for p in path.split("/")))


def history(text):
    headings = NOTES["sections"](text)
    if len(re.findall(r"^##[ \t]+", text, re.MULTILINE)) != len(headings):
        raise ValueError("invalid changelog heading")
    if not headings or headings[0][1] != "Unreleased" or len(headings) < 2:
        raise ValueError("expected Unreleased and a stable release")
    versions = []
    for h in headings[1:]:
        version = h[1]
        if "/" in version or not version.isascii():
            raise ValueError("invalid stable version")
        NOTES["version_from_tag"]("v" + version)
        parsed = tuple(map(int, version.split(".")))
        if versions and versions[-1] <= parsed:
            raise ValueError("expected strictly descending versions")
        versions.append(parsed)
    return headings, versions


def same_history(name, old, previous, new, current):
    """Allow only the comparison-link rewrite made by the shared notes helper."""
    before = old[previous[1].start():]
    after = new[current[2].start():]
    if before == after:
        return True
    version = current[1][1]
    tag = f"{name}/v{version}"
    prior = f"{name}/v{previous[1][1]}"
    links = re.findall(r"(?m)^\[Unreleased\]: (.+)$", after)
    if len(links) != 1 or after.count(f"[{version}]:") != 1:
        return False
    match = re.fullmatch(r"https://github\.com/([^/]+/[^/]+)/compare/" + re.escape(tag) + r"\.\.\.HEAD", links[0])
    if not match:
        return False
    repo = match[1]
    expected = f"[Unreleased]: https://github.com/{repo}/compare/{prior}...HEAD"
    existing = re.findall(r"(?m)^\[Unreleased\]:.*$", before)
    if existing and existing != [expected]:
        return False
    prepared = NOTES["prepare"](old, tag, prior, repo, "- Release")
    return prepared[NOTES["sections"](prepared)[2].start():] == after


def plan(base, head):
    for sha in (base, head):
        if not re.fullmatch("[0-9a-f]{40}", sha) or git("cat-file", "-t", sha).strip() != "commit":
            raise ValueError("expected full commit SHA")
    git("merge-base", "--is-ancestor", base, head)
    changed = set(git("diff", "--no-renames", "--name-only", "-z", base, head, "--").split("\0"))
    if POLICY in changed:
        raise ValueError("review ownership changes separately")
    policy = json.loads(git("show", base + ":" + POLICY), object_pairs_hook=unique)
    if not isinstance(policy, dict) or not policy:
        raise ValueError("empty ownership map")
    tags, logs = [], set()
    for name, spec in sorted(policy.items()):
        if not re.fullmatch("[a-z0-9][a-z0-9-]*", name) or not isinstance(spec, dict) or set(spec) != {"changelog", "paths"}:
            raise ValueError("invalid component")
        log, paths = spec["changelog"], spec["paths"]
        if not path_ok(log) or log in logs or Path(log).name != "CHANGELOG.md":
            raise ValueError("expected distinct component changelogs")
        logs.add(log)
        if not isinstance(paths, list) or not paths or not all(
                isinstance(p, str) and path_ok(p.removesuffix("/")) for p in paths):
            raise ValueError("expected literal files or directory prefixes")
        touched = any(f != log and (f == p or (p.endswith("/") and f.startswith(p)))
                      for f in changed for p in paths)
        if not touched and log not in changed:
            continue
        old, new = (git("show", sha + ":" + log) for sha in (base, head))
        previous, before = history(old)
        current, after = history(new)
        if after == before and not touched and old[previous[1].start():] == new[current[1].start():]:
            continue
        if after[1:] != before or not same_history(name, old, previous, new, current):
            raise ValueError(f"{name} requires one newer version and unchanged history")
        version = current[1][1]
        NOTES["check"](new, version)
        if NOTES["section_body"](new, current, 0):
            raise ValueError(f"move pending notes into {version}")
        tags.append(f"{name}/v{version}")
    return tags


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("base")
    parser.add_argument("head")
    args = parser.parse_args()
    print(json.dumps(plan(args.base, args.head)))
