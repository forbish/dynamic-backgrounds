import base64
import hashlib
import json
import runpy
import unittest
from pathlib import Path
from unittest.mock import MagicMock, Mock, patch

verifier = runpy.run_path(".github/scripts/verify-preset.py")
verify = verifier["verify"]
css = b"/* test stylesheet */"
sheet = b"@layer glasskit-preset {\n" + css + b"}\n\n/* Dynamic Backgrounds gallery */"
candidate = (
    'url = "https://cdn.jsdelivr.net/gh/forbish/GlassKitPreset@v2.0.0/dist/glasskit-preset.css"\n'
    'integrity = "sha384-'
    + base64.b64encode(hashlib.sha384(css).digest()).decode()
    + '"'
)


class PresetTests(unittest.TestCase):
    def setUp(self):
        self.asset = {
            "name": "glasskit-preset.css",
            "state": "uploaded",
            "size": len(css),
            "digest": "sha256:" + hashlib.sha256(css).hexdigest(),
            "browser_download_url": "https://github.com/forbish/GlassKitPreset/releases/download/v2.0.0/glasskit-preset.css",
        }
        self.release = {
            "id": 12,
            "url": "https://api.github.com/repos/forbish/GlassKitPreset/releases/12",
            "published_at": "2027-01-01T00:00:00Z",
            "tag_name": "v2.0.0",
            "immutable": True,
            "draft": False,
            "prerelease": False,
            "assets": [self.asset],
        }
        self.cdn = css
        self.fetch = Mock(side_effect=self.download)
        mock = patch.dict(verify.__globals__, fetch=self.fetch)
        mock.start()
        self.addCleanup(mock.stop)

    def download(self, host, path, mime, limit):
        if host == "api.github.com":
            self.assertEqual(path, "/repositories/1519059948/releases/tags/v2.0.0")
            return json.dumps(self.release)
        self.assertEqual(host, "cdn.jsdelivr.net")
        self.assertEqual(
            path, "/gh/forbish/GlassKitPreset@v2.0.0/dist/glasskit-preset.css"
        )
        return self.cdn

    def test_standalone_without_archive(self):
        verify(candidate, sheet)
        self.assertEqual(self.fetch.call_count, 2)

    def test_historical_rollback(self):
        historical = candidate.replace("v2.0.0", "v1.0.1")
        with self.assertRaisesRegex(ValueError, "Unreviewed historical preset"):
            verify(historical, sheet)

        source = Path("scripts/package.py").read_text(encoding="utf8")
        if "GlassKitPreset@v1." in source:
            bundle = Path("preview.css").read_bytes()
            verify(source, bundle)
            with self.assertRaises(ValueError):
                verify(source.replace("integrity =", "missing ="), bundle)
            if verifier["LEGACY_SRI"] in source:
                with self.assertRaises(ValueError):
                    verify(source.replace("v1.0.1", "v2.0.0"), bundle)
        self.fetch.assert_not_called()

    def test_missing_or_invalid_evidence(self):
        for change in [
            {"assets": []},
            {"assets": [self.asset, self.asset]},
            {"assets": [dict(self.asset, size=0)]},
            {"assets": [dict(self.asset, digest="sha256:" + "0" * 64)]},
            {"assets": [dict(self.asset, state="open")]},
            {"immutable": False},
            {"draft": True},
            {"prerelease": True},
            {"tag_name": "v2.0.1"},
        ]:
            with patch.dict(self.release, change), self.assertRaises(ValueError):
                verify(candidate, sheet)

    def test_mismatched_bytes_and_integrity(self):
        self.cdn = b"!" + css[1:]
        with self.assertRaises(ValueError):
            verify(candidate, sheet)
        altered = candidate.replace(
            base64.b64encode(hashlib.sha384(css).digest()).decode(),
            base64.b64encode(hashlib.sha384(self.cdn).digest()).decode(),
        )
        with self.assertRaises(ValueError):
            verify(altered, sheet)
        with self.assertRaises(ValueError):
            verify(altered, sheet.replace(css, self.cdn))


class TransportTests(unittest.TestCase):
    def test_css_requires_public_cors_and_direct_success(self):
        fetch = verifier["fetch"]
        client = MagicMock()
        response = client.return_value.getresponse.return_value.__enter__.return_value
        response.read.return_value = css
        with patch.dict(fetch.__globals__, HTTPSConnection=client):
            for status, mime, origin in [
                (302, "text/css", "*"),
                (200, "text/html", "*"),
                (200, "text/css", None),
                (200, "text/css", "*"),
            ]:
                response.status = status
                response.headers.get_content_type.return_value = mime
                response.getheader.return_value = origin
                args = ("example.invalid", "/preset.css", "text/css", len(css))
                if status == 200 and mime == "text/css" and origin == "*":
                    self.assertEqual(fetch(*args), css)
                else:
                    with self.assertRaises(ValueError):
                        fetch(*args)
