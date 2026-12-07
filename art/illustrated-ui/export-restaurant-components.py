from hashlib import sha256
from io import BytesIO
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED
import json
import math
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageOps

root=Path(__file__).resolve().parents[2]
art=root/'assets/resources/art/latest'
source=root/'art/illustrated-ui/source/restaurant-components'
review=root/'art/illustrated-ui/verification'
groups=[
 ('ingredients',4,3,['ingredients/'+k for k in 'leaf tomato bread cheese water berry meat egg milk coffee fish rice'.split()]),
 ('dishes',5,2,['dishes/'+k for k in 'salad toast deluxe juice burger eggtoast coffee fishrice platter milkberry'.split()]),
 ('tools',3,2,['devices/table','devices/pan','devices/drink','board/wall','ui/common/bag_slot','board/station_mat']),
 ('mechanisms',4,2,['board/mechanics/'+k for k in 'stop_pad stop_pad_used switch_off switch_on door_closed door_open conveyor_up'.split()]+['restaurant/steps-badge']),
 ('order',1,1,['ui/common/order_bubble']),
]
boards=['board/'+s+'board_'+str(n) for s in ['', 'street_'] for n in (4,5,6)]
retired=['round-hud/late','ui/battle/work_track','ui/battle/work_fill','restaurant/undo','restaurant/plus-three']
paths=[p for _,_,_,keys in groups for p in keys]+['board/mechanics/conveyor_'+d for d in ['right','down','left']]+boards
archive=source/'previous.zip'
if not archive.exists():
 with ZipFile(archive,'x',ZIP_DEFLATED) as z:
  for key in paths+retired:
   for ext in ('.png','.png.meta'):
    file=art/(key+ext)
    if file.exists():z.write(file,key+ext)
old=ZipFile(archive)
report=[];thumbs=[]
def original(key):
 return Image.open(BytesIO(old.read(key+'.png'))).convert('RGBA')
def save(key,im,origin):
 target=art/(key+'.png');im.save(target,optimize=True)
 meta=art/(key+'.png.meta')
 uid=json.loads(meta.read_text(encoding='utf-8'))['uuid'] if meta.exists() else None
 oldkey=key+'.png'
 report.append(dict(key=key,source=origin,target=target.relative_to(root).as_posix(),width=im.width,height=im.height,uuid=uid,
                    sha256=sha256(target.read_bytes()).hexdigest(),previousSha256=sha256(old.read(oldkey)).hexdigest() if oldkey in old.namelist() else None))
 thumbs.append((key,im.copy()))
def isolated(im):
 alpha=im.getchannel('A');bounds=alpha.point(lambda n:255 if n>88 else 0).getbbox()
 if not bounds:raise ValueError('Missing source art')
 im.putalpha(alpha.point(lambda n:0 if n<12 else min(255,round(n*255/253))))
 x,y,r,b=bounds
 return im.crop((max(0,x-2),max(0,y-2),min(im.width,r+2),min(im.height,b+2)))
def gutters(mask,count):
 # Choose actual clear gutters. A painted fish or gate can cross the nominal cell edge.
 width=len(mask);cell=width/count;edges=[0]
 for i in range(1,count):
  center=round(i*cell);radius=round(cell*.36)
  candidates=[x for x in range(max(edges[-1]+1,center-radius),min(width,center+radius+1)) if not mask[x]]
  if not candidates:raise ValueError(f'No clear gutter near {center} of {width}')
  edges.append(min(candidates,key=lambda x:abs(x-center)))
 return [*edges,width]
