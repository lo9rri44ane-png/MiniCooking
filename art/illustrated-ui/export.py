"""Export the approved hand-painted sheets as complete, proportionate runtime art."""
from pathlib import Path
from PIL import Image, ImageDraw, ImageOps

directory = Path(__file__).resolve().parent
source = directory / 'source'
runtime = directory.parents[1] / 'assets/resources/art/latest'
proof = directory / 'verification'
proof.mkdir(exist_ok=True)
exports = {}
LANCZOS = Image.Resampling.LANCZOS


def cut(file, box, name, limit, margins=3):
    piece = Image.open(source / (file + '.png')).convert('RGBA').crop(box)
    alpha = piece.getchannel('A')
    bounds = alpha.point(lambda value: 255 if value >= 24 else 0).getbbox()
    if bounds is None:
        raise ValueError(name + ' is empty')
    l, t, r, b = bounds
    piece = piece.crop((max(0, l-3), max(0, t-3), min(piece.width, r+3), min(piece.height, b+3)))
    piece.thumbnail(limit, LANCZOS)
    piece = ImageOps.expand(piece, margins)
    save(piece, name)


def save(im, name):
    path = runtime / (name + '.png')
    path.parent.mkdir(parents=True, exist_ok=True)
    im.save(path, optimize=True)
    exports[name] = im.copy()


def backdrop(file, name, size):
    im = Image.open(source / (file + '.png')).convert('RGB')
    # Preserve the complete landscape, including overscan for wider devices. Cocos crops to fill.
    im.thumbnail(size, LANCZOS)
    path = runtime / name
    path.parent.mkdir(parents=True, exist_ok=True)
    if path.suffix == '.jpg':
        im.save(path, quality=91, subsampling=0, optimize=True)
    else:
        im.save(path, optimize=True)


columns = [0, 768, 1536]
rows = [0, 395, 689, 1024]
for i, key in enumerate(('primary', 'secondary', 'compact', 'small', 'nav', 'muted')):
    x, y = i % 2, i // 2
    cut('controls', (columns[x], rows[y], columns[x+1], rows[y+1]),
        ('round-hud/' if key in ('primary', 'secondary') else 'illustrated/') + key, (480, 175))

symbols = ['select/select-back', 'round-hud/close', 'round-hud/pause', 'select/settings',
           'select/lock', 'select/check', 'select/perfect-trophy', 'select/page-next',
           'ui/shared/nut', 'ui/shared/reward-icon', 'illustrated/music', 'illustrated/sound']
cols = [0, 379, 723, 1061, 1448]
rows = [0, 385, 737, 1086]
for i, key in enumerate(symbols):
    x, y = i % 4, i // 4
    cut('symbols', (cols[x], rows[y], cols[x+1], rows[y+1]), key, (192, 192))
papers = [('round-hud/sheet', (0, 0, 685, 653)), ('ui/shared/header', (685, 0, 1448, 653)),
          ('select/key', (0, 653, 720, 1086)), ('select/key-current', (720, 653, 1448, 1086))]
for key, rect in papers:
    cut('paper', rect, key, (700, 700))
for key, t, b in [('music-row',0,446),('sound-row',446,775),('settings-on',775,1108),('settings-off',1108,1448)]:
    cut('settings',(0,t,1086,b),'select/'+key,(650,155))

for key, slot in [('garden',(0,0,487,525)),('fishing',(486,0,986,525)),('market',(990,0,1536,525)),
                  ('home',(0,526,488,1024)),('night',(488,526,1020,1024))]:
    path = 'home/outing/night-house' if key=='night' else 'home/town-'+key
    cut('landmarks',slot,path,(520,440))
for key in ['garden','fishing','market','night-counter']:
    backdrop(key,'home/outing/'+key+'.jpg',(1100,1800))
backdrop('map-terrain','home/town.jpg',(1100,1640))
backdrop('bubble-kitchen','bubble/background.png',(1100,1600))
backdrop('jigsaw-workshop','jigsaw/background.jpg',(1100,1800))
backdrop('menu-paper','select/menu-pattern.png',(760,760))

# Each menu card is one painted vignette. Titles remain live, editable text.
cards=Image.open(source/'menu-cards.png').convert('RGB')
for i,key in enumerate(['restaurant','packing','harvest','bubble','jigsaw']):
    top,bottom=[(4,315),(316,628),(629,941),(942,1253),(1254,1565)][i]
    im=cards.crop((0,top,cards.width,bottom));im.thumbnail((980,320),LANCZOS)
    save(im,'select/banner-'+key)
# The restaurant and harvest shelves have separate game-specific originals.
for key,top,bottom in [('packing',360,670),('bubble',976,1250),('jigsaw',1252,1536)]:
    cut('shelves',(0,top,1024,bottom),'select/shelf-'+key,(800,290))

for label, background in [('dark','#302b27'),('light','#fff2db'),('contrast','#6a83a1')]:
    icons = list(exports.items())
    sheet = Image.new('RGB',(700,((len(icons)+5)//6)*84),background)
    pen=ImageDraw.Draw(sheet)
    for i,(key,original) in enumerate(icons):
        im=original.copy();im.thumbnail((106,56),LANCZOS)
        x=(i%6)*116; y=(i//6)*84
        sheet.paste(im,(x+(116-im.width)//2,y+4),im if im.mode=='RGBA' else None)
        pen.text((x+2,y+61),key.split('/')[-1][:17],fill='#f9f2e8' if label!='light' else '#503c2a')
    sheet.save(proof/('cutouts-'+label+'.jpg'),quality=92)
