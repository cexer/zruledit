"""Generate the resource icon and matching small navigation glyphs."""
import base64
import json
from pathlib import Path
from PIL import Image, ImageDraw

folder = Path(__file__).resolve().parents[1] / "ui" / "icons"
folder.mkdir(exist_ok=True)
blue, ink, aqua = "#215BC5", "#123672", "#46DAC5"
app = Image.new("RGBA", (256, 256))
draw = ImageDraw.Draw(app)
draw.rounded_rectangle((4, 4, 252, 252), 56, blue)
draw.rounded_rectangle((58, 38, 192, 216), 18, "white")
draw.line((82, 84, 160, 84, 82, 161, 160, 161), ink, 19, joint="curve")
draw.polygon([(116, 214), (126, 181), (215, 92), (240, 117), (151, 206)], ink)
draw.polygon([(126, 181), (215, 92), (240, 117), (151, 206)], aqua)
draw.line((198, 109, 223, 134), ink, 8)
app.save(folder / "app.ico", sizes=[(n,n) for n in (16,20,24,32,48,64,128,256)])
app.resize((32,32), Image.Resampling.LANCZOS).save(folder / "app.png")

icons = {}
for name in ("rules","templates","settings","general","models","assistants"):
    img = Image.new("RGBA",(96,96))
    d = ImageDraw.Draw(img)
    color = {"rules":"#14786F","templates":"#7345B5","assistants":"#7345B5"}.get(name,blue)
    side = name in ("general","models","assistants")
    if not side:
        d.rounded_rectangle((3,3,93,93),22,color,outline="#B9DAFF",width=3)
    def line(*points):
        d.line(points, "white", 7, joint="curve")
    if name == "rules":
        for y in (28,48,68):
            line(20,y,27,y)
            line(36,y,74,y)
    elif name == "templates":
        for x in (21,52):
            for y in (21,52):
                d.rounded_rectangle((x,y,x+22,y+22),4,"white")
    elif name == "settings":
        for y,x in ((28,37),(48,60),(68,34)):
            line(19,y,77,y)
            d.ellipse((x-8,y-8,x+8,y+8),"white")
    elif name == "general":
        d.rounded_rectangle((18,23,78,64),5,outline="white",width=7)
        line(47,64,47,75)
        line(33,75,63,75)
    elif name == "models":
        line(18,34,48,17,78,34,48,51,18,34,18,64,48,80,78,64,78,34)
        line(48,51,48,80)
    else:
        d.polygon([(40,16),(48,41),(73,49),(48,57),(40,82),(32,57),(10,49),(32,41)],"white")
        line(69,16,69,36)
        line(59,26,79,26)
    if side:
        alpha = img.getchannel("A")
        img = Image.new("RGBA",img.size,"black")
        img.putalpha(alpha)
        img = img.crop((6,6,90,90))
    icon = img.resize((14,14),Image.Resampling.LANCZOS)
    icon.save(folder / (name+".png"))
    icons[name] = "data:image/png;base64," + base64.b64encode((folder / (name+".png")).read_bytes()).decode()


def store_icon(name, image):
    path = folder / (name + ".png")
    image.save(path)
    icons[name] = "data:image/png;base64," + base64.b64encode(path.read_bytes()).decode()

# Pixel-aligned dog-eared documents and small type emblems for the file view.
for kind, color, shade in [("rule","#154599","#729dd6"),("template","#70368c","#ac87ce"),("recent","#00776b","#72c5ad")]:
    image = Image.new("RGBA",(36,40))
    d = ImageDraw.Draw(image)
    d.polygon([(6,4),(24,4),(32,12),(32,38),(6,38)],"#939ba5")
    d.polygon([(4,2),(22,2),(30,10),(30,36),(4,36)],"#ffffff","#26374d")
    d.line((5,35,29,35,29,11),"#b3c2d5")
    d.polygon([(22,2),(22,10),(30,10)],"#ccdcf0","#26374d")
    for y in (13,17,21,25,29):
        d.line((9,y,25,y),shade)
    d.rectangle((1,5,18,15),color)
    if kind == "template":
        for x in (5,11):
            for y in (7,11):
                d.rectangle((x,y,x+3,y+2),"white")
    else:
        d.line((5,10,8,13,14,7),"white",2)
    d.polygon([(15,36),(17,30),(30,17),(35,22),(22,35)],"#ffc143","#66422a")
    d.line((19,30,30,19),"#fff588")
    d.line((28,20,32,24),"#714731",2)
    d.line((16,34,18,36),"#212932",2)
    store_icon("file_"+kind,image)

for name in ("general","models","assistants"):
    glyph = Image.open(folder / (name + ".png"))
    inverse = Image.new("RGBA",glyph.size,"white")
    inverse.putalpha(glyph.getchannel("A"))
    store_icon(name + "_selected",inverse)

(folder.parent / "icon_data.js").write_text("var iconData = " + json.dumps(icons, indent=4) + ";\n",encoding="ascii")
