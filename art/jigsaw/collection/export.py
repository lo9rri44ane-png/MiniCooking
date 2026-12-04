"""Export the six isolated subjects. Original alpha is preserved inside each silhouette."""
from pathlib import Path
from PIL import Image, ImageChops, ImageDraw, ImageFilter, ImageOps
import numpy as np

root = Path(__file__).resolve().parent
source = Image.open(root / 'source/animals.png').convert('RGBA')
out = root / 'exports'
subjects = [
    ('rabbit', 3, (410,170), '#C24C83'), ('fox', 3, (990,170), '#45A9A6'),
    ('bear', 2, (427,520), '#E1AB4E'), ('cat', 2, (1110,530), '#947ACC'),
    ('turtle', 4, (360,880), '#469EBC'), ('otter', 4, (1060,900), '#E39464'),
]
alpha = source.getchannel('A')
for key, cols, seed, colour in subjects:
    component = alpha.point(lambda a: 255 if a > 10 else 0)
    ImageDraw.floodfill(component, seed, 128)
    boundary = component.point(lambda a: 255 if a == 128 else 0).filter(ImageFilter.MaxFilter(7))
    isolated = source.copy()
    isolated.putalpha(ImageChops.multiply(boundary, alpha))
    bb = isolated.getbbox()
    assert bb and min(bb[:2]) >= 0
    subject = isolated.crop(bb)
    width, height = cols * 128, 256
    factor = min((width-12)/subject.width, (height-12)/subject.height)
    subject = subject.resize((round(subject.width*factor), round(subject.height*factor)), Image.Resampling.LANCZOS)
    guide = Image.new('RGBA',(width,height))
    guide.alpha_composite(subject,((width-subject.width)//2,(height-subject.height)//2))
    guide.save(out / (key+'-guide.png'))
    shadow = ImageOps.grayscale(guide).convert('RGBA')
    shadow.putalpha(guide.getchannel('A'))
    shadow.save(out / (key+'-shadow.png'))
    tile = Image.new('RGBA',guide.size,colour)
    tile.alpha_composite(guide)
    for i in range(cols*2):
        x, y = i%cols*128, i//cols*128
        coverage = np.asarray(guide.getchannel('A').crop((x,y,x+128,y+128)))
        assert (coverage>30).mean() > .014, (key,i,'empty quadrant')
        tile.crop((x,y,x+128,y+128)).convert('RGB').save(out / f'{key}-q{i}.png')
    print(key, bb, subject.size)
