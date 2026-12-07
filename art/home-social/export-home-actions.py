from pathlib import Path
from PIL import Image,ImageOps,ImageDraw
root=Path(__file__).resolve().parents[2]
src=root/'art/home-social/source'
target=root/'assets/resources/art/latest/home'
dest=target/'actions'
dest.mkdir(exist_ok=True)
sheet=Image.open(src/'home-actions.png').convert('RGBA')
bounds=[0,373,726,1076,1487,1795,2172]
names=['wardrobe','outing','stove','album','decorate','games']
proof=Image.new('RGB',(6*140,3*138))
def export(icon,path,size):
    a=icon.getchannel('A')
    box=a.point(lambda x:255 if x>28 else 0).getbbox()
    l,t,r,b=box
    icon=icon.crop((max(0,l-4),max(0,t-4),min(icon.width,r+4),min(icon.height,b+4)))
    icon.thumbnail(size,Image.Resampling.LANCZOS)
    icon=ImageOps.expand(icon,4)
    icon.save(path,optimize=True)
    return icon
for i,key in enumerate(names):
    crop=sheet.crop((bounds[i],0,bounds[i+1],sheet.height))
    icon=export(crop,dest/(key+'.png'),(164,164))
    icon.thumbnail((104,104),Image.Resampling.LANCZOS)
    for row,bg in enumerate(('#32291f','#fff2cd','#35949b')):
        tile=Image.new('RGB',(140,138),bg);tile.paste(icon,((140-icon.width)//2,(138-icon.height)//2),icon)
        proof.paste(tile,(140*i,138*row))
proof.save(root/'art/home-social/exports/home-actions-inspection.jpg',quality=88)
export(Image.open(src/'night-house.png').convert('RGBA'),target/'outing'/'night-house.png',(288,256))
ImageOps.fit(Image.open(src/'night-counter.png').convert('RGB'),(648,1152),method=Image.Resampling.LANCZOS).save(target/'outing'/'night-counter.jpg',quality=88,optimize=True)
