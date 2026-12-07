"""Export the painted home originals without stretching their drawings."""
from pathlib import Path
from shutil import copyfile

from PIL import Image, ImageDraw, ImageFilter, ImageOps


ROOT = Path(__file__).resolve().parent
SOURCE = ROOT / 'source' / 'illustrated'
HOME = ROOT.parents[1] / 'assets/resources/art/latest/home'
PROOF = ROOT.parents[1] / 'docs/verification/first-week'
PROOF.mkdir(parents=True, exist_ok=True)
social, furniture = {}, {}


def source(name):
    return Image.open(SOURCE / (name + '.png')).convert('RGBA')


def cut(image, size):
    alpha = image.getchannel('A')
    left, top, right, bottom = alpha.point(lambda a: 255 if a > 8 else 0).getbbox()
    image = image.crop((max(0, left - 2), max(0, top - 2),
                        min(image.width, right + 2), min(image.height, bottom + 2)))
    image.thumbnail(size, Image.Resampling.LANCZOS)
    return ImageOps.expand(image, 3)


def save_social(name, image, size, indexed=False):
    icon = cut(image, size)
    output = HOME / 'social' / (name + '.png')
    encoded = icon.quantize(256, Image.Quantize.FASTOCTREE, dither=Image.Dither.NONE) if indexed else icon
    encoded.save(output, optimize=True)
    copyfile(output, ROOT / 'exports' / output.name)
    social[name] = encoded.convert('RGBA')


def rows_of_icons(sheet, rows, names, sizes):
    index = 0
    for top, bottom, bounds in rows:
        for left, right in zip(bounds, bounds[1:]):
            save_social(names[index], sheet.crop((left, top, right, bottom)), sizes[index])
            index += 1


def align_wall_edge(image, offset):
    # Shearing the painted wall plane preserves verticals. Its cabinet shelves
    # and hanging rail follow the same projection as the wall behind them.
    padding = 25
    a = image.getchannel('A').point(lambda v: 255 if v > 8 else 0).getbbox()
    image = image.crop((max(0, a[0]-3), max(0, a[1]-3), min(image.width, a[2]+3), min(image.height, a[3]+3)))
    return image.transform((image.width, image.height + padding*2), Image.Transform.AFFINE,
                           (1, 0, 0, -offset, 1, offset*image.width/2-padding),
                           Image.Resampling.BICUBIC)


controls = source('social-controls')
rows_of_icons(controls, [(0, 501, [0, 506, 1016, 1536]), (501, 1024, [0, 510, 1016, 1536])],
              ['calendar', 'mailbox', 'telephone', 'bag', 'pot', 'envelope'], [(256, 288)] * 6)
meals = source('social-meals')
rows_of_icons(meals, [(0, 441, [0, 396, 865, 1329, 1774]), (441, 887, [0, 416, 875, 1317, 1774])],
              ['energy'] + [f'meal-{i}' for i in range(1, 8)], [(224, 224)] * 8)

# Each pair of neighboring originals has its own clear gutter. In particular,
# the top of the lighthouse tag sits higher than the adjacent strip of tickets.
keepsakes = source('social-keepsakes')
x_bounds = [[0, 305, 618, 946, 1254], [0, 323, 609, 948, 1254],
            [0, 340, 602, 927, 1254], [0, 300, 630, 910, 1254]]
y_bounds = [[0, 334, 640, 935, 1254], [0, 324, 637, 955, 1254],
            [0, 328, 645, 912, 1254], [0, 334, 647, 910, 1254]]
for row, bounds in enumerate(x_bounds):
    for col in range(4):
        icon = keepsakes.crop((bounds[col], y_bounds[col][row], bounds[col + 1], y_bounds[col][row + 1]))
        save_social(f'item-{row * 4 + col}', icon, (220, 220))

portraits = source('social-portraits')
# A curved empty gap separates the otter's whiskers from the fox's sleeve.
seam = [(1277, 0), (1277, 288), (1274, 299), (1260, 320), (1250, 345),
        (1250, 435), (1287, 536), (1287, 724)]
left_mask = Image.new('L', portraits.size)
ImageDraw.Draw(left_mask).polygon([(0, 0), *seam, (0, 724)], fill=255)
for i, name in enumerate(['rabbit', 'bear', 'otter', 'fox', 'magpie']):
    bounds = [0, 447, 860, 1300, 1697, 2172]
    layer = portraits
    if name in ('otter', 'fox'):
        layer = Image.new('RGBA', portraits.size)
        layer.paste(portraits, mask=left_mask if name == 'otter' else ImageOps.invert(left_mask))
    left = 1230 if name == 'fox' else bounds[i]
    save_social(name, layer.crop((left, 0, bounds[i + 1], 724)), (478, 538))

