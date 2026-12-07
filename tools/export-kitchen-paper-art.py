"""Slice the illustrated workstations without stretching source art or cutting food to fit."""
from hashlib import sha256
import json
from pathlib import Path
import shutil
import sys

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageOps

ROOT = Path(__file__).resolve().parents[1]
RUNTIME = ROOT / "assets/resources/art/latest"
COLORS = ("red", "yellow", "green", "blue")


def boundaries(profile, count):
    result = [0]
    for i in range(1, count):
        center = round(len(profile) * i / count)
        radius = round(len(profile) / count * 0.14)
        result.append(min(range(center-radius, center+radius+1),
                          key=lambda x: (profile[x], abs(x-center))))
    return [*result, len(profile)]


def separate(cell):
    alpha = np.asarray(cell.getchannel("A"))
    ys, xs = np.nonzero(alpha > 180)
    seed = ((xs-cell.width/2)**2 + (ys-cell.height/2)**2).argmin()
    mask = Image.fromarray(np.where(alpha > 70, 255, 0).astype("uint8")).copy()
    ImageDraw.floodfill(mask, (int(xs[seed]), int(ys[seed])), 128)
    keep = mask.point(lambda a: 255 if a == 128 else 0).filter(ImageFilter.MaxFilter(5))
    cell.putalpha(Image.fromarray(np.where((np.asarray(keep) > 0) & (alpha > 12), alpha, 0).astype("uint8")))
    bounds = cell.getchannel("A").getbbox()
    if not bounds:
        raise ValueError("No connected artwork found in the selected atlas cell")
    return cell.crop(bounds)


