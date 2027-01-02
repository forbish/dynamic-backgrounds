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
        self.link = {
            "href": "https://cdn.jsdelivr.net/gh/forbish/GlassKitPreset@v2.0.0/dist/glasskit-preset.css",
            "integrity": "sha384-"
            + base64.b64encode(hashlib.sha384(css).digest()).decode(),
        }
        self.release = Mock(return_value=self.link)
        mock = patch.dict(verify.__globals__, release_link=self.release)
        mock.start()
        self.addCleanup(mock.stop)

    def test_standalone(self):
        verify(candidate, sheet)
        self.release.assert_called_once_with("2.0.0")

    def test_mismatched_release(self):
        for value in [
            {},
            dict(self.link, href="other"),
            dict(self.link, integrity="stale"),
        ]:
            with self.subTest(value=value), self.assertRaises(ValueError):
                self.release.return_value = value
                verify(candidate, sheet)

    def test_invalid_pins_never_execute(self):
        for source in [
            candidate.replace("v2.0.0", "v1.0.1"),
            candidate.replace("v2.0.0", "v2.0.0-rc"),
            candidate.replace("integrity =", "missing ="),
            candidate + candidate,
        ]:
            with self.assertRaises(ValueError):
                verify(source, sheet)
        with self.assertRaises(ValueError):
            verify(candidate, sheet.replace(css, b"tampered"))
        self.release.assert_not_called()

    def test_real_offline_bundle(self):
        source = Path("scripts/package.py").read_text(encoding="utf8")
        tag = verifier["URL"].search(source)[1]
        if not tag.startswith("v1."):
            self.release.return_value = {
                "href": f"https://cdn.jsdelivr.net/gh/forbish/GlassKitPreset@{tag}/dist/glasskit-preset.css",
                "integrity": verifier["SRI"].search(source)[1],
            }
        verify(source, Path("preview.css").read_bytes())


class CheckerTests(unittest.TestCase):
    def test_checker_pin_and_invocation(self):
        run = verifier["release_link"]
        client = MagicMock()
        response = client.return_value.getresponse.return_value.__enter__.return_value
        response.status = 200
        response.read.return_value = b"fixture"
        with patch.dict(run.__globals__, HTTPSConnection=client), patch(
            "subprocess.check_output"
        ) as execute:
            with self.assertRaisesRegex(ValueError, "digest"):
                run("2.0.0")
            execute.assert_not_called()
            with patch.dict(
                run.__globals__, CHECKER_SHA256=hashlib.sha256(b"fixture").hexdigest()
            ):
                execute.return_value = json.dumps({"integrity": "fixture"})
                self.assertEqual(run("2.0.0"), {"integrity": "fixture"})
                self.assertEqual(execute.call_args.args[0][-2:], ["release", "2.0.0"])
                response.status = 302
                with self.assertRaises(ValueError):
                    run("2.0.0")
                execute.assert_called_once()
