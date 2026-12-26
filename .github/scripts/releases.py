"""Select independent releases from the tested merge tree."""

import argparse
import json
import sys
from pathlib import Path

# Isolated workflow runs do not put the checkout on Python's import path.
if __name__ == "__main__":
    sys.path.insert(0, str(Path(__file__).resolve().parents[2]))

from scripts import package


def plan(mode, selected):
    if mode == "pages":
        return []
    if mode == "bootstrap":
        tags = [f"{name}/v1.0.0" for name in package.COMPONENTS]
        if any(
            package.metadata(name, releasing=True)[0] != "1.0.0"
            for name in package.COMPONENTS
        ):
            raise ValueError("Bootstrap requires all components at 1.0.0")
        return tags
    if mode in package.COMPONENTS:
        return [f"{mode}/v{package.metadata(mode, releasing=True)[0]}"]
    if mode != "changes" or not isinstance(selected, list):
        raise ValueError("Expected the protected planner's tag list")
    for tag in selected:
        name, version = package.parse_tag(tag)
        if package.metadata(name, releasing=True)[0] != version:
            raise ValueError(f"{tag} does not match the tested changelog")
    return selected


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "mode", choices=["changes", "bootstrap", "pages", *package.COMPONENTS]
    )
    parser.add_argument("--tags", type=json.loads)
    parser.add_argument("--output", type=Path)
    args = parser.parse_args()
    tags = plan(args.mode, args.tags)
    for tag in tags:
        name, _ = package.parse_tag(tag)
        package.verify_tag(tag, allow_new=True)
        if args.output:
            package.release(tag, args.output / name)
    print(json.dumps(tags))