def fit(cell, size, elbow=False):
    w, h = size
    padding = max(2, round(min(size)*.018))
    scale = min((w-2*padding)/cell.width, (h-2*padding)/cell.height)
    if elbow:
        # Align the transparent inside corner to the grid before resizing the complete illustration.
        # The artwork can extend to either side of its mathematical midpoint.
        mask = np.asarray(cell.getchannel("A")) > 12
        cx = np.nonzero(mask[:round(cell.height*.34), :])[1].max()+1
        cy = np.nonzero(mask[:, round(cell.width*.65):])[0].min()
        scale = min(scale, (w/2-padding-3)/cx, (h/2-padding-3)/(cell.height-cy))
        x, y = round(w/2-3-cx*scale), round(h/2+3-cy*scale)
    else:
        x, y = round((w-cell.width*scale)/2), round((h-cell.height*scale)/2)
    drawing = cell.resize((round(cell.width*scale), round(cell.height*scale)), Image.Resampling.LANCZOS)
    result = Image.new("RGBA", size)
    result.alpha_composite(drawing, (x, y))
    if elbow:
        missing = result.getchannel("A").crop((w//2, 0, w, h//2))
        assert missing.getextrema()[1] <= 8, "The complete L artwork must fit three cells"
    return result


class Export:
    def __init__(self, game, folder):
        self.game = game
        self.art = ROOT / "art" / folder
        self.runtime = RUNTIME / game
        self.assets = []
        self.proofs = []

    def write(self, name, image, source, extension=".png"):
        target = self.runtime / (name+extension)
        if extension == ".jpg":
            image.save(target, quality=90, optimize=True, subsampling=0)
        else:
            image.save(target, optimize=True)
            self.proofs.append((name, image))
        if self.game == "merge":
            shutil.copyfile(target, self.art/"exports"/target.name)
        self.assets.append({
            "resource": "art/latest/"+self.game+"/"+name,
            "source": source.relative_to(ROOT).as_posix(),
            "size": list(image.size), "sha256": sha256(target.read_bytes()).hexdigest(),
        })

    def scene(self, name, path):
        source = self.art/"source"/path
        image = ImageOps.fit(Image.open(source).convert("RGB"), (720, 1280), Image.Resampling.LANCZOS)
        self.write(name, image, source, ".jpg")

    def atlas(self, path, rows, cols, specs):
        source = self.art/"source"/path
        sheet = Image.open(source).convert("RGBA")
        solid = np.asarray(sheet.getchannel("A")) > 100
        ys = boundaries(solid.sum(axis=1), rows)
        for row in range(rows):
            xs = boundaries(solid[ys[row]:ys[row+1]].sum(axis=0), cols)
            for col in range(cols):
                spec = specs[row*cols+col]
                if not spec:
                    continue
                name, w, h = spec
                cell = separate(sheet.crop((xs[col], ys[row], xs[col+1], ys[row+1])))
                picture = fit(cell, (w, h), name.startswith("tray-l-") or name == "food-waffle-l3")
                self.write(name, picture, source)

    def finish(self):
        directory = self.art/"verification"
        directory.mkdir(exist_ok=True)
        step, columns = 122, 7
        rows = (len(self.proofs)+columns-1)//columns
        sheet = Image.new("RGB", (step*columns, step*rows*3))
        backgrounds = ["#332D29", "#FFF5E3", "#3BB7AD"]
        for row, bg in enumerate(backgrounds):
            sheet.paste(bg, (0, row*rows*step, sheet.width, (row+1)*rows*step))
            for i, (_, im) in enumerate(self.proofs):
                tile = ImageOps.contain(im, (step-12, step-12), Image.Resampling.LANCZOS)
                x, y = (i%columns)*step+(step-tile.width)//2, (row*rows+i//columns)*step+(step-tile.height)//2
                sheet.paste(tile, (x, y), tile)
        sheet.save(directory/"home-paper-edges.png", optimize=True)
        light = sheet.crop((0, rows*step, sheet.width, 2*rows*step))
        light.save(directory/"icons.png" if self.game == "merge" else self.art/"contact-sheet.png", optimize=True)
        manifest = {"styleReference": "art/home-social/source/home-actions.png", "assets": self.assets}
        (self.art/"manifest.json").write_text(json.dumps(manifest, ensure_ascii=False, indent=2)+"\n", encoding="utf-8")
        print(f"{self.game}: {len(self.assets)} art resources, {len(self.proofs)} isolated shapes on three backgrounds")


def merge():
    job = Export("merge", "merge-kitchen")
    job.scene("worktop", "worktop.png")
    job.atlas("food.png", 2, 5, [(f"{kind}{i}", 256, 256) for kind in ("bread", "berry") for i in range(1, 6)])
    job.atlas("steam.png", 2, 4, [(name, 256, 256) for name in
                                 ["steamer1", "steamer2", "rice1", "rice2", "rice3", "rice4", "rice5", "lunch-parcel"]])
    job.atlas("board.png", 2, 4, [(name, 256, 256) if name else None for name in
                                  ["frame", None, None, None, "oven", "basket", "peanut", None]])
    job.atlas("locked-crate.png", 1, 1, [("crate", 256, 256)])
    job.atlas("tiles.png", 1, 2, [("tile-a", 192, 192), ("tile-b", 192, 192)])
    job.atlas("guests.png", 1, 2, [("rabbit", 256, 256), ("bear", 256, 256)])
    job.atlas("order-slip.png", 1, 1, [("order-slip", 392, 224)])
    job.atlas("guide.png", 1, 1, [("guide", 700, 154)])
    job.finish()


def packing():
    job = Export("demo2", "demo2")
    job.scene("window", "home-paper/window.png")
    foods = [("bread-i2h", 2, 1), ("berry-i2h", 2, 1), ("fish-i2h", 2, 1), ("omelette-i2v", 1, 2),
             ("sushi-i1", 1, 1), ("tart-i1", 1, 1), ("lasagna-o4", 2, 2), ("waffle-l3", 2, 2)]
    job.atlas("home-paper/foods.png", 2, 4, [("food-"+key, w*160, h*160) for key, w, h in foods])
    job.atlas("home-paper/fixtures.png", 2, 4, [
        ("board-floor-a", 160, 160), ("board-floor-b", 160, 160), ("order-bubble-single", 255, 148),
        ("order-bubble-double", 330, 160), ("grip", 72, 54), ("locked-parcel", 128, 128), None, None])
    job.atlas("home-paper/guide.png", 1, 1, [("guide", 700, 92)])
    for shape, w, h in [("square", 256, 256), ("bar", 320, 160), ("l", 320, 320)]:
        job.atlas("home-paper/tray-"+shape+".png", 1, 4, [("tray-"+shape+"-"+c, w, h) for c in COLORS])
    job.finish()


if __name__ == "__main__":
    selected = sys.argv[1:] or ["merge", "packing"]
    for game in selected:
        {"merge": merge, "packing": packing}[game]()
