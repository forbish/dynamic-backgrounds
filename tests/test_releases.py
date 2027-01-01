import hashlib
import json
import runpy
import shutil
import subprocess  # nosec B404 - isolated Git and Python fixture commands only
import sys
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from scripts import package

WORKFLOW = package.ROOT / ".github/scripts"
plan = runpy.run_path(str(WORKFLOW / "releases.py"))["plan"]


class ReleaseTests(unittest.TestCase):
    previous = "## [Unreleased]\n\n## [1.0.0]\n- Initial\n"

    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name)
        self.planner = WORKFLOW / "component-releases.py"
        policy = Path(".github/release-components.json")
        self.policy = self.root / policy
        self.policy.parent.mkdir()
        self.policy.write_bytes((package.ROOT / policy).read_bytes())
        override = patch.object(package, "ROOT", self.root)
        override.start()
        self.addCleanup(override.stop)
        for name in package.COMPONENTS:
            self.write(name, self.previous)

        self.git("init", "-q")
        self.base = self.commit()

    def git(self, *args):
        executable = shutil.which("git")
        self.assertIsNotNone(executable, "Git is required for release tests")
        return subprocess.check_output(  # nosec B603 - fixed argv in a disposable repo
            [
                executable,
                "-c",
                "user.name=Fixture",
                "-c",
                "user.email=fixture@example.invalid",
                "-c",
                "core.autocrlf=false",
                *args,
            ],
            cwd=self.root,
            text=True,
        ).strip()

    def commit(self):
        self.git("add", ".")
        parents = ["-p", self.base] if hasattr(self, "base") else []
        return self.git(
            "commit-tree", self.git("write-tree"), *parents, "-m", "fixture"
        )

    def write(self, name, text):
        log = self.root / package.component_root(name) / "CHANGELOG.md"
        log.parent.mkdir(exist_ok=True)
        log.write_text(text, encoding="utf8", newline="\n")

    def changes(self, *paths):
        for path in paths:
            target = self.root / path
            target.parent.mkdir(parents=True, exist_ok=True)
            target.write_text("changed", encoding="utf8")
        result = subprocess.run(  # nosec B603 - isolated local planner and fixture SHAs
            [sys.executable, "-I", str(self.planner), self.base, self.commit()],
            cwd=self.root,
            text=True,
            capture_output=True,
        )
        if result.returncode:
            raise ValueError(result.stderr)
        return plan("changes", json.loads(result.stdout))

    def test_inventory(self):
        policy = json.loads(self.policy.read_text())
        self.assertEqual(set(policy), set(package.COMPONENTS))
        for name, spec in policy.items():
            root = package.component_root(name)
            self.assertEqual(spec["changelog"], (root / "CHANGELOG.md").as_posix())
            owned = (
                package.GALLERY_FILES if name == "preview" else package.RUNTIME[name]
            )
            self.assertCountEqual(spec["paths"], owned)

    def test_independent_versions(self):
        with self.assertRaisesRegex(ValueError, "shape-field requires"):
            self.changes("shape-field/shape-field.js")
        self.write(
            "shape-field", self.previous.replace("## [1", "## [1.0.1]\n- Fix\n## [1")
        )
        self.assertEqual(self.changes(), ["shape-field/v1.0.1"])
        with self.assertRaisesRegex(ValueError, "preview requires"):
            self.changes("preview.css")
        self.write(
            "preview", self.previous.replace("## [1", "## [1.1.0]\n- Add\n## [1")
        )
        self.assertEqual(self.changes(), ["preview/v1.1.0", "shape-field/v1.0.1"])

    def test_shared_runtime_requires_all_owners(self):
        for name in package.COMPONENTS:
            self.write(
                name, self.previous.replace("## [1", "## [1.0.1]\n- Share\n## [1")
            )
        self.assertCountEqual(
            self.changes("background.js"),
            [f"{name}/v1.0.1" for name in package.COMPONENTS],
        )

    def test_gallery_only_release(self):
        with self.assertRaisesRegex(ValueError, "preview requires"):
            self.changes("preview.js")
        self.write(
            "preview",
            self.previous.replace("## [1", "## [1.0.1]\n- Fix gallery\n## [1"),
        )
        self.assertEqual(self.changes("assets/favicon.png"), ["preview/v1.0.1"])
        self.assertEqual(self.changes("index.html", "preview.css"), ["preview/v1.0.1"])

    def test_documentation_and_tooling(self):
        self.write(
            "preview", self.previous.replace("[Unreleased]", "[Unreleased]\n- Pending")
        )
        self.assertEqual(
            self.changes(
                "shape-field/README.md", "package-lock.json", "assets/icon.svg"
            ),
            [],
        )
        self.write("preview", self.previous.replace("Initial", "Rewrite"))
        with self.assertRaisesRegex(ValueError, "unchanged history"):
            self.changes()

    def test_notes_only_and_extra_versions(self):
        entry = "## [1.0.1]\n- Fix\n"
        self.write("preview", self.previous.replace("## [1", entry + "## [1"))
        self.assertEqual(self.changes(), ["preview/v1.0.1"])
        self.write(
            "preview",
            self.previous.replace("## [1", "## [2.0.0]\n- Extra\n" + entry + "## [1"),
        )
        with self.assertRaisesRegex(ValueError, "one newer"):
            self.changes()

    def test_protected_ownership(self):
        self.policy.write_text("{}")
        with self.assertRaisesRegex(ValueError, "ownership changes"):
            self.changes("preview.js")

    def test_bootstrap_catalog_pins_all_renderers_at_one_commit(self):
        # An annotated tag and lightweight tags must resolve to the same commit.
        for path in package.RUNTIME["preview"]:
            target = self.root / path
            target.parent.mkdir(exist_ok=True)
            target.write_text(path, encoding="utf8")
        for name in ("index.html", "preview.css"):
            shutil.copyfile(
                Path(__file__).resolve().parents[1] / name, self.root / name
            )
        commit = self.commit()
        tags = plan("bootstrap", [])
        for i, tag in enumerate(tags):
            args = ["-a", "-m", "fixture"] if i == 0 else []
            self.git("tag", *args, tag, commit)
        catalog = self.root / "catalog"
        catalog.write_text("\n".join(tags))
        site = self.root / "site"
        with patch.object(package, "check_cdn") as check:
            package.site(site, catalog, tags)
        html = (site / "index.html").read_text(encoding="utf8")
        self.assertEqual(html.count(f"@{commit}/"), len(package.RENDERERS))
        self.assertEqual(
            check.call_count,
            len(package.RENDERERS) * (1 + len(package.SHARED)) + len(package.STYLED),
        )
        for call in check.call_args_list:
            url, data = call.args
            self.assertEqual(
                url,
                f"https://cdn.jsdelivr.net/gh/forbish/dynamic-backgrounds@{commit}/{data.decode()}",
            )

    def test_isolated_launcher(self):
        # Run outside the checkout, without relying on PYTHONPATH or the working directory.
        command = [sys.executable, "-I", "-B", str(WORKFLOW / "releases.py"), "pages"]
        result = subprocess.check_output(command, cwd=self.root)  # nosec B603
        self.assertEqual(json.loads(result), [])

    def test_manual_modes(self):
        self.assertEqual(plan("pages", ""), [])
        self.assertEqual(
            plan("bootstrap", ""), [f"{n}/v1.0.0" for n in package.COMPONENTS]
        )
        self.write("preview", self.previous.replace("1.0.0", "2.0.0"))
        self.assertEqual(plan("preview", ""), ["preview/v2.0.0"])
        with self.assertRaisesRegex(ValueError, "Bootstrap"):
            plan("bootstrap", "")