save_social('paper', source('home-paper'), (292, 398))

memories = source('room-memories')
memory_names = [f'memory-{day}-{branch}' for day in range(1, 8) for branch in range(2)] + ['tea-tray', 'beacon']
for i, name in enumerate(memory_names):
    row, col = divmod(i, 4)
    frame = memories.crop((col*memories.width//4, row*memories.height//4,
                           (col+1)*memories.width//4, (row+1)*memories.height//4))
    save_social(name, frame, (280, 280), indexed=True)

# These positions are the raw rects consumed by HomeDecor. Furniture slots use
# the same pivots and box dimensions in both themes, including the dedicated rug.
rects = [(48, 72, 411, 352), (608, 72, 184, 340), (952, 32, 332, 403), (1420, 154, 300, 260),
         (35, 526, 420, 270), (600, 497, 200, 310), (985, 480, 244, 350)]
rugs = source('home-rugs')
for theme, index in [('cabin', 0), ('sea', 1)]:
    dest = HOME / 'decor'
    room = source(theme).convert('RGB')
    surround = source(theme + '-surround').convert('RGB').resize((1693, 2424), Image.Resampling.LANCZOS)
    # Retain every fixed anchor in the original 941 × 1672 play area. Crossfade
    # its outer paint into the outpainted margins so a taller phone sees more room.
    mask = Image.new('L', room.size)
    ImageDraw.Draw(mask).rectangle((28, 28, room.width-29, room.height-29), fill=255)
    mask = mask.filter(ImageFilter.GaussianBlur(10))
    surround.paste(room, (376, 376), mask)
    surround = surround.resize((1440, 2062), Image.Resampling.LANCZOS)
    # Keeping all RGB hues preserves the blue sky in the tiny window. A global
    # indexed palette otherwise allocates almost all its entries to the floor.
    channels = [min(255, ((v+2)//4)*4) for v in range(256)]
    surround.point(channels*3).save(dest / (theme + '.png'), optimize=True)
    furniture[theme + '-room'] = surround.convert('RGBA')
    atlas = Image.new('RGBA', (1774, 887))
    sheet = source(theme + '-items')
    boxes = [(0, 0, 533, 455), (533, 0, 870, 455), (870, 0, 1350, 455), (1350, 0, 1774, 455),
             (0, 455, 532, 887), (532, 455, 894, 887), (895, 455, 1360, 887)]
    for slot, (box, rect) in enumerate(zip(boxes, rects)):
        x, y, width, height = rect
        if slot == 4:
            rug = cut(rugs.crop((0, (0, 644)[index], 1254, (644, 1254)[index])), (790, 480))
            rug.save(dest / (theme + '-rug.png'), optimize=True)
            furniture[theme + '-rug'] = rug
            continue
        drawing = sheet.crop(box)
        if slot == 2:
            drawing = align_wall_edge(drawing, (.051, .059)[index])
        elif slot == 5:
            drawing = align_wall_edge(drawing, (-.049, -.090)[index])
        item = cut(drawing, (width - 6, height - 6))
        furniture[f'{theme}-{slot}'] = item
        if slot == 2:
            item.save(dest / (theme + '-shelf.png'), optimize=True)
        else:
            atlas.paste(item, (x + (width - item.width) // 2, y + (height - item.height) // 2))
    atlas.save(dest / (theme + '-items.png'), optimize=True)


def proof(items, cols, path):
    cell = 99
    sheet = Image.new('RGB', (cols * cell, ((len(items) + cols - 1) // cols) * cell * 3))
    for i, icon in enumerate(items):
        icon = icon.copy()
        icon.thumbnail((cell - 6, cell - 6), Image.Resampling.LANCZOS)
        for j, color in enumerate(['#382d27', '#fff0d6', '#29969b']):
            tile = Image.new('RGB', (cell, cell), color)
            tile.paste(icon, ((cell - icon.width) // 2, (cell - icon.height) // 2), icon)
            sheet.paste(tile, ((i % cols) * cell, (i // cols * 3 + j) * cell))
    sheet.save(PROOF / path, quality=90)


proof(list(social.values()), 9, 'social-sprites.jpg')
proof(list(furniture.values()), 8, 'furniture-sprites.jpg')
