from pathlib import Path
from PIL import Image,ImageOps
root=Path(__file__).resolve().parent
sheet=Image.open(root/'source/furniture.png').convert('RGBA')
w,h=sheet.size
for i,name in enumerate(('calendar','mailbox')):
    icon=sheet.crop((w*i//2,0,w*(i+1)//2,h))
    icon=icon.crop(icon.getchannel('A').point(lambda x:255 if x>12 else 0).getbbox())
    icon.thumbnail((380,400),Image.Resampling.LANCZOS)
    ImageOps.expand(icon,border=4).save(root/'exports'/f'{name}.png',optimize=True)
portraits=Image.open(root/'source/neighbors.png').convert('RGBA')
w,h=portraits.size
for i,name in enumerate(('otter','fox','magpie')):
    icon=portraits.crop((w*i//3,0,w*(i+1)//3,h))
    icon=icon.crop(icon.getchannel('A').point(lambda x:255 if x>16 else 0).getbbox())
    icon.thumbnail((330,350),Image.Resampling.LANCZOS)
    ImageOps.expand(icon,border=4).save(root/'exports'/f'{name}.png',optimize=True)
for source,rows,names in [('controls',1,['pot','telephone','bag']),('meals',2,['energy']+['meal-'+str(i) for i in range(1,8)]),('keepsakes',4,['item-'+str(i) for i in range(16)])]:
    sheet=Image.open(root/'source'/f'{source}.png').convert('RGBA')
    w,h=sheet.size
    for i,name in enumerate(names):
        y,x=divmod(i,4)
        im=sheet.crop((x*w//4,y*h//rows,(x+1)*w//4,(y+1)*h//rows))
        im=im.crop(im.getchannel('A').point(lambda a:255 if a>24 else 0).getbbox())
        im.thumbnail((152,152),Image.Resampling.LANCZOS)
        ImageOps.expand(im,border=3).save(root/'exports'/f'{name}.png',optimize=True)
