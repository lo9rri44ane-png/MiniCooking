"""Export aligned Cocos art layers from the approved 1024 × 1536 master canvases."""
from pathlib import Path
import json
import numpy as np
from PIL import Image, ImageDraw, ImageOps, ImageFilter

src=Path(__file__).resolve().parent
dst=src.parents[2]/'assets/resources/art/latest/harvest/pantry'
dst.mkdir(exist_ok=True)
stage=Image.open(src/'scene-clean.png').convert('RGB')
ref=Image.open(src/'蝴蝶拼画效果稿.png').convert('RGB')
assert stage.size==ref.size==(1024,1536)
def polygon(size,points):
    mask=Image.new('L',size);ImageDraw.Draw(mask).polygon(points,fill=255)
    return mask.filter(ImageFilter.GaussianBlur(.75))
def layer(image,mask,name):
    out=image.convert('RGBA');out.putalpha(mask);out.save(dst/(name+'.png'))

# The jar tag and rim are part of the light-bearing front surface.
box=(354,1119,662,1474)
jar=stage.crop(box)
outer=polygon(jar.size,[(48,24),(60,13),(102,5),(178,4),(232,10),(258,20),(267,32),(264,54),(258,66),(272,79),(291,105),(301,135),(300,285),(293,316),(276,333),(246,345),(191,352),(108,352),(61,345),(33,335),(17,316),(11,284),(12,129),(19,104),(32,83),(47,67),(43,49)])
layer(jar,outer,'jar-back')
inner=polygon(jar.size,[(62,37),(244,37),(244,70),(270,99),(289,136),(288,280),(280,305),(255,323),(207,332),(120,333),(67,326),(35,308),(24,279),(26,140),(37,108),(64,72)])
layer(Image.new('RGB',jar.size,'white'),inner,'jar-mask')
a=np.array(jar).astype(float)
light=np.clip((np.min(a,axis=2)-164)*2.4,10,190)
front=Image.fromarray(light.astype('uint8'))
draw=ImageDraw.Draw(front)
draw.polygon([(45,32),(85,48),(175,54),(246,40),(262,30),(262,55),(235,73),(169,81),(77,72),(46,59)],fill=245)
draw.polygon([(176,84),(198,74),(239,82),(264,158),(186,181),(166,110)],fill=255)
front=np.minimum(np.array(front),np.array(outer))
layer(jar,Image.fromarray(front),'jar-front')
blank=stage.crop((7,1077,120,1120)).resize(jar.size).filter(ImageFilter.GaussianBlur(12))
for x in [30,354,682]:
    stage.paste(blank,(x,1119),outer.filter(ImageFilter.MaxFilter(13)))
# Replace the baked-in preview plaques with tabletop sampled beside each plaque.
for left_edge,right_edge in [(99,265),(426,592),(753,923)]:
    y=1455
    left=stage.crop((left_edge-4,y,left_edge,1536)).resize((1,1536-y))
    right=stage.crop((right_edge,y,right_edge+4,1536)).resize((1,1536-y))
    span=right_edge-left_edge
    blend=np.linspace(0,1,span)[None,:,None]
    patch=Image.fromarray(np.uint8(np.asarray(left)*(1-blend)+np.asarray(right)*blend))
    stage.paste(patch,(left_edge,y))
# Retain outlets, tray, shadows and title as a registered background.
canvas=Image.new('RGB',(1024,1820))
canvas.paste(ImageOps.flip(stage.crop((0,0,1024,4))).resize((1024,142)).filter(ImageFilter.GaussianBlur(9)),(0,0))
canvas.paste(stage.crop((0,1533,1024,1536)).resize((1024,142)).filter(ImageFilter.GaussianBlur(12)),(0,1678))
canvas.paste(stage,(0,142));canvas.save(dst/'scene.jpg',quality=94)
fm=Image.new('L',(974,731));ImageDraw.Draw(fm).rounded_rectangle((0,0,973,730),radius=14,fill=255)
layer(Image.new('RGB',fm.size,'white'),fm,'board-mask')
stage.crop((320,5,703,76)).save(dst/'plaque.png')
tube=stage.crop((12,863,988,1046))
tm=Image.new('L',tube.size);ImageDraw.Draw(tm).rounded_rectangle((20,15,944,151),radius=29,fill=255)
layer(Image.new('RGB',tube.size,'white'),tm,'tube-mask')
a=np.array(tube);alpha=np.clip((np.min(a,axis=2).astype(float)-170)*2.7,6,185).astype('uint8')
alpha[147:]=255
layer(tube,Image.fromarray(alpha),'tube-front')
# Reconstruct the intact right wing from its unharvested symmetrical counterpart.
left=ref.crop((25,89,512,820));field=Image.new('RGB',(974,731))
field.paste(left);field.paste(ImageOps.mirror(left),(487,0))

# The reference supplies a planting guide only. Every grain is rendered from a
# complete transparent food cutout, including its own highlights and silhouette.
palette=np.array([(239,192,51),(213,67,60),(88,112,172),(139,191,73),
                  (242,138,40),(241,217,182)],dtype=float)
