"""Extract only reviewed runtime files from integrity-checked npm packages."""
import base64
import hashlib
import io
import json
import pathlib
import tarfile
import urllib.request

root = pathlib.Path(__file__).resolve().parents[1] / "ui" / "vendor"
root.mkdir(exist_ok=True)
for package, version, paths in [
    ("codemirror", "5.65.21", ["lib/codemirror.js", "lib/codemirror.css",
                              "mode/xml/xml.js", "mode/markdown/markdown.js", "LICENSE"]),
    ("marked", "4.3.0", ["marked.min.js", "LICENSE.md"])
]:
    base = "https://registry.npmjs.org/" + package
    dist = json.load(urllib.request.urlopen(base + "/" + version, timeout=15))["dist"]
    if not dist["tarball"].startswith(base + "/-/"):
        raise ValueError("Unexpected registry")
    data = urllib.request.urlopen(dist["tarball"], timeout=20).read()
    digest = "sha512-" + base64.b64encode(hashlib.sha512(data).digest()).decode()
    if digest != dist["integrity"]:
        raise ValueError("Archive checksum mismatch")
    print(package, version, digest)
    with tarfile.open(fileobj=io.BytesIO(data)) as archive:
        for path in paths:
            name = package + "_license.txt" if path.startswith("LICENSE") else path.split("/")[-1]
            content = archive.extractfile("package/" + path).read()
            if name == "codemirror.css":
                # Inherit the ZionJS source font instead of relying on WKE monospace fallback.
                content = content.replace(b'font-family: monospace;',
                                          b'font: inherit; line-height: 1.5;')
            (root / name).write_bytes(content)
