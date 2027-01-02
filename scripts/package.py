"""Assemble the Pages site or one component from explicit, reviewed files."""

import argparse
import hashlib
import json
import re
import shutil
import subprocess  # nosec B404 - Git is invoked with an argument list, never a shell
from pathlib import Path
from urllib.request import HTTPRedirectHandler, build_opener
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

ROOT = Path(__file__).resolve().parents[1]
STYLED = (
    "shape-field",
    "shape-canvas",
    "shape-bokeh",
    "canyon-flow",
    "gradient-ribbons",
)
RENDERERS = (*STYLED, "kaleidoscope")
COMPONENTS = (*RENDERERS, "viridian", "preview")
RUNTIME = {
    name: [f"{name}/index.html", f"{name}/{name}.js", f"{name}/{name}.css"]
    for name in STYLED
}
RUNTIME["kaleidoscope"] = ["kaleidoscope/index.html", "kaleidoscope/kaleidoscope.js"]
SHARED = ["background.js", "blur.css"]
GALLERY_FILES = [
    *SHARED,
    "index.html",
    "preview.js",
    "preview.css",
    "assets/favicon.png",
]
RUNTIME["preview"] = GALLERY_FILES + [
    path for files in RUNTIME.values() for path in files
]
for renderer in RENDERERS:
    RUNTIME[renderer].extend(SHARED)
# Standalone until the gallery adds its picker entry.
RUNTIME["viridian"] = [
    "viridian/index.html", "viridian/viridian.js", "viridian/viridian.css", *SHARED
]
NUMBER = r"(?:0|[1-9][0-9]*)"
VERSION = re.compile(rf"{NUMBER}\.{NUMBER}\.{NUMBER}")


def component_root(component):
    return Path() if component == "preview" else Path(component)


def read_notes(text, *, releasing=False):
    """Return the newest stable version and only its numbered release notes."""
    # A commented template must not qualify as release notes on manual dispatch.
    text = re.sub(r"<!--.*?-->", "", text, flags=re.DOTALL)
    sections = re.split(r"^## (.+)$", text, flags=re.MULTILINE)
    if len(sections) < 5 or sections[1] != "[Unreleased]":
        raise ValueError("Expected Unreleased followed by a numbered section")
    if releasing and sections[2].strip():
        raise ValueError(
            "Move pending changes from Unreleased into the release notes first"
        )
    latest = None
    previous = None
    for heading, body in zip(sections[3::2], sections[4::2], strict=True):
        match = re.fullmatch(r"\[([^\]]+)\](?: - \d{4}-\d\d-\d\d)?", heading)
        if not match or not VERSION.fullmatch(match[1]):
            raise ValueError(f"Invalid release heading {heading}")
        version = tuple(map(int, match[1].split(".")))
        if previous is not None and version >= previous:
            raise ValueError("Versions must decrease from newest to oldest")
        if not re.search(r"^- \S", body, re.MULTILINE):
            raise ValueError(f"Missing changes for {heading}")
        previous = version
        if latest is None:
            latest = (match[1], body.strip())
    return latest


def metadata(component, *, releasing=False):
    path = ROOT / component_root(component) / "CHANGELOG.md"
    return read_notes(path.read_text(encoding="utf-8"), releasing=releasing)


def files(component):
    paths = [*RUNTIME[component], "LICENSE"]
    if component == "preview":
        paths.extend(
            ["assets/icon.svg", "DEVELOPERS.md", "RELEASING.md", "SECURITY.md"]
        )
        paths.extend(f"assets/{name}.jpg" for name in RENDERERS)
    for unit in (*RENDERERS, "preview") if component == "preview" else (component,):
        for name in ("README.md", "CHANGELOG.md"):
            paths.append((component_root(unit) / name).as_posix())
    return paths


def check():
    notice = (ROOT / "LICENSE").read_text(encoding="utf-8").strip()
    for path in RUNTIME["preview"]:
        if (
            path.endswith(".js")
            and path != "preview.js"
            and notice not in (ROOT / path).read_text(encoding="utf-8")
        ):
            raise ValueError(f"Missing or stale MIT notice in {path}")
    for component in COMPONENTS:
        version, _ = metadata(component)
        for path in files(component):
            source = ROOT / path
            if (
                not source.is_file()
                or source.resolve() != source
                or not source.stat().st_size
            ):
                raise ValueError(f"Invalid or missing file {path}")
        print(f"{component}/v{version}")


def parse_tag(tag):
    component, _, version = tag.partition("/v")
    if component not in COMPONENTS or not VERSION.fullmatch(version):
        raise ValueError("Use a component/vMAJOR.MINOR.PATCH tag")
    return component, version


