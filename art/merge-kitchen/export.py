"""Export isolated drawings from the approved transparent sheets, preserving aspect."""
from pathlib import Path
from PIL import Image, ImageDraw
import numpy as np

root = Path(__file__).resolve().parent

def export(sheet, names, rows=2):
    im = Image.open(root / "source" / sheet).convert("RGBA")
    alpha = np.asarray(im.getchannel("A"))
    def divisions(profile, count):
        result = [0]
        for i in range(1, count):
            center = round(len(profile)*i/count)
            radius = round(len(profile)/count*.20)
            offsets = range(center-radius,center+radius+1)
            result.append(min(offsets,key=lambda x:(profile[x],abs(x-center))))
        return result+[len(profile)]
    cols = len(names)//rows
    xs = divisions((alpha>35).sum(axis=0),cols)
    ys = divisions((alpha>35).sum(axis=1),rows)
    for index,name in enumerate(names):
        if not name: continue
        y,x = divmod(index,cols)
        cell = im.crop((xs[x],ys[y],xs[x+1],ys[y+1]))
        bounds = cell.getchannel("A").point(lambda a:255 if a>18 else 0).getbbox()
        if not bounds: raise ValueError(name)
        cell = cell.crop(bounds)
        cell.thumbnail((246,246),Image.Resampling.LANCZOS)
        icon = Image.new("RGBA",(256,256))
        icon.alpha_composite(cell,((256-cell.width)//2,(256-cell.height)//2))
        icon.save(root / "exports" / (name+".png"),optimize=True)
if __name__ == "__main__":
    export("food.png",[f"{k}{i}" for k in ("bread","berry") for i in range(1,6)])
    if (root/"source"/"board.png").exists():
        export("board.png",["frame","crate","tile-a","tile-b","oven","basket","peanut",None])

    if (root/"source"/"guests.png").exists():
        export("guests.png",["rabbit","bear"],1)
