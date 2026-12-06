from pathlib import Path
from PIL import Image,ImageOps
root=Path(__file__).resolve().parents[2]
src=root/'art/home-social/source'
out=root/'assets/resources/art/latest/home/outing'
out.mkdir(exist_ok=True)
im=Image.open(src/'activities.png')
for i,key in enumerate(('garden','fishing','market')):
    piece=im.crop((round(i*im.width/3)+3,0,round((i+1)*im.width/3)-3,im.height))
    ImageOps.fit(piece,(540,960),method=Image.Resampling.LANCZOS).save(out/(key+'.jpg'),quality=91,optimize=True)
im=Image.open(src/'fishing-kit.png')
for i,key in enumerate(('carp','koi','float','seedling')):
    icon=im.crop((round(i*im.width/4),0,round((i+1)*im.width/4),im.height))
    box=icon.getchannel('A').point(lambda a:255 if a>32 else 0).getbbox()
    icon=icon.crop(box)
    icon.thumbnail((230,230),Image.Resampling.LANCZOS)
    ImageOps.expand(icon,border=4).save(out/(key+'.png'),optimize=True)