def register(key,part,source_name):
 if key=='restaurant/steps-badge':w,h=348,174;x,y,r,b=(4,4,344,170)
 else:
  prior=original(key);w,h=prior.size;x,y,r,b=prior.getchannel('A').getbbox()
 k=min((r-x)/part.width,(b-y)/part.height)
 part=part.resize((max(1,round(part.width*k)),max(1,round(part.height*k))),Image.Resampling.LANCZOS)
 canvas=Image.new('RGBA',(w,h));canvas.alpha_composite(part,(x+(r-x-part.width)//2,y+(b-y-part.height)//2))
 save(key,canvas,source_name)
for group,cols,rows,keys in groups:
 img=Image.open(source/(group+'.png')).convert('RGBA')
 ink=np.array(img.getchannel('A'))>65
 ys=gutters(ink.any(axis=1),rows)
 xs=[gutters(ink[ys[r]:ys[r+1]].any(axis=0),cols) for r in range(rows)]
 for idx,key in enumerate(keys):
  col,row=idx%cols,idx//cols
  cell=img.crop((xs[row][col],ys[row],xs[row][col+1],ys[row+1]))
  part=isolated(cell);register(key,part,group)
  if key.endswith('/conveyor_up'):
   for angle,d in [(270,'right'),(180,'down'),(90,'left')]:
    register('board/mechanics/conveyor_'+d,part.rotate(angle,expand=True),'mechanisms')

calibration=json.loads((root/'art/breakfast/v17/manifests/board-calibration.json').read_text(encoding='utf-8'))
atlas=Image.open(source/'board-material.png').convert('RGB')
materials=[atlas.crop((c*atlas.width//2+12,r*atlas.height//2+12,(c+1)*atlas.width//2-12,(r+1)*atlas.height//2-12)) for r in range(2) for c in range(2)]
for key in boards:
 n=int(key[-1]);geometry=calibration[str(n)];prior=original(key);alpha=prior.getchannel('A')
 layer=Image.new('RGB',prior.size,'#987e58')
 for r in range(n):
  for c in range(n):
   corners=[(geometry['columns'][ry][cx],geometry['rows'][ry]) for ry,cx in [(r,c),(r,c+1),(r+1,c+1),(r+1,c)]]
   x,y=math.floor(min(p[0] for p in corners)),math.floor(min(p[1] for p in corners))
   right,bottom=math.ceil(max(p[0] for p in corners)),math.ceil(max(p[1] for p in corners))
   bounds=(right-x+1,bottom-y+1);mask=Image.new('L',bounds)
   ImageDraw.Draw(mask).polygon([(u-x,v-y) for u,v in corners], fill=255)
   swatch=materials[(2 if 'street_' in key else 0)+(r+c)%2];sw=swatch.width;sh=swatch.height
   dx=(c*43+r*31)%125;dy=(c*27+r*53)%125
   grain=swatch.crop((dx,dy,sw-130+dx,sh-130+dy)).resize(bounds,Image.Resampling.LANCZOS)
   layer.paste(grain,(x,y),mask)
 draw=ImageDraw.Draw(layer)
 for r in range(1,n):draw.line(list(zip(geometry['columns'][r],[geometry['rows'][r]]*(n+1))),fill='#b69a70',width=2)
 for c in range(1,n):draw.line([(geometry['columns'][r][c],geometry['rows'][r]) for r in range(n+1)],fill='#b69a70',width=2)
 layer.putalpha(alpha);save(key,layer,'board-material')
 assert np.array_equal(np.array(layer.getchannel('A')),np.array(alpha))

with (review/'restaurant-components.json').open('w',encoding='utf-8') as f:json.dump(report,f,ensure_ascii=False,indent=2);f.write('\n')
font=ImageFont.truetype('C:/Windows/Fonts/arial.ttf',11)
for key,color in [('dark','#32271f'),('light','#f8edda'),('contrast','#08686d')]:
 cols=8;sheet=Image.new('RGB',(cols*125,math.ceil(len(thumbs)/cols)*117),color);draw=ImageDraw.Draw(sheet)
 for i,(name,item) in enumerate(thumbs):
  item=item.copy();item.thumbnail((114,88),Image.Resampling.LANCZOS);x=i%cols*125;y=i//cols*117
  sheet.paste(item,(x+(125-item.width)//2,y+(90-item.height)//2),item)
  draw.text((x+62,y+105),name.split('/')[-1],font=font,anchor='mm',fill='#684b36' if key=='light' else '#fff6e3')
 sheet.save(review/('restaurant-components-'+key+'.jpg'),quality=89)
old.close()
