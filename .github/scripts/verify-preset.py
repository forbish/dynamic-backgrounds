"""Verify the Pages preset from the protected base without importing candidate code."""

import base64
import hashlib
import json
import re
from contextlib import closing
from http.client import HTTPSConnection
from pathlib import Path

REPO = "forbish/GlassKitPreset"
CSS = "glasskit-preset.css"
URL = re.compile(
    r'url = "https://cdn\.jsdelivr\.net/gh/forbish/GlassKitPreset@'
    r'(v[1-9][0-9]*(?:\.(?:0|[1-9][0-9]*)){2})/dist/glasskit-preset\.css"'
)
SRI = re.compile(r'integrity = (?:\(\s*)?"(sha384-[A-Za-z0-9+/]{64})"')
LEGACY_SRI = (
    'integrity = base64.b64encode(hashlib.sha384(preset).digest()).decode("ascii")'
)


def fetch(host, path, mime, limit):
    with closing(HTTPSConnection(host, timeout=15)) as client:
        client.request("GET", path, headers={"User-Agent": "dynamic-backgrounds"})
        with client.getresponse() as response:
            if response.status != 200 or response.headers.get_content_type() != mime:
                raise ValueError("Unexpected preset response")
            if (
                mime == "text/css"
                and response.getheader("Access-Control-Allow-Origin") != "*"
            ):
                raise ValueError("Missing anonymous cross-origin access")
            body = response.read(limit + 1)
            if not body or len(body) > limit:
                raise ValueError("Invalid response size")
            return body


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

    release = json.loads(
        fetch(
            "api.github.com",
            f"/repositories/1519059948/releases/tags/{tag}",
            "application/json",
            262144,
        )
    )
    if (
        release["url"]
        != f"https://api.github.com/repos/{REPO}/releases/{release['id']}"
        or release["tag_name"] != tag
        or release["immutable"] is not True
        or release["draft"] is not False
        or release["prerelease"] is not False
        or not release["published_at"]
    ):
        raise ValueError("Expected the immutable stable preset release")
    [asset] = [item for item in release["assets"] if item["name"] == CSS]
    if (
        asset["state"] != "uploaded"
        or asset["browser_download_url"]
        != f"https://github.com/{REPO}/releases/download/{tag}/{CSS}"
        or type(asset["size"]) is not int
        or not 0 < asset["size"] == len(css)
        or asset["digest"] != "sha256:" + digest
    ):
        raise ValueError("Standalone CSS metadata disagrees with offline CSS")
    if (
        fetch("cdn.jsdelivr.net", f"/gh/{REPO}@{tag}/dist/{CSS}", "text/css", len(css))
        != css
    ):
        raise ValueError("CDN and verified offline CSS disagree")


if __name__ == "__main__":
    verify(
        Path("scripts/package.py").read_text(encoding="utf8"),
        Path("preview.css").read_bytes(),
    )
