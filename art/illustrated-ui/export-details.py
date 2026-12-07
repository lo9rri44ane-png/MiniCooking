"""Cut feedback, activity props and the 24-frame burst. Transparent fronts and their masks share one master."""
from pathlib import Path
from PIL import Image, ImageChops, ImageDraw, ImageFilter, ImageOps

here=Path(__file__).resolve().parent
out=here.parents[1]/'assets/resources/art/latest'
src=here/'source'
samples={}

def piece(sheet,box):
    im=Image.open(src/(sheet+'.png')).convert('RGBA').crop(box)
    a=im.getchannel('A').point(lambda v: 255 if v>26 else 0)
    l,t,r,b=a.getbbox()
    return im.crop((max(0,l-3),max(0,t-3),min(im.width,r+3),min(im.height,b+3)))

def put(im,key,size=(300,300),pad=3):
    im=im.copy();im.thumbnail(size,Image.Resampling.LANCZOS)
    im=ImageOps.expand(im,pad)
    path=out/(key+'.png');path.parent.mkdir(exist_ok=True,parents=True)
    im.save(path,optimize=True);samples[key]=im
    return im

for key,box in [
 ('joy',(0,0,406,669)),('sad',(406,0,791,669)),('resting',(791,0,1199,669)),
 ('full',(0,669,356,1312)),('stocked',(356,669,761,1312)),('steps',(761,669,1199,1312))]:
    put(piece('hamster-feedback',box),'round-hud/'+key,(400,435))
for key,box in [
 ('round-hud/opening',(0,495,574,842)),('ui/shared/settings-paw',(0,846,520,1152)),
 ('jigsaw/counter',(0,1152,544,1536))]:
    put(piece('small-signs',box),key,(495,330))

for i,key in enumerate(['undo','restart','wand','shelf','plinth','tile']):
    if key=='shelf':
        continue
    x,y=i%3,i//3
    put(piece('jigsaw-tools',([0,520,1020][x],y*540,[520,1020,1536][x],540 if y==0 else 1024)),
        'jigsaw/'+key,(450,335))
def complete(sheet):
    image=Image.open(src/(sheet+'.png')).convert('RGBA')
    bounds=image.getchannel('A').point(lambda alpha: 255 if alpha>5 else 0).getbbox()
    if not bounds:
        raise ValueError('Empty artwork: '+sheet)
    l,t,r,b=bounds
    return image.crop((max(0,l-8),max(0,t-8),min(image.width,r+8),min(image.height,b+8)))

put(complete('long-shelf'),'jigsaw/shelf',(920,168))
put(complete('notice'),'round-hud/notice',(860,178))
# The master includes a presentation-only bar below the illustration. The in-game bar is live.
poster=Image.open(src/'loading.png').convert('RGB')
poster=poster.crop((0,0,poster.width,round(poster.height*.868)))
poster.thumbnail((900,1500),Image.Resampling.LANCZOS)
poster.quantize(256,method=Image.Quantize.MEDIANCUT,dither=Image.Dither.FLOYDSTEINBERG).save(out/'backgrounds/loading.png',optimize=True)
put(piece('loading-ui',(30,85,1220,730)),'illustrated/loading-logo',(730,430))
track=piece('loading-ui',(30,822,1220,985))
paint=piece('loading-ui',(30,1067,1220,1202))
# Register both states against the same photographed ink edge. Only the cream recess changes.
cream=track.getchannel('G').point(lambda value:max(0,min(255,(value-100)*3)))
inside=ImageChops.multiply(cream,track.getchannel('A'))
texture=paint.crop((paint.width//8,paint.height//3,paint.width*7//8,paint.height*2//3)).convert('RGB')
texture=ImageOps.fit(texture,track.size,method=Image.Resampling.LANCZOS).convert('RGBA')
put(track,'illustrated/loading-track',(640,78))
put(Image.composite(texture,track,inside),'illustrated/loading-fill',(640,78))
for key,box in [('carp',(0,0,405,490)),('koi',(405,0,817,490)),('float',(817,0,1125,490)),
                ('seedling',(1125,0,1536,490)),('corn',(0,490,400,1024)),('berry',(400,490,748,1024)),
                ('lettuce',(748,490,1134,1024)),('rod',(1134,490,1536,1024))]:
    put(piece('river-kit',box),'home/outing/'+key,(220,205) if key!='rod' else (365,375))

put(piece('jar-ui',(0,0,760,342)),'bubble/film',(120,120))
put(piece('jar-ui',(760,0,1536,342)),'bubble/launcher',(205,220))
front=put(piece('jar-ui',(0,342,760,594)),'harvest/pantry/tube-front',(840,220))
jar=put(piece('jar-ui',(770,597,1536,1024)),'harvest/pantry/jar-front',(325,384))
back=piece('jar-ui',(0,597,767,1024))
back.thumbnail((jar.width-6,jar.height-6),Image.Resampling.LANCZOS)
aligned=Image.new('RGBA',jar.size);aligned.alpha_composite(back,((jar.width-back.width)//2,(jar.height-back.height)//2))
put(aligned,'harvest/pantry/jar-back',aligned.size,0)
for key,front in [('tube-mask',front),('jar-mask',jar)]:
    # Isolate the enclosed region of the hand-painted front. It is the stencil for the actual food.
    opaque=front.getchannel('A').point(lambda v: 255 if v>31 else 0)
    outside=ImageOps.expand(opaque,2)
    ImageDraw.floodfill(outside,(0,0),100)
    enclosed=outside.point(lambda value: 0 if value==100 else 255)
    mask=enclosed.crop((2,2,outside.width-2,outside.height-2)).filter(ImageFilter.MinFilter(9))
    stencil=Image.new('RGBA',front.size,'white');stencil.putalpha(mask)
    put(stencil,'harvest/pantry/'+key,stencil.size,0)

burst=Image.open(src/'burst-storyboard.png').convert('RGBA')
anim=Image.new('RGBA',(6*144,4*144))
for row,cy in enumerate([163,400,633,866]):
    for col,cx in enumerate([149,400,648,894,1140,1383]):
        cel=burst.crop((cx-120,cy-116,cx+120,cy+116))
        cel.thumbnail((142,138),Image.Resampling.LANCZOS)
        anim.alpha_composite(cel,(col*144+(144-cel.width)//2,row*144+(144-cel.height)//2))
put(anim,'bubble/burst',anim.size,0)
for title,bg in [('dark','#332922'),('light','#fff3d4'),('contrast','#608b94')]:
    sheet=Image.new('RGB',(736,((len(samples)+7)//8)*86),bg)
    pen=ImageDraw.Draw(sheet)
    for i,(key,im) in enumerate(samples.items()):
        item=im.copy();item.thumbnail((84,56),Image.Resampling.LANCZOS)
        x,y=i%8*92,i//8*86
        sheet.paste(item,(x+(92-item.width)//2,y+4),item);pen.text((x+2,y+61),key.split('/')[-1],fill='#553d2a' if title=='light' else '#fff2dd')
    sheet.save(here/'verification'/('detail-'+title+'.jpg'),quality=92)
