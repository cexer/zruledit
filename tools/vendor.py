"""Refresh pinned frontend assets from npm. No lifecycle scripts are run."""
import base64
import hashlib
import io
import json
from pathlib import Path
import subprocess
import tarfile
import urllib.request

project = Path(__file__).resolve().parents[1]
output = project / "ui" / "vendor"
work = project / ".tmp" / "vendor"
work.mkdir(parents=True, exist_ok=True)
output.mkdir(parents=True, exist_ok=True)


def unpack(package, version, paths, destination=output):
    base = "https://registry.npmjs.org/" + package
    with urllib.request.urlopen(base + "/" + version, timeout=30) as response:
        dist = json.load(response)["dist"]
    if not dist["tarball"].startswith(base + "/-/"):
        raise ValueError("Unexpected registry")
    with urllib.request.urlopen(dist["tarball"], timeout=40) as response:
        data = response.read()
    digest = "sha512-" + base64.b64encode(hashlib.sha512(data).digest()).decode()
    if digest != dist["integrity"]:
        raise ValueError("Archive checksum mismatch")
    print(package, version, digest, flush=True)
    with tarfile.open(fileobj=io.BytesIO(data)) as archive:
        for path, name in paths.items():
            content = archive.extractfile("package/" + path).read()
            if name == "codemirror.css":
                content = content.replace(b"font-family: monospace;", b"font: inherit; line-height: 1.5;")
            (destination / name).write_bytes(content)


unpack("codemirror", "5.65.21", {
    "lib/codemirror.js": "codemirror.js", "lib/codemirror.css": "codemirror.css",
    "mode/xml/xml.js": "xml.js", "mode/markdown/markdown.js": "markdown.js",
    "LICENSE": "codemirror_license.txt",
})
unpack("es6-shim", "0.35.8", {
    "es6-shim.min.js": "es6_shim.min.js", "LICENSE": "es6_shim_license.txt",
})
unpack("virtual-scroller", "1.16.5", {
    "bundle/virtual-scroller-dom.js": "virtual_scroller.min.js", "LICENSE": "virtual_scroller_license.txt",
})
unpack("markdown-it", "14.4.1", {
    "dist/markdown-it.min.js": "upstream.js", "LICENSE": "markdown_it_license.txt",
}, work)
unpack("@babel/standalone", "7.28.5", {"babel.min.js": "babel.cjs"}, work)
subprocess.run(["node", project / "tools" / "build_markdown.cjs"], cwd=work, check=True)
for name in ("markdown_it.min.js", "markdown_it_license.txt"):
    (output / name).write_bytes((work / name).read_bytes())
