import base64
import hashlib
import posixpath
import re
import tempfile
import unittest
from pathlib import Path
from unittest.mock import MagicMock, patch
from zipfile import ZipFile

from scripts import package


class DistributionTests(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name)
        self.site = self.root / "site"

    def site_files(self):
        return {
            p.relative_to(self.site).as_posix()
            for p in self.site.rglob("*")
            if p.is_file()
        }

    def assert_local_links(self, bundle):
        names = set(bundle.namelist())
        for doc in (name for name in names if name.endswith((".md", ".html"))):
            text = bundle.read(doc).decode("utf-8")
            if doc.endswith(".md"):
                text = re.sub(r"```.*?```", "", text, flags=re.S)
            links = re.findall(r"\]\(([^)]+)\)", text)
            links.extend(re.findall(r"""(?:href|src)=["']([^"']+)["']""", text))
            for url in links:
                if "://" not in url and not url.startswith("#"):
                    path = re.split(r"[?#]", url)[0]
                    self.assertIn(
                        posixpath.normpath((Path(doc).parent / path).as_posix()),
                        names,
                        doc,
                    )

    def test_gallery_signature_matches_its_release(self):
        version, _ = package.metadata("preview")
        page = (package.ROOT / "index.html").read_text(encoding="utf8")
        self.assertIn(f"<span>forbish/dynamic-backgrounds - v{version}</span>", page)

    def test_gallery_uses_one_intact_preset(self):
        css = (package.ROOT / "preview.css").read_bytes()
        header, bundle = css.split(b"@layer glasskit-preset {\n")
        upstream, _ = bundle.split(b"}\n\n/* Dynamic Backgrounds gallery */")
        digest = hashlib.sha256(upstream).hexdigest().encode()
        self.assertIn(b"dist/glasskit-preset.css SHA-256: " + digest, header)
        self.assertEqual(css.count(b"/* GlassKitPreset\n"), 1)
        self.assertNotIn(b"@import ", css)

    def test_online_preset_replaces_only_the_bundled_copy(self):
        catalog = self.root / "releases"
        catalog.write_text("")
        package.site(self.site, published=catalog)
        html = (self.site / "index.html").read_text(encoding="utf8")
        url = re.search(
            r'href="(https://cdn\.jsdelivr\.net/gh/forbish/GlassKitPreset@v\d+\.\d+\.\d+/dist/glasskit-preset\.css)"',
            html,
        )[1]
        css = (package.ROOT / "preview.css").read_bytes()
        bundle = css.split(b"@layer glasskit-preset {\n")[1].split(
            b"}\n\n/* Dynamic Backgrounds gallery */"
        )[0]
        digest = base64.b64encode(hashlib.sha384(bundle).digest()).decode("ascii")
        source = Path(package.__file__).read_text(encoding="utf8")
        self.assertEqual(source.count(f'url = "{url}"'), 1)
        self.assertEqual(html.lower().count("content-security-policy"), 1)
        self.assertEqual(html.count("cdn.jsdelivr.net/gh/forbish/GlassKitPreset@"), 2)
        self.assertIn(f"""content="style-src-elem 'self' {url}">""", html)
        self.assertEqual(html.count(f'href="{url}"'), 1)
        self.assertIn(
            f'href="{url}" integrity="sha384-{digest}" '
            'crossorigin="anonymous" referrerpolicy="no-referrer"',
            html,
        )
        css = (self.site / "preview.css").read_bytes()
        self.assertNotIn(b"@layer glasskit-preset", css)
        self.assertIn(b".signature", css)

    def test_pages_contains_only_the_runtime(self):
        package.site(self.site)
        paths = self.site_files()
        self.assertEqual(paths, set(package.RUNTIME["preview"]))
        self.assertIn("index.html", paths)
        self.assertIn("assets/favicon.png", paths)
        for name in package.RENDERERS:
            index = (self.site / name / "index.html").read_text(encoding="utf-8")
            for file in package.SHARED:
                digest = hashlib.sha256((self.site / file).read_bytes()).hexdigest()
                self.assertIn("../" + package.versioned(file, digest), index)
        self.assertEqual(
            {p.split("/")[0] for p in paths if "/" in p}, {"assets", *package.RENDERERS}
        )
        self.assertNotIn("kaleidoscope/glassmorphism.js", paths)
        self.assertFalse(
            any(p.startswith(("reference/", ".github/", "scripts/")) for p in paths)
        )
        with self.assertRaises(FileExistsError):
            package.site(self.site)

    def test_independent_bundles(self):
        for name in package.COMPONENTS:
            with self.subTest(name=name):
                target = self.root / name
                version, notes = package.metadata(name)
                package.release(f"{name}/v{version}", target, require_clean=False)
                archive = target / f"{name}-{version}.zip"
                with ZipFile(archive) as bundle:
                    names = bundle.namelist()
                    self.assertCountEqual(names, set(package.files(name)))
                    self.assertEqual(
                        bundle.read("LICENSE"), (package.ROOT / "LICENSE").read_bytes()
                    )
                    for path in package.SHARED:
                        self.assertEqual(
                            bundle.read(path), (package.ROOT / path).read_bytes()
                        )
                    self.assert_local_links(bundle)
                    self.assertNotIn("kaleidoscope/glassmorphism.js", names)
                    if name == "preview":
                        self.assertIn("RELEASING.md", names)
                        self.assertIn("assets/icon.svg", names)
                        for renderer in package.RENDERERS:
                            self.assertIn(f"{renderer}/README.md", names)
                            self.assertIn(f"assets/{renderer}.jpg", names)
                    else:
                        self.assertTrue(
                            all(
                                p in ("LICENSE", *package.SHARED)
                                or p.startswith(name + "/")
                                for p in names
                            )
                        )
                digest = hashlib.sha256(archive.read_bytes()).hexdigest()
                self.assertEqual(
                    (target / "SHA256SUMS").read_text().strip(),
                    f"{digest}  {archive.name}",
                )
                self.assertEqual(
                    (target / "notes.md").read_text(encoding="utf-8").strip(), notes
                )

    def test_only_current_published_versions_get_cdn_pins(self):
        catalog = self.root / "releases"
        version = package.metadata("shape-field")[0]
        catalog.write_text(
            f"shape-field/v{version}\t1\t21\t22\npreview/v2.0.0\t2\n"
            "shape-field/v0.9.0\t3\nshape-bokeh/v0.9.0\t4\nunrelated\t5\n"
        )
        commit = "b" * 40
        with patch.object(
            package.subprocess,
            "check_output",
            side_effect=[
                commit + "\n",
                (package.ROOT / "shape-field/shape-field.js").read_bytes(),
                (package.ROOT / "shape-field/shape-field.css").read_bytes(),
                *((package.ROOT / file).read_bytes() for file in package.SHARED),
            ],
        ) as git, patch.object(package, "check_cdn") as check:
            pins = package.site(self.site, published=catalog)
        self.assertEqual(self.site_files(), set(package.RUNTIME["preview"]))
        index = (self.site / "index.html").read_text(encoding="utf-8")
        self.assertEqual(index.count("data-release="), 1)
        base = f"https://cdn.jsdelivr.net/gh/forbish/dynamic-backgrounds@{commit}/"
        self.assertIn(
            f'value="shape-field" data-release="v{version}" data-cdn="{base}"', index
        )
        self.assertEqual(
            [call.args[0] for call in check.call_args_list],
            [base + "shape-field/shape-field." + ext for ext in ("js", "css")]
            + [base + file for file in package.SHARED],
        )
        self.assertEqual(
            git.call_args_list[0].args[0][-1],
            f"refs/tags/shape-field/v{version}^{{commit}}",
        )
        checks = package.delivery_checks(self.site, pins)
        self.assertEqual(
            {url for url in checks if url.startswith(package.CDN_PREFIX)},
            {call.args[0] for call in check.call_args_list},
        )
        self.assertEqual(
            checks[package.PAGES][1],
            hashlib.sha256((self.site / "index.html").read_bytes()).hexdigest(),
        )
        for path in ("shape-field/shape-field.js", "shape-field/shape-field.css"):
            self.assertEqual(checks[base + path], checks[package.PAGES + path])

    def test_pages_checks_cover_the_gallery_frames_and_offline_export_sources(self):
        pins = package.site(self.site)
        checks = package.delivery_checks(self.site, pins)
        mime = {
            ".html": "text/html",
            ".css": "text/css",
            ".js": "text/javascript",
            ".png": "image/png",
        }
        for path in package.RUNTIME["preview"]:
            data = (self.site / path).read_bytes()
            digest = hashlib.sha256(data).hexdigest()
            relative = path if path != "index.html" else ""
            if relative.endswith("/index.html"):
                relative += "?preview"
            url = package.PAGES + relative
            self.assertEqual(checks[url][:2], (len(data), digest))
            self.assertIn(mime[Path(path).suffix], checks[url][2])
            if path.endswith((".js", ".css")):
                self.assertEqual(checks[f"{url}?v={digest[:12]}"], checks[url])
        self.assertTrue(all(url.startswith(package.PAGES) for url in checks))

    def test_missing_new_release_blocks_staging(self):
        catalog = self.root / "releases"
        catalog.write_text("shape-field/v1.0.0")
        with self.assertRaisesRegex(ValueError, "preview/v1.0.0"):
            package.site(self.site, catalog, ["shape-field/v1.0.0", "preview/v1.0.0"])

    def test_empty_catalog_needs_no_git_or_downloads(self):
        catalog = self.root / "releases"
        catalog.write_text("")
        with patch.object(package, "subprocess") as external:
            package.site(self.site, published=catalog)
            self.assertEqual(external.mock_calls, [])
        self.assertNotIn(
            "data-cdn", (self.site / "index.html").read_text(encoding="utf-8")
        )

    def test_cdn_origin_checked_before_download(self):
        with patch.object(package.cdn_opener, "open") as fetch:
            with self.assertRaisesRegex(ValueError, "Unexpected CDN origin"):
                package.check_cdn("https://example.invalid/file.js", b"source")
            with self.assertRaisesRegex(ValueError, "renderer"):
                package.check_cdn(package.CDN_PREFIX + "a" * 40 + "/file.html", b"page")
            fetch.assert_not_called()

    def test_cdn_refuses_redirects(self):
        handler = next(
            h for h in package.cdn_opener.handlers if isinstance(h, package.NoRedirect)
        )
        self.assertIsNone(
            handler.redirect_request(
                MagicMock(), None, 302, "Found", {}, "https://example.invalid/file.js"
            )
        )

    def test_cdn_response_must_be_complete_and_browser_compatible(self):
        for ext, mime, body, status, valid in [
            ("js", "application/javascript", b"source", 200, True),
            ("css", "text/css", b"source", 200, True),
            ("js", "text/html", b"source", 200, False),
            ("css", "text/css", b"source!", 200, False),
            ("js", "text/javascript", b"source", 206, False),
        ]:
            with self.subTest(ext=ext, mime=mime), patch.object(
                package.cdn_opener, "open"
            ) as fetch:
                response = MagicMock(status=status)
                fetch.return_value.__enter__.return_value = response
                response.headers.get_content_type.return_value = mime
                response.read.return_value = body
                if valid:
                    package.check_cdn(
                        package.CDN_PREFIX + "a" * 40 + "/file." + ext, b"source"
                    )
                else:
                    with self.assertRaises(ValueError):
                        package.check_cdn(
                            package.CDN_PREFIX + "a" * 40 + "/file." + ext, b"source"
                        )

    def test_cdn_pin_requires_matching_tagged_files(self):
        package.site(self.site)
        for commit, message in [
            ("main", "Invalid commit"),
            ("c" * 40, "Tagged asset differs"),
        ]:
            with self.subTest(commit=commit), patch.object(
                package.subprocess, "check_output", side_effect=[commit, b"wrong bytes"]
            ), self.assertRaisesRegex(ValueError, message):
                package.release_cdn(self.site, "shape-field", "1.0.0")
