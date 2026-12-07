from pathlib import Path
from PIL import Image, ImageDraw

root = Path(__file__).resolve().parents[2]
source = root / 'art/home-social/source/wearables/career-wearables.png'
target = root / 'assets/resources/art/latest/home/wear'
target.mkdir(parents=True, exist_ok=True)
atlas = Image.open(source).convert('RGBA')
items = [('berry-cap', 'hat'), ('wheat-hat', 'hat'), ('night-apron', 'clothes'),
         ('river-net', 'held'), ('market-stamp', 'held')]
sheet = Image.new('RGB', (780, 500), '#ede2c5')
draw = ImageDraw.Draw(sheet)
for row, (item, slot) in enumerate(items):
    for col, side in enumerate(('front', 'back')):
        part = atlas.crop((col*atlas.width//2, row*atlas.height//5,
                           (col+1)*atlas.width//2, (row+1)*atlas.height//5))
        alpha = part.getchannel('A')
        x, y, r, b = alpha.point(lambda a: 255 if a > 92 else 0).getbbox()
        part.putalpha(alpha.point(lambda a: 0 if a < 12 else min(255, round(a*255/253))))
        part = part.crop((max(0, x-2), max(0, y-2), min(part.width, r+2), min(part.height, b+2)))
        original = Image.open(root / ('assets/HamsterWardrobe/'+side+'-'+slot+'.png'))
        w, h = original.width*2, original.height*2
        part.thumbnail((w, h), Image.Resampling.LANCZOS)
        x = (w-part.width)//2
        if slot == 'held':
            x = 0 if side == 'front' else w-part.width
        aligned = Image.new('RGBA', (w, h));aligned.alpha_composite(part, (x, h-part.height))
        aligned.save(target / (item+'-'+side+'.png'), optimize=True)
        small = aligned.copy();small.thumbnail((85, 81), Image.Resampling.LANCZOS)
        for i, color in enumerate(('#35261f', '#faf0d8', '#008699')):
            cx = col*390+i*130
            draw.rectangle((cx,row*100,cx+129,row*100+98),fill=color)
            sheet.paste(small, (cx+(130-small.width)//2,row*100+(100-small.height)//2),small)
sheet.save(root/'art/home-social/exports/wearable-contours.jpg',quality=92)
