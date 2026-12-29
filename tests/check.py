"""Exercise the release binary without showing a window or touching user files."""
import json
import os
from pathlib import Path
import subprocess
import struct
import tempfile
import xml.etree.ElementTree as xml

root = Path(__file__).resolve().parents[1]
exe = root / "bin/zruledit.exe"
(root / ".tmp").mkdir(exist_ok=True)
work = Path(tempfile.mkdtemp(dir=root / ".tmp", prefix="test_"))
env = dict(os.environ, USERPROFILE=str(work), APPDATA=str(work), ZRULEDIT_TEST_HOME=str(work))

# CREATE_NO_WINDOW would conceal a regression to the console subsystem.
image = exe.read_bytes()
pe = struct.unpack_from("<I", image, 0x3C)[0]
assert image[pe:pe + 4] == b"PE\0\0"
assert struct.unpack_from("<H", image, pe + 24 + 68)[0] == 2, "Expected IMAGE_SUBSYSTEM_WINDOWS"
print("Windows GUI subsystem verified")

def run(*args, code=0):
    result = subprocess.run([exe, *args], cwd=work, env=env, capture_output=True,
                            encoding="utf-8", timeout=15, creationflags=subprocess.CREATE_NO_WINDOW)
    assert result.returncode == code, (args, result.stdout, result.stderr)
    if args == ("--smoke",):
        assert result.stdout.strip() == "PASS"
        return
    value = json.loads(result.stdout)
    assert value["ok"] == (code == 0)
    return value.get("data")

ui = root / "ui"
allowed = {"window", "style", "script", "vlayout", "hlayout", "panel", "hsplitter", "static",
           "editbox", "pushbutton", "dropbox", "tilelayout", "vsplitter", "listbox", "groupbox", "segment", "imagebox", "statusbar", "font", "choiceitem", "filetile", "deskheading", "deskframe", "mdpreview"}
window = xml.parse(ui / "app.xml")
fonts = {item.get("id") for item in window.findall("font")}
assert len(fonts) == 5
for control in window.iter():
    if control.tag in ("static", "editbox", "pushbutton", "dropbox", "statusbar", "groupbox"):
        assert control.get("font") in fonts, control.attrib
    assert control.tag in allowed and not {"class", "style"}.intersection(control.attrib)
    if control.tag == "style":
        assert control.get("src") == "vendor/codemirror.css"
for folder in (ui, root / "bin/ui"):
    components = {"choiceitem", "filetile", "deskheading", "deskframe", "mdpreview"}
    assert {f.stem for f in (folder / "components").glob("*.zut")} == components
    assert {f.relative_to(folder).as_posix() for f in folder.rglob("*.css")} == {
        "vendor/codemirror.css", *("components/" + c + ".css" for c in components)
    }
    for c in components:
        component = folder / "components" / (c + ".zut")
        assert 'for="' + c + '" src="' + c + '.css"' in component.read_text(encoding="utf-8-sig")
def inventory(folder):
    return {f.relative_to(folder): f.read_bytes() for f in folder.rglob("*")
            if f.is_file() and f != folder / "app.html"}

assert inventory(ui) == inventory(root / "bin/ui"), "UI copy differs from source"
source = (ui / "app.js").read_text(encoding="utf-8-sig")
for token in (".css(", ".style.", ".addClass(", ".removeClass(", ".toggleClass(", '$("<', "$('<", ".html("):
    assert token not in source, token
print("Standard controls and application styling checks passed")
# Exercise a real redirected file as well as the pipe used by run().
payload = "\u89c4\u8303\u4e2d\u6587" * 9000
(work / "unicode.md").write_text(payload, encoding="utf-8")
with (work / "output.json").open("wb") as output:
    result = subprocess.run([exe, "doc", "read", "--file", "unicode.md"], cwd=work,
                            stdout=output, stderr=subprocess.PIPE, env=env, timeout=15)
assert result.returncode == 0 and not result.stderr
assert json.loads((work / "output.json").read_text(encoding="utf-8"))["data"]["text"] == payload
assert run("doc", "read", "--file", "unicode.md")["text"] == payload
print("UTF-8 file and pipe redirection passed")
run("--smoke")
for file in (work / ".codex/AGENTS.md", work / ".zruledit/templates/build.md"):
    assert "\u4e2d\u6587\u7f16\u8f91\u9a8c\u8bc1" in file.read_text(encoding="utf-8-sig")
print("Hidden editor, rich Markdown, virtual scrolling and Chinese file round trips passed")
path = work / "rules.md"
path.write_bytes(b"\xef\xbb\xbf# Team\r\n")
params = work / "values.json"
params.write_text(json.dumps({"target":"x86"}), encoding="utf-8")
assert "Target: x86" in run("template","render","project","--params","@values.json")["text"]
run("template","render","project","--params",'{"target":"arm"}',code=2)
cmd = ("template","apply","project","--file",path,"--params","@values.json","--as","parent","--plan-out")
before = path.read_bytes()
out = run(*cmd,"one.json")
assert not out["written"] and path.read_bytes() == before
assert run("commit","--plan","one.json")["written"]
assert not run("commit","--plan","one.json")["changed"]
assert path.read_bytes().startswith(before)
assert len(run("instance","list","--file",path)) == 2
run("instance","remove","--file",path,"--id","parent","--plan-out","two.json")
path.write_text("External edit", encoding="utf-8")
run("commit","--plan","two.json",code=4)
assert path.read_text() == "External edit"
path.write_text("<!-- template:end Missing -->")
run("doc","validate","--file",path,code=5)
path.write_text("~~~md\n<!-- template:end Example -->\n~~~")
assert run("doc","validate","--file",path)["valid"]
run("doc","read","--file","missing.md",code=3)
print("CLI rendering, validation, plan replay and conflict checks passed")


