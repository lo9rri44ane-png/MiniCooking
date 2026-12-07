"""Export illustrated rails, lock and crumbs at their original aspect ratios."""
from pathlib import Path
from PIL import Image, ImageDraw, ImageOps

root = Path(__file__).resolve().parent
project = root.parents[2]
runtime = project / 'assets/resources/art/latest/jigsaw'
proof = project / 'docs/verification/jigsaw/illustrated'
proof.mkdir(parents=True, exist_ok=True)
sheet = Image.open(root / 'source/repair-gates.png').convert('RGBA')
frames = {}


def cell(column, row):
    area = (column*sheet.width//4, row*sheet.height//2, (column+1)*sheet.width//4, (row+1)*sheet.height//2)
    part = sheet.crop(area)
    alpha = part.getchannel('A').point(lambda a: 0 if a < 7 else 255 if a > 249 else a)
    part.putalpha(alpha)
    return part.crop(alpha.getbbox())


def save(name, frame, width):
    frame.thumbnail((width, round(width*frame.height/frame.width)), Image.Resampling.LANCZOS)
    frame.save(runtime / (name+'.png'), optimize=True)
    frames[name] = frame


for i, name in enumerate(['rail-cookie','rail-arrow','rail-locked','rail-open-lock']):
    save(name, cell(i,0), 108 if i == 3 else 256)
half = cell(0,1)
save('rail-open-left', ImageOps.mirror(half), 126)
save('rail-open-right', half, 126)
save('crumb-a', cell(1,1), 75)
crumb = cell(2,1)
save('crumb-b', crumb.copy(), 68)
save('crumb-c', ImageOps.mirror(crumb).rotate(30,Image.Resampling.BICUBIC,expand=True), 62)
save('rail-star', cell(3,1), 72)

poster = Image.new('RGB', (5*218, 3*110))
for y, background in enumerate(['#FFF1D8','#493D38','#9CBBB3']):
    for i, (key, frame) in enumerate(frames.items()):
        # Pair the two matching gate halves and the smaller crumbs in each strip.
        slot = i if i<4 else 4 if i<6 else i-6
        if i < 6:
            x=(slot*218)+(4 if i==4 else 112 if i==5 else 0)
            box_width=105 if i in (4,5) else 212
            max_height=65
            if i!=5:
                ImageDraw.Draw(poster).rectangle((slot*218,y*110,(slot+1)*218-1,(y+1)*110-1),fill=background)
            frame=frame.copy()
            frame.thumbnail((box_width,max_height),Image.Resampling.LANCZOS)
            poster.paste(frame,(x+(box_width-frame.width)//2,y*110+(68-frame.height)//2),frame)
        else:
            frame=frame.copy()
            frame.thumbnail((38,36),Image.Resampling.LANCZOS)
            poster.paste(frame,(slot*218+(218-frame.width)//2,y*110+71),frame)
poster.save(proof/'mechanisms.jpg', quality=93)
print('10 illustrated workshop parts exported')
