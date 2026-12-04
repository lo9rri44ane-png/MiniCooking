from pathlib import Path
from PIL import Image, ImageChops, ImageDraw
import numpy as np
root=Path(__file__).resolve().parent
image=Image.open(root/'source/mechanisms.png').convert('RGBA')
assert image.size==(1536,1024)
def save(key,im,width):
    bounds=im.getchannel('A').point(lambda a:255 if a>10 else 0).getbbox()
    x,y,r,b=bounds
    im=im.crop((max(0,x-3),max(0,y-3),min(im.width,r+3),min(im.height,b+3)))
    h=round(im.height*width/im.width)
    im.resize((width,h),Image.Resampling.LANCZOS).save(root/'exports'/f'{key}.png')
for key,box,width in [
    ('rail-cookie',(0,0,760,355),284),('rail-locked',(0,355,760,697),284),
    ('rail-arrow',(0,700,760,1024),284),('rail-star',(768,700,1536,1024),72)]:
    save(key,image.crop(box),width)
for name,seed in zip('abc',[(920,205),(1130,220),(1370,220)]):
    mask=image.getchannel('A').point(lambda a:255 if a>8 else 0)
    ImageDraw.floodfill(mask,seed,128)
    mask=mask.point(lambda a:255 if a==128 else 0)
    shard=image.copy();shard.putalpha(ImageChops.multiply(mask,image.getchannel('A')))
    save('crumb-'+name,shard,75)
gate=image.crop((770,355,1536,697))
r,g,b,_=np.asarray(gate).astype('int16').transpose(2,0,1)
gold=Image.fromarray(np.uint8((r>b+10)&(g>b))*255)
lock=gate.copy();lock.putalpha(ImageChops.multiply(gate.getchannel('A'),gold))
save('rail-open-lock',lock,104)
wood=gate.copy();wood.putalpha(ImageChops.subtract(gate.getchannel('A'),gold))
for name,x0,x1 in [('left',0,375),('right',375,766)]:
    save('rail-open-'+name,wood.crop((x0,0,x1,342)),115)
