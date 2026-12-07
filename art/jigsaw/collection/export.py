"""Cut the eight painted souvenirs and reconstruct every puzzle from its actual game faces."""
import json
import re
from pathlib import Path

from PIL import Image, ImageChops, ImageColor, ImageDraw, ImageFont, ImageOps

root = Path(__file__).resolve().parent
project = root.parents[2]
runtime = project / 'assets/resources/art/latest/jigsaw'
proof = project / 'docs/verification/jigsaw/illustrated'
proof.mkdir(parents=True, exist_ok=True)
game = (project / 'assets/scripts/features/jigsaw/JigsawPage.ts').read_text(encoding='utf-8')
palette = dict(re.findall(r"(\w+):'(#[A-F0-9]{6})'", game.split('const tileColour:', 1)[1].split('};', 1)[0]))
subjects = [('hamster', '草莓仓鼠', 2), ('parrot', '鹦鹉', 2), ('bear', '小熊', 2), ('cat', '小猫', 2),
            ('rabbit', '兔子', 3), ('fox', '狐狸', 3), ('turtle', '小龟', 4), ('otter', '水獭', 4)]
fonts = Path('C:/Windows/Fonts/msyh.ttc')
font = ImageFont.truetype(str(fonts), 20) if fonts.exists() else ImageFont.load_default()
slice_size = 160
paper = '#FAEBD0'
ink = '#543C2D'
bg_colours = ['#F7ECD8', '#493D38', '#A4BFB4']
comparison = Image.new('RGB', (4 * 306, 2 * 224), paper)
pieces_sheet = Image.new('RGB', comparison.size, paper)
edges = Image.new('RGB', (8 * 147, 3 * 145), paper)
records = {}


def save(name, image):
    image.save(runtime / f'{name}.png', optimize=True)


def centered(panel, image, box):
    face = image.copy()
    face.thumbnail((box[2], box[3]), Image.Resampling.LANCZOS)
    pos = (box[0] + (box[2]-face.width)//2, box[1] + (box[3]-face.height)//2)
    panel.paste(face, pos, face.getchannel('A') if face.mode == 'RGBA' else None)


assert len(palette) == len(subjects)
sheets = [Image.open(root / 'source' / f'souvenirs-{shape}.png').convert('RGBA') for shape in ['round','wide']]
for index, (key, title, cols) in enumerate(subjects):
    sheet = sheets[index//4]
    row, col = divmod(index%4, 2)
    bounds = (col*sheet.width//2, row*sheet.height//2, (col+1)*sheet.width//2, (row+1)*sheet.height//2)
    subject = sheet.crop(bounds)
    alpha = subject.getchannel('A').point(lambda a: 0 if a < 7 else 255 if a > 249 else a)
    subject.putalpha(alpha)
    subject = subject.crop(alpha.getbbox())
    size = (cols*slice_size, 2*slice_size)
    subject.thumbnail((size[0]-10, size[1]-10), Image.Resampling.LANCZOS)
    guide = Image.new('RGBA', size)
    guide.alpha_composite(subject, ((size[0]-subject.width)//2, (size[1]-subject.height)//2))
    save(key+'-guide', guide)
    grey = ImageOps.grayscale(guide).convert('RGBA')
    grey.putalpha(guide.getchannel('A'))
    save(key+'-shadow', grey)
    assembled = Image.new('RGBA', size, palette[key])
    assembled.alpha_composite(guide)
    assembled = assembled.convert('RGB')
    recovered = Image.new('RGB', size)
    coverage = []
    for part in range(cols*2):
        x, y = part%cols*slice_size, part//cols*slice_size
        box = (x,y,x+slice_size,y+slice_size)
        hist = guide.getchannel('A').crop(box).histogram()
        coverage.append(round(sum(hist[64:]) / (slice_size**2), 4))
        assert coverage[-1] > .025, (key,part,'empty puzzle piece',coverage[-1])
        name = f'{key}-q{part}'
        save(name, assembled.crop(box))
        recovered.paste(Image.open(runtime / (name+'.png')).convert('RGB'), (x,y))
    assert ImageChops.difference(assembled, recovered).getbbox() is None
    assert recovered.getpixel((0,0)) == ImageColor.getrgb(palette[key])
    records[key] = {'parts': cols*2, 'size': size, 'pigment': palette[key],
                    'sourceCrop': bounds, 'figurePixelsInEachPart': coverage, 'roundTripMaxError': 0}
    px, py = (index%4)*306, (index//4)*224
    centered(comparison,guide,(px+5,py+8,296,174))
    # The white seams here show the crop boundaries on the proof; the game faces themselves have no seams.
    outlined = recovered.copy()
    lines = ImageDraw.Draw(outlined)
    for x in range(slice_size,size[0],slice_size):
        lines.line((x,0,x,size[1]), fill=paper, width=4)
    lines.line((0,slice_size,size[0],slice_size), fill=paper, width=4)
    centered(pieces_sheet,outlined,(px+8,py+7,290,175))
    for poster in [comparison,pieces_sheet]:
        ImageDraw.Draw(poster).text((px+13,py+184), f'{title} · {cols} × 2', font=font, fill=ink)
    for i, bg in enumerate(bg_colours):
        swatch = Image.new('RGB',(147,145),bg)
        centered(swatch,guide,(4,4,139,137))
        edges.paste(swatch,(index*147,i*145))

comparison.save(proof/'subjects.jpg', quality=94)
pieces_sheet.save(proof/'pieces.jpg', quality=94)
edges.save(proof/'subject-edges.jpg', quality=93)
(proof/'pieces.json').write_text(json.dumps(records,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
print('8 original subjects, 44 faces, exact RGB reconstruction; minimum occupied fragment', min(min(v['figurePixelsInEachPart']) for v in records.values()))
