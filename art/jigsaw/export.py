from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageOps
src=Path(__file__).resolve().parent
dst=src.parents[1]/'assets/resources/art/latest/jigsaw'
dst.mkdir(parents=True,exist_ok=True)
ui=Image.open(src/'layout.png').convert('RGB').resize((1024,1536))
def cut(name,box,r):
    a=ui.crop(box).convert('RGBA')
    mask=Image.new('L',a.size);ImageDraw.Draw(mask).rounded_rectangle((0,0,a.width-1,a.height-1),radius=r,fill=255)
    a.putalpha(mask);a.save(dst/(name+'.png'))
cut('back',(33,21,163,134),35)
cut('stage',(358,36,666,117),40)
cut('counter',(773,15,1002,147),37)
a=Image.open(dst/'counter.png').convert('RGBA')
pixels=np.array(a)
# Inpaint the whole number band between two blank columns, preserving its vertical lighting.
# Include the antialiased bottom of the original digits, but stop before the bevel.
x0,x1,y0,y1=48,183,49,120
mix=np.linspace(0,1,x1-x0)[None,:,None]
pixels[y0:y1,x0:x1,:3]=np.rint(pixels[y0:y1,x0-1:x0,:3]*(1-mix)+pixels[y0:y1,x1:x1+1,:3]*mix)
# The source screenshot has cyan desk pixels outside the rounded plaque.
r,g,b=pixels[:,:,:3].astype(float).transpose(2,0,1)
desk=np.maximum(0,np.minimum(g-r,b-r)-32)
pixels[:,:,3]=np.uint8(pixels[:,:,3]*np.clip(1-desk/45,0,1))
assert pixels[y0:y1,x0:x1,:3].min()>170,'old dark glyph remains in the number band'
Image.fromarray(pixels).save(dst/'counter.png')
from controls import export_controls, export_tile, export_trail
export_controls(dst)
export_trail(dst)
export_tile(ui,dst)
texture=ui.crop((799,326,923,440)).resize((105,106))
bg=Image.new('RGB',(720,1280))
for y in range(0,1280,106):
    for x in range(0,720,105):bg.paste(texture,(x,y))
bg.save(dst/'background.jpg',quality=90)
bar=ui.crop((410,160,600,308))
left=ui.crop((16,160,85,308));right=ui.crop((970,160,1009,308))
bar=bar.resize((780,148))
bar.paste(left,(0,0));bar.paste(right,(741,0))
m=Image.new('L',bar.size);ImageDraw.Draw(m).rounded_rectangle((0,0,779,147),36,fill=255);bar.putalpha(m);bar.save(dst/'shelf.png')
plinth=Image.open(src/'plinth.png').convert('RGBA');plinth=plinth.crop(plinth.getbbox());plinth.thumbnail((280,160));plinth.save(dst/'plinth.png')
for row,kind in enumerate(['hamster','parrot']):
    sheet=Image.open(src/(kind+'.png')).convert('RGB')
    frames=[]
    for i in range(12):
        x,y=i%4,i//4
        im=sheet.crop((sheet.width*x//4,y*sheet.height//3,sheet.width*(x+1)//4,(y+1)*sheet.height//3)).convert('RGBA')
        rgb=np.asarray(im).astype(float)
        # Chroma key only the magenta backing, retaining red fruit and blue feathers.
        alpha=np.clip(1-(np.minimum(rgb[:,:,0],rgb[:,:,2])-rgb[:,:,1]-32)/66,0,1)
        im.putalpha(Image.fromarray(np.uint8(255*alpha)))
        frames.append(im)

    top=min(f.getbbox()[1] for f in frames);bottom=max(f.getbbox()[3] for f in frames)
    size=max(frames[0].width,bottom-top)+12
    for i,f in enumerate(frames):
        square=Image.new('RGBA',(size,size));crop=f.crop((0,top,f.width,bottom))
        square.alpha_composite(crop,((size-f.width)//2,(size-crop.height)//2))
        image=square.resize((256,256),Image.Resampling.LANCZOS);image.save(dst/(kind+str(i)+'.png'))
        if i==11:
            grayscale=ImageOps.grayscale(image).convert('RGBA')
            grayscale.putalpha(image.getchannel('A'))
            grayscale.save(dst/(kind+'-shadow.png'))

        if i==(0 if kind=='hamster' else 6):
            # Use a close crop for the board so each quarter contains a readable landmark.
            bounds=image.getchannel('A').getbbox()
            subject=image.crop(bounds)
            scale=248/min(subject.size)
            subject=subject.resize(tuple(round(a*scale) for a in subject.size),Image.Resampling.LANCZOS)
            close=Image.new('RGBA',(256,256))
            close.alpha_composite(subject,((256-subject.width)//2,(256-subject.height)//2))
            close.save(dst/(kind+'-guide.png'))
            # Four exact quarters share the same master drawing and registration.
            board=Image.new('RGBA',(256,256),'#90CF34' if row==0 else '#ED9825')
            board.alpha_composite(close)
            for j in range(4):
                x=j%2*128;y=j//2*128
                board.crop((x,y,x+128,y+128)).save(dst/(kind+'-q'+str(j)+'.png'))