def git(*args, binary=False):
    """Read metadata as text or preserve exact Git blob bytes."""
    executable = shutil.which("git")
    if not executable:
        raise FileNotFoundError("Git is required to verify releases")
    data = (
        subprocess.check_output(  # nosec B603 - fixed Git commands and validated refs
            [executable, *args], cwd=ROOT, text=not binary
        )
    )
    return data if binary else data.strip()


def verify_tag(tag, *, allow_new=False):
    """Validate a release dispatch against the full checkout, including annotated tags."""
    name, version = parse_tag(tag)

    if (not allow_new or git("tag", "--list", tag)) and (
        git("rev-parse", "--verify", f"refs/tags/{tag}^{{commit}}")
        != git("rev-parse", "HEAD")
    ):
        raise ValueError(f"{tag} does not point to the tested commit")
    requested = tuple(map(int, version.split(".")))
    for existing in git("tag", "--list", f"{name}/v*").splitlines():
        other = existing.removeprefix(f"{name}/v")
        if VERSION.fullmatch(other) and tuple(map(int, other.split("."))) > requested:
            raise ValueError(f"{tag} precedes existing tag {existing}")


PAGES = "https://forbish.github.io/dynamic-backgrounds/"
CDN_PREFIX = "https://cdn.jsdelivr.net/gh/forbish/dynamic-backgrounds@"
MEDIA_TYPES = {
    ".html": ("text/html",),
    ".png": ("image/png",),
    ".css": ("text/css",),
    ".js": ("text/javascript", "application/javascript"),
}


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, *args, **kwargs):
        return None


cdn_opener = build_opener(NoRedirect)


def check_cdn(url, expected):
    """Check what browsers will receive, including MIME under nosniff."""
    if not url.startswith(CDN_PREFIX):
        raise ValueError("Unexpected CDN origin")
    if not url.endswith((".js", ".css")):
        raise ValueError("Expected a renderer script or stylesheet")
    allowed = MEDIA_TYPES[Path(url).suffix]
    with cdn_opener.open(url, timeout=10) as response:
        if response.status != 200 or response.headers.get_content_type() not in allowed:
            raise ValueError(f"Unexpected CDN response for {url}")
        if response.read(len(expected) + 1) != expected:
            raise ValueError(f"CDN bytes differ from the tagged asset: {url}")


def release_cdn(output, name, version):
    """Only advertise a CDN commit whose tagged files match the staged gallery."""
    tag = f"{name}/v{version}"
    commit = git("rev-parse", "--verify", f"refs/tags/{tag}^{{commit}}")
    if not re.fullmatch(r"[0-9a-f]{40}", commit):
        raise ValueError(f"Invalid commit for {tag}")
    base = f"{CDN_PREFIX}{commit}/"
    for path in RUNTIME[name]:
        if path.endswith((".js", ".css")):
            data = git("cat-file", "blob", f"{commit}:{path}", binary=True)
            if data != (output / path).read_bytes():
                raise ValueError(f"Tagged asset differs from {tag}: {path}")
            check_cdn(base + path, data)
    return base


def versioned(path, digest):
    return f"{path}?v={digest[:12]}"


def online_preset(output):
    """Only Pages uses the CDN. Source and gallery ZIPs remain self-contained."""
    url = "https://cdn.jsdelivr.net/gh/forbish/GlassKitPreset@v2.0.0/dist/glasskit-preset.css"
    integrity = (
        "sha384-/bjfObRDYEIxwA7tFV+e7+pP0sJmrkKaLrBJDJwKKvDDBDPIHFc/YNC2XwYnmk1H"
    )
    sheet = output / "preview.css"
    _, bundle = sheet.read_bytes().split(b"@layer glasskit-preset {\n")
    _, controls = bundle.split(b"}\n\n/* Dynamic Backgrounds gallery */")
    index = output / "index.html"
    html = index.read_text(encoding="utf8")
    marker = '<link rel="stylesheet" href="preview.css"'
    if html.count(marker) != 1:
        raise ValueError("Expected one gallery stylesheet")
    links = (
        f'<meta http-equiv="Content-Security-Policy" content="style-src-elem \'self\' {url}">\n'
        f'    <link rel="stylesheet" href="{url}" integrity="{integrity}" '
        'crossorigin="anonymous" referrerpolicy="no-referrer">\n'
    )
    index.write_text(html.replace(marker, links + marker), encoding="utf8")
    sheet.write_bytes(controls)