keys='YRBGOW'
datafile=dst.parent/'butterfly/pixel-fields.json'
maps=json.loads(datafile.read_text(encoding='utf8'))
for index,m in enumerate(maps):
    density=max(28,round((len(m['rows'])*len(m['rows'][0])*9*4/3)**.5))
    width,height=density,round(density*3/4)
    # Area sampling suppresses isolated seed pits and specular highlights.
    sample=np.array(field.resize((width,height),Image.Resampling.BOX)).astype(float)
    lines=[];variants=[];base=np.empty((height,width,3),dtype=np.uint8)
    for r in range(height):
        line='';vline=''
        for c in range(width):
            variant=(r*19+c*31+r*c)%3
            if index==4:
                # Compare chromaticity across the cell, ignoring dark seams and white glints.
                block=np.asarray(field.crop((round(c*field.width/width),round(r*field.height/height),
                    round((c+1)*field.width/width),round((r+1)*field.height/height))),dtype=float).reshape(-1,3)
                block=block[(block.max(1)>78)&(block.min(1)<222)]
                swatches=np.array([(253,201,39),(242,56,54),(101,123,192),(126,181,47),
                                  (250,144,25),(249,218,190),(35,218,190)],dtype=float)
                normal=lambda v:v/(v.sum(1,keepdims=True)+1)
                votes=((normal(block)[:,None,:]-normal(swatches)[None,:,:])**2).sum(2).argmin(1)
                winner=np.bincount(votes,minlength=7).argmax()
                k='YRBGOWG'[winner];variant=2 if winner==6 else variant%2
            else:
                k=m['rows'][min(len(m['rows'])-1,(2*r+1)*len(m['rows'])//(2*height))][min(len(m['rows'][0])-1,(2*c+1)*len(m['rows'][0])//(2*width))]
            rgb=palette[keys.index(k)]
            base[r,c]=rgb
            line+=k;vline+=str(variant)
        lines.append(line);variants.append(vline)
    m['fineRows']=lines;m['variantRows']=variants
    Image.fromarray(base).resize((974,731),Image.Resampling.NEAREST).save(dst/('base-'+str(index)+'.png'))
datafile.write_text(json.dumps(maps,ensure_ascii=False,indent=2),encoding='utf8')
# Pack entire fruits with transparent margins. The shadow travels with the fruit.
# Hand-traced silhouettes of individual, fully visible grains in the reference.
# Coordinates use a 2x working crop whose origin in the master is (25, 89).
study=ref.crop((25,89,380,365)).resize((710,552),Image.Resampling.LANCZOS)
outlines=[
 [(237,83),(241,72),(250,59),(259,56),(268,62),(278,77),(281,88),(278,99),(269,106),(252,108),(241,101)],
 [(119,201),(125,191),(136,183),(149,182),(159,187),(164,198),(163,212),(155,225),(142,232),(130,230),(121,219)],
 [(81,93),(87,84),(99,78),(110,77),(121,80),(130,88),(131,101),(126,115),(118,127),(104,132),(93,129),(84,120),(80,107)],
 [(36,46),(42,35),(53,31),(62,32),(72,38),(77,50),(75,62),(68,70),(57,73),(47,69),(39,60)],
 [(556,386),(559,379),(566,377),(584,378),(591,383),(592,397),(590,414),(585,420),(564,420),(557,415)],
 [(146,252),(155,242),(167,237),(179,239),(186,248),(187,260),(183,273),(175,284),(164,287),(155,282),(148,271)],
 [(598,35),(608,27),(619,26),(630,30),(639,39),(639,50),(633,61),(623,66),(611,65),(601,58),(596,48)]
]
def cut(points):
    pts=np.array(points,dtype=float);curve=[]
    for i,b in enumerate(pts):
        a,c,d=pts[i-1],pts[(i+1)%len(pts)],pts[(i+2)%len(pts)]
        for t in np.arange(0,1,.125):
            curve.append(tuple(.5*(2*b+(-a+c)*t+(2*a-5*b+4*c-d)*t*t+(-a+3*b-3*c+d)*t**3)))
    alpha=polygon(study.size,curve)
    item=study.convert('RGBA');item.putalpha(alpha);return item.crop(alpha.getbbox())
tile=128
atlas=Image.new('RGBA',(tile*6,tile*3))
for c in range(6):
    for v in range(3):
        fruit=cut(outlines[c])
        f=min(114/fruit.width,115/fruit.height)
        fruit=fruit.resize((round(fruit.width*f),round(fruit.height*f)),Image.Resampling.LANCZOS)
        if v:fruit=fruit.rotate((-8 if v==1 else 8),Image.Resampling.BICUBIC,expand=True)
        x=(tile-fruit.width)//2;y=(tile-fruit.height)//2-1
        alpha=Image.new('L',(tile,tile));alpha.paste(fruit.getchannel('A'),(x+2,y+4))
        shadow=Image.new('RGBA',(tile,tile),(43,27,27,0))
        shadow.putalpha(alpha.filter(ImageFilter.GaussianBlur(2)).point(lambda z:z*.38))
        shadow.alpha_composite(fruit,(x,y));atlas.paste(shadow,(c*tile,v*tile))
atlas.save(dst/'whole-grains.png')
for c,key in enumerate(['corn','strawberry','blueberry','pea','pumpkin','rice']):
    atlas.crop((c*tile,0,(c+1)*tile,tile)).save(dst/(key+'.png'))
