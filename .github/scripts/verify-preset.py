"""Verify the Pages preset from the protected base without importing candidate code."""

import base64
import hashlib
import json
import re
import subprocess  # nosec B404 - fixed argument list and verified checker
from contextlib import closing
from http.client import HTTPSConnection
from pathlib import Path
from tempfile import TemporaryDirectory

REPO = "forbish/GlassKitPreset"
CHECKER_REV = "ddb270154090307c311cbe7787434574f010fc00"
CHECKER_SHA256 = "3965b93e660274a804e393062ea162b8433118e3fdd91c615ba10554caf0400c"
URL = re.compile(
    r'url = "https://cdn\.jsdelivr\.net/gh/forbish/GlassKitPreset@'
    r'(v[1-9][0-9]*(?:\.(?:0|[1-9][0-9]*)){2})/dist/glasskit-preset\.css"'
)
SRI = re.compile(r'integrity = (?:\(\s*)?"(sha384-[A-Za-z0-9+/]{64})"')
LEGACY_SRI = (
    'integrity = base64.b64encode(hashlib.sha384(preset).digest()).decode("ascii")'
)


def release_link(version):
    """Run only the reviewed supplier CLI, outside the candidate checkout."""
    path = f"/{REPO}/{CHECKER_REV}/scripts/update-subscriber.mjs"
    with closing(HTTPSConnection("raw.githubusercontent.com", timeout=15)) as client:
        client.request("GET", path)
        with client.getresponse() as response:
            if response.status != 200:
                raise ValueError("Cannot fetch the pinned preset verifier")
            script = response.read(65536)
    if hashlib.sha256(script).hexdigest() != CHECKER_SHA256:
        raise ValueError("Unexpected preset verifier digest")
    with TemporaryDirectory() as root:
        checker = Path(root, "update-subscriber.mjs")
        checker.write_bytes(script)
        return json.loads(
            subprocess.check_output(  # nosec B603 B607 - pinned CLI and parsed version
                ["node", str(checker), "release", version], cwd=root, timeout=90
            )
        )


def verify(source, sheet):
    [tag] = URL.findall(source)
    _, bundle = sheet.split(b"@layer glasskit-preset {\n")
    css, _ = bundle.split(b"}\n\n/* Dynamic Backgrounds gallery */")
    digest = hashlib.sha256(css).hexdigest()
    # Only the original v1.0.1 packager computes integrity from the bundled CSS.
    if tag == "v1.0.1" and LEGACY_SRI in source and source.count("integrity =") == 1:
        if 'integrity="sha384-{integrity}"' not in source:
            raise ValueError("Missing generated integrity")
    else:
        [integrity] = SRI.findall(source)
        if (
            integrity
            != "sha384-" + base64.b64encode(hashlib.sha384(css).digest()).decode()
        ):
            raise ValueError("Offline CSS and Pages integrity disagree")
    if tag.startswith("v1."):
        # Historical CSS verified from the licensed 1.0.1 archive before adoption.
        if (
            tag != "v1.0.1"
            or digest
            != "9e84d98fb1af2240b7e5435e9f395f64ab5a7e990b42fdca5529138d7e099546"
        ):
            raise ValueError("Unreviewed historical preset")
        return

    expected = {
        "href": f"https://cdn.jsdelivr.net/gh/{REPO}@{tag}/dist/glasskit-preset.css",
        "integrity": integrity,
    }
    if release_link(tag[1:]) != expected:
        raise ValueError("Pages pin differs from the verified supplier release")


if __name__ == "__main__":
    verify(
        Path("scripts/package.py").read_text(encoding="utf8"),
        Path("preview.css").read_bytes(),
    )