def site(output, published=None, required=()):
    output.mkdir(parents=True, exist_ok=False)
    for path in RUNTIME["preview"]:
        target = output / path
        target.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(ROOT / path, target)
    if published:
        online_preset(output)
    # Keep the controls and renderer schemas in sync across cached Pages deployments.
    for index in output.rglob("index.html"):
        html = index.read_text(encoding="utf8")
        component = "preview" if index.parent == output else index.parent.name
        paths = GALLERY_FILES if component == "preview" else RUNTIME[component]
        for path in paths:
            if path.endswith((".js", ".css")):
                digest = hashlib.sha256((output / path).read_bytes()).hexdigest()
                name = (
                    "../" + path
                    if component != "preview" and path in SHARED
                    else Path(path).name
                )
                html = html.replace(f'"{name}"', f'"{versioned(name, digest)}"')
        index.write_text(html, encoding="utf8")
    return pin_releases(output, published, required) if published else {}


def pin_releases(output, catalog, required):
    """Offer jsDelivr only for the gallery's current, published component versions."""
    tags = {
        row.partition("\t")[0]
        for row in catalog.read_text(encoding="utf-8").splitlines()
    }
    missing = set(required) - tags
    if missing:
        raise ValueError(f"Stable release catalog is missing: {sorted(missing)}")
    index = output / "index.html"
    html = index.read_text(encoding="utf-8")
    pins = {}
    for name in RENDERERS:
        version, _ = metadata(name)
        if f"{name}/v{version}" not in tags:
            continue
        base = release_cdn(output, name, version)
        pins[name] = base
        marker = f'<option value="{name}"'
        if html.count(marker) != 1:
            raise ValueError(f"Missing or ambiguous option for {name}")
        html = html.replace(
            marker, f'{marker} data-release="v{version}" data-cdn="{base}"'
        )
    index.write_text(html, encoding="utf-8")
    return pins


def delivery_checks(output, pins):
    """Fingerprint the staged bytes at the URLs used by the gallery and its exports."""
    checks = {}
    for path in RUNTIME["preview"]:
        data = (output / path).read_bytes()
        digest = hashlib.sha256(data).hexdigest()
        expected = (len(data), digest, MEDIA_TYPES[Path(path).suffix])
        if path == "index.html":
            checks[PAGES] = expected
        elif path.endswith("/index.html"):
            checks[PAGES + path + "?preview"] = expected
        else:
            checks[PAGES + path] = expected
        if path.endswith((".js", ".css")):
            checks[PAGES + versioned(path, digest)] = expected
            for name, base in pins.items():
                if path in RUNTIME[name]:
                    checks[base + path] = expected
    return checks


def release(tag, output, *, require_clean=True):
    component, version = parse_tag(tag)
    latest, notes = metadata(component, releasing=require_clean)
    if version != latest:
        raise ValueError(f"Expected {component}/v{latest} at this revision")
    output.mkdir(parents=True, exist_ok=False)
    archive = output / f"{component}-{version}.zip"
    with ZipFile(archive, "x", ZIP_DEFLATED) as bundle:
        for path in files(component):
            # Keep checkout timestamps and host-specific file modes out of checksums.
            entry = ZipInfo(path)
            entry.create_system = 3
            entry.external_attr = 0o100644 << 16
            bundle.writestr(
                entry, (ROOT / path).read_bytes(), compress_type=ZIP_DEFLATED
            )
    digest = hashlib.sha256(archive.read_bytes()).hexdigest()
    (output / "SHA256SUMS").write_text(f"{digest}  {archive.name}\n", encoding="utf-8")
    (output / "notes.md").write_text(notes + "\n", encoding="utf-8")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    actions = parser.add_subparsers(dest="action", required=True)
    actions.add_parser("check")
    pages = actions.add_parser("site")
    pages.add_argument("output", type=Path)
    pages.add_argument(
        "--checks", type=Path, help="Write expected public responses outside the site"
    )
    pages.add_argument(
        "--published",
        type=Path,
        metavar="CATALOG",
        help="Pin jsDelivr URLs using the stable release catalog",
    )
    pages.add_argument(
        "--required",
        type=json.loads,
        default=[],
        help="JSON list of releases just published by this workflow",
    )
    publish = actions.add_parser("release")
    publish.add_argument("tag")
    publish.add_argument(
        "--verify-tag",
        action="store_true",
        help="Require the latest component tag at HEAD",
    )
    publish.add_argument("output", type=Path)
    args = parser.parse_args()
    check()
    if args.action == "site":
        if args.required and not args.published:
            parser.error("--required needs --published")
        if args.checks and args.checks.resolve().is_relative_to(args.output.resolve()):
            parser.error("--checks must be outside the Pages site")
        pins = site(args.output, args.published, args.required)
        if args.checks:
            with args.checks.open("x", encoding="utf-8") as stream:
                json.dump(delivery_checks(args.output, pins), stream)
    elif args.action == "release":
        if args.verify_tag:
            verify_tag(args.tag)
        release(args.tag, args.output)