class ReleasePolicyTests(unittest.TestCase):
    def test_contractor_planner_targets_and_provenance(self):
        manifest = json.loads(
            (package.ROOT / ".github/contractor.json5").read_text(encoding="utf8")
        )
        (vendor,) = [v for v in manifest["vendors"] if v["id"] == "release-contract"]
        self.assertFalse(vendor["trackUpdates"])
        self.assertEqual(vendor["fetch"]["repo"], "forbish/repo-template")
        pin = vendor["currentDigest"]
        self.assertRegex(pin, r"^[0-9a-f]{40}$")
        files = vendor["files"]
        self.assertCountEqual(
            [f["source"] for f in files],
            ["tools/component-releases.py", "tools/release-changelog.py"],
        )
        for entry in files:
            source = entry["source"]
            name = Path(source).name
            self.assertEqual(entry["target"], f".github/scripts/{name}")
            self.assertFalse((package.ROOT / "scripts" / name).exists())
            self.assertEqual(
                entry["digestSource"],
                f"https://raw.githubusercontent.com/forbish/repo-template/{pin}/{source}",
            )
            self.assertEqual(
                entry["digest"],
                "sha256:" + hashlib.sha256((WORKFLOW / name).read_bytes()).hexdigest(),
            )

    def test_dispatch_checks_commit_and_numeric_component_order(self):
        tag = "shape-field/v1.9.0"
        with patch.object(package.subprocess, "check_output") as git:
            git.side_effect = ["abc", "abc", "shape-field/v1.8.0\nshape-field/v1.9.0"]
            package.verify_tag(tag)
            self.assertEqual(
                git.call_args.args[0],
                [shutil.which("git"), "tag", "--list", "shape-field/v*"],
            )
            git.side_effect = ["abc", "abc", "shape-field/v1.10.0"]
            with self.assertRaisesRegex(ValueError, "precedes"):
                package.verify_tag(tag)
            git.side_effect = ["old", "abc"]
            with self.assertRaisesRegex(ValueError, "tested commit"):
                package.verify_tag(tag)

    def test_invalid_tags(self):
        with tempfile.TemporaryDirectory() as temp:
            for tag in [
                "v1.0.0",
                "../v0.1.0",
                "preview/v00.1.0",
                "shape-field/v999.0.0",
            ]:
                with self.subTest(tag=tag), self.assertRaises(ValueError):
                    package.release(tag, Path(temp) / "release")

    def test_release_notes(self):
        sample = "## [Unreleased]\n- Pending\n## [1.2.3]\n- Current\n## [1.0.0]\n- Past"
        self.assertEqual(package.read_notes(sample), ("1.2.3", "- Current"))
        with self.assertRaisesRegex(ValueError, "Unreleased"):
            package.read_notes(sample, releasing=True)
        for bad in [
            "",
            sample.replace("1.0.0", "1.2.3"),
            sample.replace("1.0.0", "2.0.0"),
            sample.replace("- Current", ""),
            sample.replace("- Current", "<!--\n- TODO\n-->"),
            sample.replace("1.2.3", "01.2.3"),
        ]:
            with self.subTest(notes=bad), self.assertRaises(ValueError):
                package.read_notes(bad)
